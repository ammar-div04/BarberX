using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BarberX.Api.Controllers;

/// <summary>The barber's own panel: today's chairs, mark visits done / no-show, take a day off.</summary>
[ApiController, Authorize(Roles = "Barber")]
[Route("api/barber-panel")]
public sealed class BarberPanelController(IAppDbContext db, IShopClock clock, NotificationService notes, ISlotNotifier live, BookingService booking, IOptions<ShopOptions> options) : ApiBase
{
    private readonly ShopOptions _o = options.Value;

    private async Task<Barber> MeAsync(CancellationToken ct) =>
        await db.Barbers.FirstOrDefaultAsync(b => b.UserId == UserId, ct) ?? throw AppException.Forbidden("not_barber");

    [HttpGet("schedule")]
    public async Task<List<AppointmentDto>> Schedule([FromQuery] DateOnly? date, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var d = date ?? clock.Today;
        var start = d.ToDateTime(TimeOnly.MinValue);
        var end = start.AddDays(1);
        var list = await db.Appointments.AsNoTracking().Include(a => a.Barber).Include(a => a.Service).Include(a => a.Review).Include(a => a.Customer)
            .Where(a => a.BarberId == me.Id && a.StartsAt >= start && a.StartsAt < end && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined)
            .OrderBy(a => a.StartsAt).ToListAsync(ct);
        var ids = list.Select(a => a.CustomerId).Distinct().ToList();
        var visits = await db.Appointments.Where(a => ids.Contains(a.CustomerId) && a.Status == AppointmentStatus.Completed)
            .GroupBy(a => a.CustomerId).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        return list.Select(a => a.ToDto(clock.Now, _o.CancelHours, includeCustomer: true, customerVisits: visits.GetValueOrDefault(a.CustomerId))).ToList();
    }

    /// <summary>Every booking of this barber (last 60 days + all future), newest first — the "My appointments" page.</summary>
    [HttpGet("appointments")]
    public async Task<List<AppointmentDto>> Appointments(CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var from = clock.Today.AddDays(-60).ToDateTime(TimeOnly.MinValue);
        var list = await db.Appointments.AsNoTracking().Include(a => a.Barber).Include(a => a.Service).Include(a => a.Review).Include(a => a.Customer)
            .Where(a => a.BarberId == me.Id && a.StartsAt >= from).OrderByDescending(a => a.StartsAt).Take(200).ToListAsync(ct);
        var ids = list.Select(a => a.CustomerId).Distinct().ToList();
        var visits = await db.Appointments.Where(a => ids.Contains(a.CustomerId) && a.Status == AppointmentStatus.Completed)
            .GroupBy(a => a.CustomerId).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        return list.Select(a => a.ToDto(clock.Now, _o.CancelHours, includeCustomer: true, customerVisits: visits.GetValueOrDefault(a.CustomerId))).ToList();
    }

    [HttpGet("profile")]
    public async Task<BarberProfileRequest> Profile(CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var ids = await db.BarberServices.Where(x => x.BarberId == me.Id).Select(x => x.ServiceId).ToListAsync(ct);
        return new BarberProfileRequest(me.SpecialtyAr, me.SpecialtyEn, me.BioAr, me.BioEn, ids);
    }

