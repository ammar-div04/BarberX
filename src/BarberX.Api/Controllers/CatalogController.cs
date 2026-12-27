using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BarberX.Api.Controllers;

/// <summary>Public data: services, barbers and their free time. Works signed in or out.</summary>
[ApiController]
[Route("api")]
public sealed class CatalogController(IAppDbContext db, AvailabilityService availability, IShopClock clock, IOptions<ShopOptions> options) : ApiBase
{
    private readonly ShopOptions _o = options.Value;

    [HttpGet("services")]
    public async Task<List<ServiceDto>> Services(CancellationToken ct) =>
        (await db.Services.AsNoTracking().Where(s => s.IsActive).OrderBy(s => s.SortOrder).ThenBy(s => s.Id).ToListAsync(ct))
        .Select(s => s.ToDto()).ToList();

    [HttpGet("salons")]
    public async Task<List<SalonDto>> Salons(CancellationToken ct) =>
        (await db.Salons.AsNoTracking().Where(s => s.IsActive).OrderBy(s => s.Id)
            .Select(s => new { Salon = s, Count = s.Barbers.Count(b => b.IsActive) }).ToListAsync(ct))
        .Select(x => x.Salon.ToDto(x.Count)).ToList();

    /// <summary>Active barbers. Optional filters: serviceId (only barbers who offer it), salonId, q (name / salon / city search).</summary>
    [HttpGet("barbers")]
    public async Task<List<BarberDto>> Barbers([FromQuery] int? serviceId, [FromQuery] int? salonId, [FromQuery] string? q, CancellationToken ct)
    {
        var userId = UserIdOrNull;
        var query = db.Barbers.AsNoTracking().Include(b => b.Services).ThenInclude(x => x.Service).Where(b => b.IsActive && b.Salon!.IsActive);
        if (serviceId is int sid && sid > 0) query = query.Where(b => b.Services.Any(x => x.ServiceId == sid));
        if (salonId is int sal) query = query.Where(b => b.SalonId == sal);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var t = q.Trim();
            query = query.Where(b => b.NameAr.Contains(t) || b.NameEn.Contains(t) || b.SpecialtyAr.Contains(t) || b.SpecialtyEn.Contains(t)
                || (b.Salon != null && (b.Salon.NameAr.Contains(t) || b.Salon.NameEn.Contains(t) || b.Salon.CityAr.Contains(t) || b.Salon.CityEn.Contains(t))));
        }
        var barbers = await query.OrderBy(b => b.Id).ToListAsync(ct);
        var ids = barbers.Select(b => b.Id).ToList();

        var ratings = await db.Reviews.AsNoTracking()
            .GroupBy(r => r.Appointment.BarberId)
            .Select(g => new { BarberId = g.Key, Avg = g.Average(r => (double)r.Rating), Count = g.Count() })
            .ToListAsync(ct);

        var favs = userId is int uid
            ? (await db.FavoriteBarbers.Where(f => f.UserId == uid).Select(f => f.BarberId).ToListAsync(ct)).ToHashSet()
            : new HashSet<int>();

        var hours = await db.WorkingHours.AsNoTracking().Where(h => ids.Contains(h.BarberId)).ToListAsync(ct);
        var duration = await DurationAsync(serviceId, ct);
        var today = clock.Today;
        var window = await availability.LoadAsync(ids, today, today.AddDays(_o.SearchDays - 1), ct);

