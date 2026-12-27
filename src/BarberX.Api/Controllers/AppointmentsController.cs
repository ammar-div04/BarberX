using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BarberX.Api.Controllers;

[ApiController, Authorize]
[Route("api/appointments")]
public sealed class AppointmentsController(IAppDbContext db, BookingService booking, IShopClock clock, IOptions<ShopOptions> options, NotificationService notes) : ApiBase
{
    private readonly ShopOptions _o = options.Value;

    [HttpPost]
    public async Task<ActionResult<AppointmentDto>> Book(BookRequest r, CancellationToken ct)
    {
        var a = await booking.BookAsync(UserId, r.BarberId, r.ServiceId, r.Date, r.Time, r.Notes, ct);
        return Created($"/api/appointments/{a.Id}", a.ToDto(clock.Now, _o.CancelHours));
    }

    /// <summary>scope = all | upcoming | past</summary>
    [HttpGet("mine")]
    public async Task<List<AppointmentDto>> Mine([FromQuery] string scope = "upcoming", CancellationToken ct = default)
    {
        var now = clock.Now;
        var q = db.Appointments.AsNoTracking().Include(a => a.Barber).Include(a => a.Service).Include(a => a.Review)
            .Where(a => a.CustomerId == UserId);

        q = scope switch
        {
            "past" => q.Where(a => a.EndsAt <= now || (a.Status != AppointmentStatus.Confirmed && a.Status != AppointmentStatus.Pending)).OrderByDescending(a => a.StartsAt),
            "upcoming" => q.Where(a => a.EndsAt > now && (a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.Pending)).OrderBy(a => a.StartsAt),
            _ => q.OrderByDescending(a => a.StartsAt),
        };

        return (await q.Take(100).ToListAsync(ct)).Select(a => a.ToDto(now, _o.CancelHours)).ToList();
    }

    [HttpPost("{id:int}/cancel")]
    public async Task<AppointmentDto> Cancel(int id, CancellationToken ct)
    {
        var a = await booking.CancelAsync(UserId, User.IsInRole("Admin"), id, ct);
        return a.ToDto(clock.Now, _o.CancelHours);
    }

    /// <summary>Answer the barber's suggested time: accept moves and confirms the booking, decline cancels it.</summary>
    [HttpPost("{id:int}/suggestion")]
    public async Task<AppointmentDto> AnswerSuggestion(int id, SuggestionAnswer r, CancellationToken ct)
    {
        var a = await booking.AnswerSuggestionAsync(UserId, id, r.Accept, ct);
        return a.ToDto(clock.Now, _o.CancelHours);
    }

    [HttpPost("{id:int}/review")]
    public async Task<AppointmentDto> Review(int id, ReviewRequest r, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review)
                    .FirstOrDefaultAsync(x => x.Id == id && x.CustomerId == UserId, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (a.Status != AppointmentStatus.Completed) throw AppException.Conflict("not_completed", "You can rate only completed visits");
        if (a.Review is not null) throw AppException.Conflict("already_reviewed", "Already rated");

        a.Review = new Review { Rating = r.Rating, Comment = string.IsNullOrWhiteSpace(r.Comment) ? null : r.Comment.Trim() };
        if (r.Rating <= 2)
        {
            var who = await db.Users.Where(u => u.Id == UserId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "";
            var said = a.Review.Comment is null ? "" : $" «{a.Review.Comment}»";
            await notes.AddToOwnerAsync(a.Barber.SalonId, NotificationType.Review, $"تقييم منخفض ({r.Rating}★) لحلاق بصالونك", $"Low rating ({r.Rating}★) in your salon",
                $"{who} قيّم {a.Barber.NameAr} بـ {r.Rating}★ على {a.Service.NameAr}.{said}", $"{who} rated {a.Barber.NameEn} {r.Rating}★ for {a.Service.NameEn}.{said}", ct);
            if (r.Rating == 1)
                await notes.AddToAdminsAsync(NotificationType.Review, "شكوى: تقييم 1★", "Complaint: 1★ rating",
                    $"{who} قيّم {a.Barber.NameAr} بنجمة وحدة.{said}", $"{who} gave {a.Barber.NameEn} one star.{said}", ct);
        }
        await db.SaveChangesAsync(ct);
        return a.ToDto(clock.Now, _o.CancelHours);
    }
}

/// <summary>Chat between the customer and the barber of one appointment.</summary>
[ApiController, Authorize]
[Route("api/appointments/{id:int}/messages")]
public sealed class MessagesController(IAppDbContext db, NotificationService notes, ISlotNotifier live) : ApiBase
{
    private async Task<(Appointment Appt, int? OtherUserId)> AccessAsync(int id, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Customer).FirstOrDefaultAsync(x => x.Id == id, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        var uid = UserId;
        if (a.CustomerId == uid) return (a, a.Barber.UserId);
        if (a.Barber.UserId == uid) return (a, a.CustomerId);
        if (User.IsInRole("Admin")) return (a, null);
        throw AppException.Forbidden("not_yours");
    }

    [HttpGet]
    public async Task<List<MessageDto>> List(int id, CancellationToken ct)
    {
        await AccessAsync(id, ct);
        var uid = UserId;
        await db.Messages.Where(m => m.AppointmentId == id && m.SenderId != uid && !m.IsRead)
            .ExecuteUpdateAsync(x => x.SetProperty(m => m.IsRead, true), ct);
        return await db.Messages.AsNoTracking().Where(m => m.AppointmentId == id).OrderBy(m => m.CreatedAt).Take(200)
            .Select(m => new MessageDto(m.Id, m.SenderId == uid, m.Sender.FullName, m.Body, DateTime.SpecifyKind(m.CreatedAt, DateTimeKind.Utc)))
            .ToListAsync(ct);
    }