    /// <summary>The barber edits his bio, specialty and the services he offers.</summary>
    [HttpPut("profile")]
    public async Task<IActionResult> SaveProfile(BarberProfileRequest r, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var valid = await db.Services.Where(x => r.ServiceIds.Contains(x.Id)).Select(x => x.Id).ToListAsync(ct);
        if (valid.Count == 0) throw AppException.BadRequest("services_required", "Choose at least one service");
        me.SpecialtyAr = r.SpecialtyAr?.Trim() ?? ""; me.SpecialtyEn = r.SpecialtyEn?.Trim() ?? "";
        me.BioAr = string.IsNullOrWhiteSpace(r.BioAr) ? null : r.BioAr.Trim();
        me.BioEn = string.IsNullOrWhiteSpace(r.BioEn) ? null : r.BioEn.Trim();
        var current = await db.BarberServices.Where(x => x.BarberId == me.Id).ToListAsync(ct);
        db.BarberServices.RemoveRange(current.Where(x => !valid.Contains(x.ServiceId)));
        foreach (var id in valid.Where(id => current.All(x => x.ServiceId != id)))
            db.BarberServices.Add(new BarberService { BarberId = me.Id, ServiceId = id });
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private static readonly Dictionary<string, string> PhotoTypes = new() { ["image/jpeg"] = ".jpg", ["image/png"] = ".png", ["image/webp"] = ".webp" };

    private async Task<string> SaveImageAsync(IFormFile file, string folder, int barberId, IWebHostEnvironment web, CancellationToken ct)
    {
        if (file is null || file.Length == 0 || !PhotoTypes.TryGetValue(file.ContentType, out var ext))
            throw AppException.BadRequest("bad_image", "Upload a JPEG, PNG or WebP image");
        if (file.Length > 3_000_000) throw AppException.BadRequest("too_large", "Image must be under 3 MB");
        var root = web.WebRootPath ?? Path.Combine(AppContext.BaseDirectory, "wwwroot");
        var dir = Path.Combine(root, "uploads", folder);
        Directory.CreateDirectory(dir);
        var name = $"{barberId}-{DateTime.UtcNow.Ticks}{ext}";   // server-chosen name
        await using (var fs = System.IO.File.Create(Path.Combine(dir, name))) await file.CopyToAsync(fs, ct);
        return $"uploads/{folder}/{name}";
    }

    /// <summary>Add a picture of his work to the portfolio (max 12).</summary>
    [HttpPost("photos"), RequestSizeLimit(4_000_000)]
    public async Task<PhotoDto> AddPhoto(IFormFile file, [FromForm] string? caption, [FromServices] IWebHostEnvironment web, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (await db.BarberPhotos.CountAsync(p => p.BarberId == me.Id, ct) >= 12) throw AppException.Conflict("too_many_photos", "Up to 12 photos");
        var p = new BarberPhoto { BarberId = me.Id, Url = await SaveImageAsync(file, "portfolio", me.Id, web, ct), Caption = string.IsNullOrWhiteSpace(caption) ? null : caption.Trim()[..Math.Min(caption.Trim().Length, 120)] };
        db.BarberPhotos.Add(p);
        await db.SaveChangesAsync(ct);
        return new PhotoDto(p.Id, p.Url, p.Caption);
    }

    [HttpDelete("photos/{id:int}")]
    public async Task<IActionResult> DeletePhoto(int id, [FromServices] IWebHostEnvironment web, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var p = await db.BarberPhotos.FirstOrDefaultAsync(x => x.Id == id && x.BarberId == me.Id, ct) ?? throw AppException.NotFound("photo_not_found");
        var path = Path.Combine(web.WebRootPath ?? "wwwroot", p.Url.Replace('/', Path.DirectorySeparatorChar));
        if (p.Url.StartsWith("uploads/") && System.IO.File.Exists(path)) System.IO.File.Delete(path);
        db.BarberPhotos.Remove(p);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    /// <summary>The barber's own profile picture (shown instead of the initials medallion).</summary>
    [HttpPost("avatar"), RequestSizeLimit(4_000_000)]
    public async Task<object> Avatar(IFormFile file, [FromServices] IWebHostEnvironment web, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        me.PhotoUrl = await SaveImageAsync(file, "barbers", me.Id, web, ct);
        await db.SaveChangesAsync(ct);
        return new { photoUrl = me.PhotoUrl };
    }

    [HttpGet("summary")]
    public async Task<BarberSummaryDto> Summary(CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var today = clock.Today.ToDateTime(TimeOnly.MinValue);
        var weekAgo = today.AddDays(-6);
        var todays = db.Appointments.Where(a => a.BarberId == me.Id && a.StartsAt >= today && a.StartsAt < today.AddDays(1) && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined);
        var count = await todays.CountAsync(ct);
        var revenue = await todays.Where(a => a.Status != AppointmentStatus.NoShow).SumAsync(a => a.Price, ct);
        var week = await db.Appointments.CountAsync(a => a.BarberId == me.Id && a.Status == AppointmentStatus.Completed && a.StartsAt >= weekAgo, ct);
        var reviews = db.Reviews.Where(r => r.Appointment.BarberId == me.Id);
        var rc = await reviews.CountAsync(ct);
        var avg = rc == 0 ? 0 : await reviews.AverageAsync(r => (double)r.Rating, ct);
        var pending = await db.Appointments.CountAsync(a => a.BarberId == me.Id && a.Status == AppointmentStatus.Pending && a.StartsAt > clock.Now, ct);
        var done7 = await db.Appointments.Where(a => a.BarberId == me.Id && a.Status == AppointmentStatus.Completed && a.StartsAt >= weekAgo && a.StartsAt < today.AddDays(1))
            .Select(a => new { a.StartsAt, a.Price }).ToListAsync(ct);
        var t0 = clock.Today;
        var earnings = Enumerable.Range(0, 7).Select(i => t0.AddDays(i - 6))
            .Select(d => new AmountByDay(d, done7.Where(x => DateOnly.FromDateTime(x.StartsAt) == d).Sum(x => x.Price))).ToList();
        return new BarberSummaryDto(count, revenue, week, Math.Round(avg, 1), rc, pending, me.IsActive, earnings);
    }

    [HttpPatch("appointments/{id:int}/status")]
    public async Task<AppointmentDto> SetStatus(int id, StatusRequest r, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (!Enum.TryParse<AppointmentStatus>(r.Status, true, out var status) || status is not (AppointmentStatus.Completed or AppointmentStatus.NoShow))
            throw AppException.BadRequest("bad_status", "Status must be Completed or NoShow");

        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review).Include(x => x.Customer)
                    .FirstOrDefaultAsync(x => x.Id == id && x.BarberId == me.Id, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (a.Status != AppointmentStatus.Confirmed) throw AppException.Conflict("not_active", "Appointment is not active");
        if (a.StartsAt > clock.Now) throw AppException.Conflict("not_started", "This appointment has not started yet");

        a.Status = status;
        if (status == AppointmentStatus.Completed)
            notes.Add(a.CustomerId, NotificationType.Completed, "نعيماً! قيّم زيارتك", "Looking sharp! Rate your visit",
                $"كيف كانت تجربتك عند {me.NameAr}؟", $"How was your visit with {me.NameEn}?");
        if (status == AppointmentStatus.NoShow)
            await notes.AddToOwnerAsync(me.SalonId, NotificationType.NoShow, "زبون ما حضر", "Customer did not show up",
                $"{a.Customer.FullName} ما حضر لموعد {a.Service.NameAr} عند {me.NameAr} يوم {a.StartsAt:yyyy-MM-dd} الساعة {a.StartsAt:HH:mm}",
                $"{a.Customer.FullName} missed {a.Service.NameEn} with {me.NameEn} on {a.StartsAt:yyyy-MM-dd} at {a.StartsAt:HH:mm}", ct);
        await db.SaveChangesAsync(ct);
        return a.ToDto(clock.Now, _o.CancelHours, includeCustomer: true);
    }

    /// <summary>All future requests still waiting for this barber's answer.</summary>
    [HttpGet("pending")]
    public async Task<List<AppointmentDto>> Pending(CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var now = clock.Now;
        var list = await db.Appointments.AsNoTracking().Include(a => a.Barber).Include(a => a.Service).Include(a => a.Review).Include(a => a.Customer)
            .Where(a => a.BarberId == me.Id && a.Status == AppointmentStatus.Pending && a.StartsAt > now).OrderBy(a => a.StartsAt).ToListAsync(ct);
        var ids = list.Select(a => a.CustomerId).Distinct().ToList();
        var visits = await db.Appointments.Where(a => ids.Contains(a.CustomerId) && a.Status == AppointmentStatus.Completed)
            .GroupBy(a => a.CustomerId).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        return list.Select(a => a.ToDto(now, _o.CancelHours, includeCustomer: true, customerVisits: visits.GetValueOrDefault(a.CustomerId))).ToList();
    }

    /// <summary>Answer a booking request: accept, decline or suggest another time.</summary>
    [HttpPatch("appointments/{id:int}/respond")]
    public async Task<AppointmentDto> Respond(int id, RespondRequest r, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var a = await booking.RespondAsync(me.Id, id, r.Action, r.Time, r.Note, ct);
        return a.ToDto(clock.Now, _o.CancelHours, includeCustomer: true);
    }

    /// <summary>Cancel one of my upcoming appointments (I'm not free any more). The customer gets the reason.</summary>
    [HttpPatch("appointments/{id:int}/cancel")]
    public async Task<AppointmentDto> Cancel(int id, BarberCancelRequest r, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var a = await booking.CancelByBarberAsync(me.Id, id, r.Reason, ct);
        return a.ToDto(clock.Now, _o.CancelHours, includeCustomer: true);
    }

    [HttpGet("hours")]
    public async Task<List<HourDto>> Hours(CancellationToken ct)
    {
        var me = await MeAsync(ct);
        var rows = await db.WorkingHours.AsNoTracking().Where(h => h.BarberId == me.Id).ToListAsync(ct);
        return Enumerable.Range(0, 7).Select(d =>
        {
            var h = rows.FirstOrDefault(x => (int)x.DayOfWeek == d);
            return h is null ? new HourDto(d, true, null, null, null, null)
                : new HourDto(d, false, Map.Hm(h.OpenTime), Map.Hm(h.CloseTime), h.BreakStart is { } bs ? Map.Hm(bs) : null, h.BreakEnd is { } be ? Map.Hm(be) : null);
        }).ToList();
    }

    /// <summary>The barber edits his own weekly hours. Existing bookings are kept.</summary>
    [HttpPut("hours")]
    public async Task<IActionResult> SaveHours(List<HourDto> days, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        static TimeOnly? T(string? s) => TimeOnly.TryParseExact(s, "HH:mm", System.Globalization.CultureInfo.InvariantCulture,
            System.Globalization.DateTimeStyles.None, out var t) ? t : null;
        var rows = await db.WorkingHours.Where(h => h.BarberId == me.Id).ToListAsync(ct);
        for (var day = 0; day <= 6; day++)
        {
            var row = rows.FirstOrDefault(h => (int)h.DayOfWeek == day);
            var d = days.FirstOrDefault(x => x.Day == day);
            if (d is null || d.Off) { if (row is not null) db.WorkingHours.Remove(row); continue; }   // updated in place: no unique-index clash
            if (T(d.Open) is not TimeOnly o || T(d.Close) is not TimeOnly c || c <= o) throw AppException.BadRequest("bad_hours", "Closing time must be after opening time");
            var bs = T(d.BreakStart); var be = T(d.BreakEnd);
            if (bs is null || be is null || be <= bs || bs < o || be > c) { bs = null; be = null; }
            row ??= db.WorkingHours.Add(new WorkingHour { BarberId = me.Id, DayOfWeek = (DayOfWeek)day }).Entity;
            row.OpenTime = o; row.CloseTime = c; row.BreakStart = bs; row.BreakEnd = be;
        }
        await db.SaveChangesAsync(ct);
        await live.ChangedAsync(me.Id, clock.Today, "hours");
        return NoContent();
    }

    [HttpPost("time-off")]
    public async Task<IActionResult> TimeOff(TimeOffRequest r, CancellationToken ct)
    {
        var me = await MeAsync(ct);
        if (r.Date < clock.Today) throw AppException.BadRequest("past_date", "Date is in the past");
        var start = r.Date.ToDateTime(TimeOnly.MinValue);
        if (await db.Appointments.AnyAsync(a => a.BarberId == me.Id && a.Status == AppointmentStatus.Confirmed && a.StartsAt >= start && a.StartsAt < start.AddDays(1), ct))
            throw AppException.Conflict("has_bookings", "There are bookings on this day");
        if (!await db.TimeOffs.AnyAsync(t => t.BarberId == me.Id && t.Date == r.Date, ct))
        {
            db.TimeOffs.Add(new TimeOff { BarberId = me.Id, Date = r.Date, Reason = r.Reason });
            await db.SaveChangesAsync(ct);
            await live.ChangedAsync(me.Id, r.Date, "time_off");
        }
        return NoContent();
    }
}

/// <summary>Shop owner: numbers, prices and who is working.</summary>
[ApiController, Authorize(Roles = "Admin")]
[Route("api/admin")]
public sealed class AdminController(IAppDbContext db, IShopClock clock, IWebHostEnvironment web, NotificationService notes, ISlotNotifier live) : ApiBase
{
    private static readonly Dictionary<string, string> ImageTypes = new()
    {
        ["image/jpeg"] = ".jpg", ["image/png"] = ".png", ["image/webp"] = ".webp",
    };

    /// <summary>Upload a real photo for a barber (JPEG/PNG/WebP, max 3 MB). Saved under wwwroot/uploads/barbers.</summary>
    [HttpPost("barbers/{id:int}/photo"), RequestSizeLimit(4_000_000)]
    public async Task<object> UploadBarberPhoto(int id, IFormFile file, CancellationToken ct)
    {
        var b = await db.Barbers.FindAsync([id], ct) ?? throw AppException.NotFound("barber_not_found");
        if (file is null || file.Length == 0 || !ImageTypes.TryGetValue(file.ContentType, out var ext))
            throw AppException.BadRequest("bad_image", "Upload a JPEG, PNG or WebP image");
        if (file.Length > 3_000_000) throw AppException.BadRequest("too_large", "Image must be under 3 MB");

        var root = web.WebRootPath ?? Path.Combine(AppContext.BaseDirectory, "wwwroot");
        var dir = Path.Combine(root, "uploads", "barbers");
        Directory.CreateDirectory(dir);
        var name = $"{id}-{DateTime.UtcNow.Ticks}{ext}";   // server-chosen name: never trust the uploaded file name
        await using (var fs = System.IO.File.Create(Path.Combine(dir, name)))
            await file.CopyToAsync(fs, ct);

        if (b.PhotoUrl is { } old && old.StartsWith("uploads/barbers/"))
        {
            var oldPath = Path.Combine(root, old.Replace('/', Path.DirectorySeparatorChar));
            if (System.IO.File.Exists(oldPath)) System.IO.File.Delete(oldPath);
        }
        b.PhotoUrl = $"uploads/barbers/{name}";
        await db.SaveChangesAsync(ct);
        return new { photoUrl = b.PhotoUrl };
    }

    [HttpGet("stats")]
    public async Task<AdminStatsDto> Stats(CancellationToken ct)
    {
        var now = clock.Now;
        var today = clock.Today;
        var dayStart = today.ToDateTime(TimeOnly.MinValue);
        var monthStart = new DateTime(today.Year, today.Month, 1);
        var from7 = dayStart.AddDays(-6);
        var from30 = dayStart.AddDays(-29);
        var active = db.Appointments.Where(a => a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined);

        var customers = await db.Users.CountAsync(u => u.Role == UserRole.Customer, ct);
        var todayCount = await active.CountAsync(a => a.StartsAt >= dayStart && a.StartsAt < dayStart.AddDays(1), ct);
        var upcoming = await db.Appointments.CountAsync(a => a.Status == AppointmentStatus.Confirmed && a.StartsAt > now, ct);
        var revenueMonth = await db.Appointments.Where(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= monthStart).SumAsync(a => a.Price, ct);

        var done30 = await db.Appointments.CountAsync(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= from30, ct);
        var noShow30 = await db.Appointments.CountAsync(a => a.Status == AppointmentStatus.NoShow && a.StartsAt >= from30, ct);
        var noShowRate = done30 + noShow30 == 0 ? 0 : Math.Round(100.0 * noShow30 / (done30 + noShow30), 1);

        var last7 = await db.Appointments.Where(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= from7 && a.StartsAt < dayStart.AddDays(1))
            .Select(a => new { a.StartsAt, a.Price }).ToListAsync(ct);
        var revenue7 = Enumerable.Range(0, 7).Select(i => today.AddDays(i - 6))
            .Select(d => new AmountByDay(d, last7.Where(x => DateOnly.FromDateTime(x.StartsAt) == d).Sum(x => x.Price))).ToList();

        var services = await db.Services.AsNoTracking().ToListAsync(ct);
        var top = (await active.Where(a => a.StartsAt >= from30).GroupBy(a => a.ServiceId)
                .Select(g => new { ServiceId = g.Key, Count = g.Count() }).ToListAsync(ct))
            .OrderByDescending(x => x.Count).Take(5)
            .Select(x => { var s = services.First(v => v.Id == x.ServiceId); return new ServiceCount(s.Id, s.NameAr, s.NameEn, x.Count); })
            .ToList();

        var barbers = await db.Barbers.AsNoTracking().OrderBy(b => b.Id).ToListAsync(ct);
        var completed = await db.Appointments.Where(a => a.Status == AppointmentStatus.Completed && a.StartsAt >= from30)
            .GroupBy(a => a.BarberId).Select(g => new { BarberId = g.Key, Count = g.Count() }).ToListAsync(ct);
        var ratings = await db.Reviews.GroupBy(r => r.Appointment.BarberId)
            .Select(g => new { BarberId = g.Key, Avg = g.Average(r => (double)r.Rating) }).ToListAsync(ct);
        var perf = barbers.Select(b => new BarberPerformance(b.Id, b.NameAr, b.NameEn, b.PhotoUrl, b.AvatarColor,
            completed.FirstOrDefault(c => c.BarberId == b.Id)?.Count ?? 0,
            Math.Round(ratings.FirstOrDefault(r => r.BarberId == b.Id)?.Avg ?? 0, 1), b.IsActive)).ToList();

        return new AdminStatsDto(customers, todayCount, upcoming, revenueMonth, noShowRate, revenue7, top, perf);
    }

    [HttpGet("services")]
    public async Task<List<ServiceDto>> Services(CancellationToken ct) =>
        (await db.Services.AsNoTracking().OrderBy(s => s.SortOrder).ThenBy(s => s.Id).ToListAsync(ct)).Select(s => s.ToDto()).ToList();

    [HttpPost("services")]
    public async Task<ActionResult<ServiceDto>> CreateService(ServiceUpsertRequest r, CancellationToken ct)
    {
        var s = new Service { SortOrder = await db.Services.CountAsync(ct) + 1 };
        Apply(s, r);
        db.Services.Add(s);
        await db.SaveChangesAsync(ct);
        return Created($"/api/admin/services/{s.Id}", s.ToDto());
    }

    [HttpPut("services/{id:int}")]
    public async Task<ServiceDto> UpdateService(int id, ServiceUpsertRequest r, CancellationToken ct)
    {
        var s = await db.Services.FindAsync([id], ct) ?? throw AppException.NotFound("service_not_found");
        Apply(s, r);
        await db.SaveChangesAsync(ct);
        return s.ToDto();
    }

    [HttpGet("barbers")]
    public async Task<List<OwnerBarberDto>> AllBarbers(CancellationToken ct) =>
        await db.Barbers.AsNoTracking().OrderBy(b => b.Id)
            .Select(b => new OwnerBarberDto(b.Id, b.NameAr, b.NameEn, b.PhotoUrl, b.AvatarColor, b.IsActive,
                b.Appointments.Count(a => a.Status == AppointmentStatus.Completed),
                b.Appointments.Count(a => a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.Pending),
                0, b.User != null ? b.User.Email : ""))
            .ToListAsync(ct);

    [HttpGet("salons")]
    public async Task<List<SalonDto>> Salons(CancellationToken ct) =>
        (await db.Salons.AsNoTracking().OrderBy(s => s.Id).Select(s => new { Salon = s, Count = s.Barbers.Count }).ToListAsync(ct))
        .Select(x => x.Salon.ToDto(x.Count)).ToList();

    [HttpPatch("salons/{id:int}/active")]
    public async Task<IActionResult> SetSalonActive(int id, ActiveRequest r, CancellationToken ct)
    {
        var s = await db.Salons.FindAsync([id], ct) ?? throw AppException.NotFound("salon_not_found");
        var changed = s.IsActive != r.IsActive;
        s.IsActive = r.IsActive;
        if (changed && s.OwnerId is int owner)
        {
            if (r.IsActive)
                notes.Add(owner, NotificationType.SalonStatus, "الإدارة وافقت على صالونك ✅", "Your salon is approved ✅",
                    $"{s.NameAr} صار ظاهر للزبائن. فعّل حلاقينك وخلّيهم يستقبلوا الحجوزات.", $"{s.NameEn} is now visible to customers. Approve your barbers so they can take bookings.");
            else
                notes.Add(owner, NotificationType.SalonStatus, "الإدارة أوقفت صالونك مؤقتاً", "Your salon was suspended",
                    $"{s.NameAr} مخفي عن الزبائن حالياً، وما بينحجز عند حلاقينه. تواصل مع إدارة BARBERX.", $"{s.NameEn} is hidden from customers and cannot take bookings. Please contact BARBERX.");
        }
        await db.SaveChangesAsync(ct);
        await live.UserAsync(s.OwnerId, "approval");
        return NoContent();
    }

    [HttpPatch("barbers/{id:int}/active")]
    public async Task<IActionResult> SetBarberActive(int id, ActiveRequest r, CancellationToken ct)
    {
        var b = await db.Barbers.Include(x => x.Salon).FirstOrDefaultAsync(x => x.Id == id, ct) ?? throw AppException.NotFound("barber_not_found");
        var wasActive = b.IsActive;
        b.IsActive = r.IsActive;
        if (wasActive != r.IsActive)
        {
            if (b.UserId is int bu)
                notes.Add(bu, NotificationType.Approval, r.IsActive ? "تم تفعيل حسابك" : "تم إيقاف حسابك", r.IsActive ? "Your profile is live" : "Your profile was paused",
                    r.IsActive ? "إدارة BARBERX فعّلت حسابك. الزبائن يقدروا يحجزوا عندك الآن." : "إدارة BARBERX أوقفت ظهورك للزبائن مؤقتاً.",
                    r.IsActive ? "BARBERX approved you. Customers can now book with you." : "BARBERX has hidden your profile from customers for now.");
            await notes.AddToOwnerAsync(b.SalonId, NotificationType.Approval, r.IsActive ? "الإدارة فعّلت حلاق بصالونك" : "الإدارة أوقفت حلاق بصالونك",
                r.IsActive ? "BARBERX approved one of your barbers" : "BARBERX paused one of your barbers",
                $"{b.NameAr}" + (r.IsActive ? " صار ظاهر للزبائن." : " مخفي عن الزبائن حالياً."),
                $"{b.NameEn}" + (r.IsActive ? " is now visible to customers." : " is hidden from customers for now."), ct);
        }
        await db.SaveChangesAsync(ct);
        await live.UserAsync(b.UserId, "approval");
        return NoContent();
    }

    private static void Apply(Service s, ServiceUpsertRequest r)
    {
        s.NameAr = r.NameAr.Trim(); s.NameEn = r.NameEn.Trim();
        s.DescriptionAr = r.DescriptionAr; s.DescriptionEn = r.DescriptionEn;
        s.DurationMinutes = r.DurationMinutes; s.Price = r.Price;
        s.Icon = string.IsNullOrWhiteSpace(r.Icon) ? "scissors" : r.Icon; s.IsActive = r.IsActive;
    }
}
