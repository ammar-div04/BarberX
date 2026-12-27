using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BarberX.Api.Controllers;

/// <summary>Salon owner: his salon's numbers, its barbers (approve / hide) and its upcoming bookings.</summary>
[ApiController, Authorize(Roles = "SalonOwner")]
[Route("api/owner")]
public sealed class OwnerController(IAppDbContext db, IShopClock clock, NotificationService notes, IOptions<ShopOptions> options) : ApiBase
{
    private readonly ShopOptions _o = options.Value;

    private async Task<Salon> MySalonAsync(CancellationToken ct) =>
        await db.Salons.FirstOrDefaultAsync(s => s.OwnerId == UserId, ct) ?? throw AppException.Forbidden("not_owner");

    [HttpGet("dashboard")]
    public async Task<OwnerDashboardDto> Dashboard(CancellationToken ct)
    {
        var salon = await MySalonAsync(ct);
        var now = clock.Now;
        var today = clock.Today;
        var dayStart = today.ToDateTime(TimeOnly.MinValue);
        var monthStart = new DateTime(today.Year, today.Month, 1);
        var from30 = dayStart.AddDays(-29);
        var mine = db.Appointments.Where(a => a.Barber.SalonId == salon.Id);

        var todayCount = await mine.CountAsync(a => a.StartsAt >= dayStart && a.StartsAt < dayStart.AddDays(1)
            && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined, ct);
        var pending = await mine.CountAsync(a => a.Status == AppointmentStatus.Pending && a.StartsAt > now, ct);
        var revenue = await mine.Where(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= monthStart).SumAsync(a => a.Price, ct);
        var customers = await mine.Select(a => a.CustomerId).Distinct().CountAsync(ct);

        var last7 = await mine.Where(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= dayStart.AddDays(-6) && a.StartsAt < dayStart.AddDays(1))
            .Select(a => new { a.StartsAt, a.Price }).ToListAsync(ct);
        var revenue7 = Enumerable.Range(0, 7).Select(i => today.AddDays(i - 6))
            .Select(d => new AmountByDay(d, last7.Where(x => DateOnly.FromDateTime(x.StartsAt) == d).Sum(x => x.Price))).ToList();

        var ratings = await db.Reviews.Where(r => r.Appointment.Barber.SalonId == salon.Id)
            .GroupBy(r => r.Appointment.BarberId).Select(g => new { BarberId = g.Key, Avg = g.Average(r => (double)r.Rating) }).ToListAsync(ct);
        var barbers = (await db.Barbers.AsNoTracking().Where(b => b.SalonId == salon.Id).OrderBy(b => b.Id)
                .Select(b => new
                {
                    b.Id, b.NameAr, b.NameEn, b.PhotoUrl, b.AvatarColor, b.IsActive, Email = b.User != null ? b.User.Email : "",
                    Done = b.Appointments.Count(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= from30),
                    Next = b.Appointments.Count(a => (a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.Pending) && a.StartsAt > now),
                }).ToListAsync(ct))
            .Select(b => new OwnerBarberDto(b.Id, b.NameAr, b.NameEn, b.PhotoUrl, b.AvatarColor, b.IsActive, b.Done, b.Next,
                Math.Round(ratings.FirstOrDefault(r => r.BarberId == b.Id)?.Avg ?? 0, 1), b.Email)).ToList();

        var upcoming = await mine.AsNoTracking().Include(a => a.Barber).Include(a => a.Service).Include(a => a.Review).Include(a => a.Customer)
            .Where(a => a.StartsAt >= dayStart && (a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.Pending))
            .OrderBy(a => a.StartsAt).Take(25).ToListAsync(ct);

        var count = barbers.Count(b => b.IsActive);
        return new OwnerDashboardDto(salon.ToDto(count), todayCount, pending, revenue, customers, revenue7, barbers,
            upcoming.Select(a => a.ToDto(now, _o.CancelHours, includeCustomer: true)).ToList());
    }

    [HttpPut("salon")]
    public async Task<SalonDto> UpdateSalon(SalonRequest r, CancellationToken ct)
    {
        var s = await MySalonAsync(ct);
        s.NameAr = r.NameAr.Trim(); s.NameEn = r.NameEn.Trim(); s.CityAr = r.CityAr.Trim(); s.CityEn = r.CityEn.Trim();
        s.AddressAr = r.AddressAr; s.AddressEn = r.AddressEn; s.Phone = r.Phone; s.FoundedYear = r.FoundedYear;
        await db.SaveChangesAsync(ct);
        return s.ToDto(await db.Barbers.CountAsync(b => b.SalonId == s.Id && b.IsActive, ct));
    }

    /// <summary>Approve (show to customers) or hide one of the salon's barbers.</summary>
    [HttpPatch("barbers/{id:int}/active")]
    public async Task<IActionResult> SetBarberActive(int id, ActiveRequest r, CancellationToken ct)
    {
        var salon = await MySalonAsync(ct);
        var b = await db.Barbers.FirstOrDefaultAsync(x => x.Id == id && x.SalonId == salon.Id, ct) ?? throw AppException.NotFound("barber_not_found");
        var wasActive = b.IsActive;
        b.IsActive = r.IsActive;
        if (!wasActive && r.IsActive && b.UserId is int bu)
            notes.Add(bu, NotificationType.Approval, "تم تفعيل حسابك", "Your profile is live",
                $"وافق {salon.NameAr} على انضمامك. الزبائن يقدروا يحجزوا عندك الآن.", $"{salon.NameEn} approved you. Customers can now book with you.");
        await db.SaveChangesAsync(ct);
        return NoContent();
    }
}