    [HttpPost]
    public async Task<MessageDto> Send(int id, MessageRequest r, CancellationToken ct)
    {
        var (a, other) = await AccessAsync(id, ct);
        var me = await db.Users.FindAsync([UserId], ct) ?? throw AppException.Unauthorized("unauthorized", "User no longer exists");
        var m = new Message { AppointmentId = a.Id, SenderId = me.Id, Body = r.Body.Trim() };
        db.Messages.Add(m);
        if (other is int o)
            notes.Add(o, NotificationType.Message, $"رسالة جديدة من {me.FullName}", $"New message from {me.FullName}",
                m.Body.Length > 80 ? m.Body[..80] + "…" : m.Body, m.Body.Length > 80 ? m.Body[..80] + "…" : m.Body);
        await db.SaveChangesAsync(ct);
        await live.UserAsync(other, "message", a.Id);
        return new MessageDto(m.Id, true, me.FullName, m.Body, DateTime.SpecifyKind(m.CreatedAt, DateTimeKind.Utc));
    }
}

/// <summary>The inbox: one thread per appointment the user takes part in (as customer or as the barber).</summary>
[ApiController, Authorize]
[Route("api/conversations")]
public sealed class ConversationsController(IAppDbContext db) : ApiBase
{
    [HttpGet]
    public async Task<List<ConversationDto>> List(CancellationToken ct)
    {
        var uid = UserId;
        var rows = await db.Appointments.AsNoTracking()
            .Where(a => a.CustomerId == uid || a.Barber.UserId == uid)
            .Select(a => new
            {
                a.Id, a.CustomerId, Customer = a.Customer.FullName, a.Barber.NameAr, a.Barber.NameEn,
                SvcAr = a.Service.NameAr, SvcEn = a.Service.NameEn, a.StartsAt, a.Status,
                Last = db.Messages.Where(m => m.AppointmentId == a.Id).OrderByDescending(m => m.CreatedAt)
                    .Select(m => new { m.Body, m.CreatedAt }).FirstOrDefault(),
                Unread = db.Messages.Count(m => m.AppointmentId == a.Id && m.SenderId != uid && !m.IsRead),
            })
            .OrderByDescending(x => x.StartsAt).Take(60).ToListAsync(ct);

        return rows
            .Where(x => x.Last != null || x.Status is AppointmentStatus.Pending or AppointmentStatus.Confirmed)
            .OrderByDescending(x => x.Last?.CreatedAt ?? DateTime.MinValue).ThenByDescending(x => x.StartsAt)
            .Select(x => new ConversationDto(x.Id, x.CustomerId == uid ? x.NameEn : x.Customer, x.SvcAr, x.SvcEn, x.NameAr, x.NameEn,
                DateOnly.FromDateTime(x.StartsAt), Map.Hm(x.StartsAt), x.Status.ToString(), x.Last?.Body,
                x.Last is null ? null : DateTime.SpecifyKind(x.Last.CreatedAt, DateTimeKind.Utc), x.Unread))
            .ToList();
    }
}

[ApiController, Authorize]
[Route("api")]
public sealed class MeController(IAppDbContext db) : ApiBase
{
    [HttpGet("favorites")]
    public Task<List<int>> Favorites(CancellationToken ct) =>
        db.FavoriteBarbers.Where(f => f.UserId == UserId).Select(f => f.BarberId).ToListAsync(ct);

    [HttpPost("favorites/{barberId:int}")]
    public async Task<IActionResult> AddFavorite(int barberId, CancellationToken ct)
    {
        if (!await db.Barbers.AnyAsync(b => b.Id == barberId, ct)) throw AppException.NotFound("barber_not_found");
        if (!await db.FavoriteBarbers.AnyAsync(f => f.UserId == UserId && f.BarberId == barberId, ct))
        {
            db.FavoriteBarbers.Add(new FavoriteBarber { UserId = UserId, BarberId = barberId });
            await db.SaveChangesAsync(ct);
        }
        return NoContent();
    }

    [HttpDelete("favorites/{barberId:int}")]
    public async Task<IActionResult> RemoveFavorite(int barberId, CancellationToken ct)
    {
        await db.FavoriteBarbers.Where(f => f.UserId == UserId && f.BarberId == barberId).ExecuteDeleteAsync(ct);
        return NoContent();
    }

    [HttpGet("notifications")]
    public async Task<List<NotificationDto>> Notifications(CancellationToken ct) =>
        (await db.Notifications.AsNoTracking().Where(n => n.UserId == UserId).OrderByDescending(n => n.CreatedAt).Take(40).ToListAsync(ct))
        .Select(n => n.ToDto()).ToList();

    [HttpPost("notifications/{id:int}/read")]
    public async Task<IActionResult> Read(int id, CancellationToken ct)
    {
        await db.Notifications.Where(n => n.Id == id && n.UserId == UserId).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true), ct);
        return NoContent();
    }

    [HttpPost("notifications/read-all")]
    public async Task<IActionResult> ReadAll(CancellationToken ct)
    {
        await db.Notifications.Where(n => n.UserId == UserId && !n.IsRead).ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true), ct);
        return NoContent();
    }
}