        return barbers.Select(b =>
        {
            var r = ratings.FirstOrDefault(x => x.BarberId == b.Id);
            var next = availability.Earliest(window, b.Id, today, _o.SearchDays, duration, userId);
            var offered = b.Services.Where(x => x.Service.IsActive).ToList();
            return new BarberDto(b.Id, b.NameAr, b.NameEn, b.SpecialtyAr, b.SpecialtyEn, b.YearsExperience, b.AvatarColor, b.HairStyle, b.PhotoUrl,
                r is null ? 0 : Math.Round(r.Avg, 1), r?.Count ?? 0, favs.Contains(b.Id), b.IsActive,
                next is { } n ? new NextSlotDto(n.Date, Map.Hm(n.Minute)) : null,
                hours.Where(h => h.BarberId == b.Id).OrderBy(h => h.DayOfWeek)
                    .Select(h => new WorkDayDto((int)h.DayOfWeek, Map.Hm(h.OpenTime), Map.Hm(h.CloseTime))).ToList(),
                b.SalonId, b.Salon?.NameAr, b.Salon?.NameEn, b.Salon?.CityAr, b.Salon?.CityEn, b.BioAr, b.BioEn,
                offered.Select(x => x.ServiceId).OrderBy(x => x).ToList(),
                offered.Count == 0 ? null : offered.Min(x => x.Service.Price));
        }).ToList();
    }

    /// <summary>The barber's public page: profile, portfolio photos, rating breakdown and the latest reviews.</summary>
    [HttpGet("barbers/{id:int}")]
    public async Task<BarberDetailsDto> Barber(int id, CancellationToken ct)
    {
        var b = (await Barbers(null, null, null, ct)).FirstOrDefault(x => x.Id == id)
                ?? throw AppException.NotFound("barber_not_found", "Barber not found");
        var reviews = await db.Reviews.AsNoTracking().Where(r => r.Appointment.BarberId == id)
            .OrderByDescending(r => r.CreatedAt).Take(30)
            .Select(r => new { r.Id, r.Rating, r.Comment, r.CreatedAt, Name = r.Appointment.Customer.FullName, Ar = r.Appointment.Service.NameAr, En = r.Appointment.Service.NameEn })
            .ToListAsync(ct);
        var counts = await db.Reviews.Where(r => r.Appointment.BarberId == id).GroupBy(r => r.Rating)
            .Select(g => new { Rating = g.Key, Count = g.Count() }).ToListAsync(ct);
        var photos = await db.BarberPhotos.AsNoTracking().Where(p => p.BarberId == id).OrderByDescending(p => p.CreatedAt)
            .Select(p => new PhotoDto(p.Id, p.Url, p.Caption)).ToListAsync(ct);
        var visits = await db.Appointments.CountAsync(a => a.BarberId == id && a.Status == Domain.AppointmentStatus.Completed, ct);

        static string Short(string full) { var p = full.Split(' ', StringSplitOptions.RemoveEmptyEntries); return p.Length > 1 ? $"{p[0]} {p[1][0]}." : full; }   // privacy: "Khaled A."
        return new BarberDetailsDto(b,
            reviews.Select(r => new ReviewDto(r.Id, r.Rating, r.Comment, Short(r.Name), r.Ar, r.En, DateTime.SpecifyKind(r.CreatedAt, DateTimeKind.Utc))).ToList(),
            Enumerable.Range(0, 5).Select(i => counts.FirstOrDefault(c => c.Rating == 5 - i)?.Count ?? 0).ToArray(),
            photos, visits);
    }

    /// <summary>Calendar view: for each day, is the barber off and how many free starts are left.</summary>
    [HttpGet("barbers/{id:int}/days")]
    public async Task<List<DayDto>> Days(int id, [FromQuery] int serviceId, [FromQuery] DateOnly? from, [FromQuery] int count = 31, CancellationToken ct = default)
    {
        await EnsureBarberAsync(id, ct);
        var start = from ?? clock.Today;
        count = Math.Clamp(count, 1, 62);
        var days = await availability.GetDaysAsync(id, start, count, await DurationAsync(serviceId, ct), UserIdOrNull, ct);
        return days.Select(d => new DayDto(d.Date, d.IsOff, d.FreeCount)).ToList();
    }

    [HttpGet("barbers/{id:int}/slots")]
    public async Task<DayScheduleDto> Slots(int id, [FromQuery] int serviceId, [FromQuery] DateOnly date, CancellationToken ct)
    {
        await EnsureBarberAsync(id, ct);
        var d = await availability.GetDayAsync(id, date, await DurationAsync(serviceId, ct), UserIdOrNull, ct);
        return new DayScheduleDto(d.Date, d.IsOff, d.Open is { } o ? Map.Hm(o) : null, d.Close is { } c ? Map.Hm(c) : null,
            d.Slots.Select(s => new SlotDto(s.Time, s.State.ToString().ToLowerInvariant())).ToList());
    }

    [HttpGet("availability/earliest")]
    public async Task<ActionResult<EarliestDto>> Earliest([FromQuery] int serviceId, [FromQuery] int? barberId, CancellationToken ct)
    {
        var ids = barberId is int b ? new List<int> { b } : await db.Barbers.Where(x => x.IsActive && x.Salon!.IsActive).Select(x => x.Id).ToListAsync(ct);
        var e = await availability.FindEarliestAsync(ids, await DurationAsync(serviceId, ct), UserIdOrNull, ct);
        if (e is null) return NoContent();
        return new EarliestDto(e.Value.BarberId, e.Value.Date, Map.Hm(e.Value.Minute));
    }

    private async Task<int> DurationAsync(int? serviceId, CancellationToken ct)
    {
        if (serviceId is null or 0) return 30;
        return await db.Services.Where(s => s.Id == serviceId).Select(s => (int?)s.DurationMinutes).FirstOrDefaultAsync(ct)
               ?? throw AppException.NotFound("service_not_found", "Service not found");
    }

    private async Task EnsureBarberAsync(int id, CancellationToken ct)
    {
        if (!await db.Barbers.AnyAsync(b => b.Id == id && b.IsActive && b.Salon!.IsActive, ct))
            throw AppException.NotFound("barber_not_found", "Barber not found");
    }
}
