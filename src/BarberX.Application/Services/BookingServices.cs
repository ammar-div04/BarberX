using System.Data;
using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace BarberX.Application.Services;

public sealed record DaySlots(DateOnly Date, bool IsOff, TimeOnly? Open, TimeOnly? Close, IReadOnlyList<SlotResult> Slots)
{
    public static DaySlots Off(DateOnly date) => new(date, true, null, null, []);
    public int FreeCount => Slots.Count(s => s.State == SlotState.Free);
}

/// <summary>Everything needed to compute availability for a set of barbers over a date range, loaded in 3 queries.</summary>
public sealed record AvailabilityWindow(
    Dictionary<int, List<WorkingHour>> Hours,
    HashSet<(int BarberId, DateOnly Date)> Off,
    List<(int BarberId, DateTime Start, DateTime End, int CustomerId)> Busy);

public sealed class AvailabilityService(IAppDbContext db, IShopClock clock, IOptions<ShopOptions> options)
{
    private readonly ShopOptions _o = options.Value;

    public async Task<AvailabilityWindow> LoadAsync(IReadOnlyCollection<int> barberIds, DateOnly from, DateOnly to, CancellationToken ct = default)
    {
        var ids = barberIds.ToList();
        var hours = await db.WorkingHours.AsNoTracking().Where(w => ids.Contains(w.BarberId)).ToListAsync(ct);
        var offs = await db.TimeOffs.AsNoTracking()
            .Where(t => ids.Contains(t.BarberId) && t.Date >= from && t.Date <= to)
            .Select(t => new { t.BarberId, t.Date }).ToListAsync(ct);

        var start = from.ToDateTime(TimeOnly.MinValue);
        var end = to.AddDays(1).ToDateTime(TimeOnly.MinValue);
        var busy = await db.Appointments.AsNoTracking()
            .Where(a => ids.Contains(a.BarberId) && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined && a.StartsAt < end && a.EndsAt > start)
            .Select(a => new { a.BarberId, a.StartsAt, a.EndsAt, a.CustomerId }).ToListAsync(ct);

        return new AvailabilityWindow(
            hours.GroupBy(h => h.BarberId).ToDictionary(g => g.Key, g => g.ToList()),
            offs.Select(o => (o.BarberId, o.Date)).ToHashSet(),
            busy.Select(b => (b.BarberId, b.StartsAt, b.EndsAt, b.CustomerId)).ToList());
    }

    public DaySlots Compute(AvailabilityWindow w, int barberId, DateOnly date, int duration, int? userId)
    {
        var wh = w.Hours.TryGetValue(barberId, out var list) ? list.FirstOrDefault(h => h.DayOfWeek == date.DayOfWeek) : null;
        if (wh is null || w.Off.Contains((barberId, date))) return DaySlots.Off(date);

        var today = clock.Today;
        if (date < today || date > today.AddDays(_o.MaxDaysAhead)) return new DaySlots(date, false, wh.OpenTime, wh.CloseTime, []);

        var blocks = new List<Block>();
        if (wh.BreakStart is TimeOnly bs && wh.BreakEnd is TimeOnly be) blocks.Add(new Block(Min(bs), Min(be), SlotState.Break));

        var dayStart = date.ToDateTime(TimeOnly.MinValue);
        var dayEnd = dayStart.AddDays(1);
        foreach (var b in w.Busy.Where(x => x.BarberId == barberId && x.Start < dayEnd && x.End > dayStart))
        {
            var s = (int)Math.Max(0, (b.Start - dayStart).TotalMinutes);
            var e = (int)Math.Min(1440, (b.End - dayStart).TotalMinutes);
            blocks.Add(new Block(s, e, userId.HasValue && b.CustomerId == userId ? SlotState.Mine : SlotState.Taken));
        }

        int? notBefore = date == today ? (int)clock.Now.TimeOfDay.TotalMinutes + _o.LeadMinutes : null;
        var slots = SlotCalculator.Compute(Min(wh.OpenTime), Min(wh.CloseTime), blocks, duration, _o.SlotStepMinutes, notBefore);
        return new DaySlots(date, false, wh.OpenTime, wh.CloseTime, slots);
    }

    public (DateOnly Date, int Minute)? Earliest(AvailabilityWindow w, int barberId, DateOnly from, int days, int duration, int? userId)
    {
        for (var i = 0; i < days; i++)
        {
            var d = from.AddDays(i);
            var free = Compute(w, barberId, d, duration, userId).Slots.FirstOrDefault(s => s.State == SlotState.Free);
            if (free != default) return (d, free.Minute);
        }
        return null;
    }

    public async Task<DaySlots> GetDayAsync(int barberId, DateOnly date, int duration, int? userId, CancellationToken ct = default) =>
        Compute(await LoadAsync([barberId], date, date, ct), barberId, date, duration, userId);

    public async Task<List<DaySlots>> GetDaysAsync(int barberId, DateOnly from, int count, int duration, int? userId, CancellationToken ct = default)
    {
        var w = await LoadAsync([barberId], from, from.AddDays(count - 1), ct);
        return Enumerable.Range(0, count).Select(i => Compute(w, barberId, from.AddDays(i), duration, userId)).ToList();
    }

    public async Task<(int BarberId, DateOnly Date, int Minute)?> FindEarliestAsync(IReadOnlyCollection<int> barberIds, int duration, int? userId, CancellationToken ct = default)
    {
        var from = clock.Today;
        var w = await LoadAsync(barberIds, from, from.AddDays(_o.SearchDays - 1), ct);
        for (var i = 0; i < _o.SearchDays; i++)
        {
            var d = from.AddDays(i);
            (int BarberId, DateOnly Date, int Minute)? best = null;
            foreach (var id in barberIds)
            {
                var free = Compute(w, id, d, duration, userId).Slots.FirstOrDefault(s => s.State == SlotState.Free);
                if (free != default && (best is null || free.Minute < best.Value.Minute)) best = (id, d, free.Minute);
            }
            if (best is not null) return best;
        }
        return null;
    }

    private static int Min(TimeOnly t) => t.Hour * 60 + t.Minute;
}

public sealed class BookingService(IAppDbContext db, AvailabilityService availability, IShopClock clock,
    NotificationService notes, ISlotNotifier live, WaitlistNotifier waitlist, IOutboundMessenger sms, IOptions<ShopOptions> options)
{
    private readonly ShopOptions _o = options.Value;

    /// <summary>
    /// Books inside a SERIALIZABLE transaction: the availability check and the insert are atomic,
    /// so two customers clicking the same slot at the same second cannot both win.
    /// The filtered unique index on (BarberId, StartsAt) is the final safety net.
    /// </summary>
    public async Task<Appointment> BookAsync(int userId, int barberId, int serviceId, DateOnly date, string time, string? customerNotes, CancellationToken ct)
    {
        if (!TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var t))
            throw AppException.BadRequest("bad_time", "Time must be HH:mm");

        var service = await db.Services.FirstOrDefaultAsync(s => s.Id == serviceId && s.IsActive, ct)
            ?? throw AppException.NotFound("service_not_found", "Service not found");
        var barber = await db.Barbers.FirstOrDefaultAsync(b => b.Id == barberId && b.IsActive && b.Salon!.IsActive, ct)
            ?? throw AppException.NotFound("barber_not_found", "Barber not found");
        if (!await db.BarberServices.AnyAsync(x => x.BarberId == barberId && x.ServiceId == serviceId, ct))
            throw AppException.BadRequest("service_not_offered", "This barber does not offer this service");

        var startsAt = date.ToDateTime(t);
        var endsAt = startsAt.AddMinutes(service.DurationMinutes);
        if (date > clock.Today.AddDays(_o.MaxDaysAhead))
            throw AppException.BadRequest("too_far", "Date is too far ahead");

        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
        try
        {
            var day = await availability.GetDayAsync(barberId, date, service.DurationMinutes, userId, ct);
            var minute = t.Hour * 60 + t.Minute;
            var slot = day.Slots.FirstOrDefault(s => s.Minute == minute);
            if (day.IsOff || slot == default || slot.State != SlotState.Free)
                throw AppException.Conflict("slot_taken", "This time is no longer available");

            var clash = await db.Appointments.AnyAsync(a => a.CustomerId == userId && (a.Status == AppointmentStatus.Confirmed || a.Status == AppointmentStatus.Pending)
                                                             && a.StartsAt < endsAt && a.EndsAt > startsAt, ct);
            if (clash) throw AppException.Conflict("overlap_own", "You already have an appointment at this time");

            var reward = await Loyalty.IsDueAsync(db, userId, ct);   // every 10th visit is free

            var appt = new Appointment
            {
                CustomerId = userId, BarberId = barberId, ServiceId = serviceId, StartsAt = startsAt, EndsAt = endsAt,
                Price = reward ? 0 : service.Price, IsReward = reward,
                Notes = string.IsNullOrWhiteSpace(customerNotes) ? null : customerNotes.Trim(),
                Status = _o.RequireApproval ? AppointmentStatus.Pending : AppointmentStatus.Confirmed,
            };
            db.Appointments.Add(appt);
            if (barber.UserId is int barberUser)
                notes.Add(barberUser, NotificationType.Request, "طلب حجز جديد", "New booking request",
                    $"{service.NameAr} يوم {date:yyyy-MM-dd} الساعة {time}", $"{service.NameEn} on {date:yyyy-MM-dd} at {time}");
            if (_o.RequireApproval)
                notes.Add(userId, NotificationType.Booked, "تم إرسال طلبك", "Request sent",
                    $"بانتظار موافقة {barber.NameAr} على {service.NameAr} يوم {date:yyyy-MM-dd} الساعة {time}", $"Waiting for {barber.NameEn} to accept {service.NameEn} on {date:yyyy-MM-dd} at {time}");
            else notes.Add(userId, NotificationType.Booked, "تم تأكيد حجزك", "Booking confirmed",
                $"{service.NameAr} عند {barber.NameAr} يوم {date:yyyy-MM-dd} الساعة {time}",
                $"{service.NameEn} with {barber.NameEn} on {date:yyyy-MM-dd} at {time}");
            if (reward)
                notes.Add(userId, NotificationType.Reward, "زيارتك العاشرة مجانية 🎁", "Your 10th visit is on us 🎁",
                    "شكراً لولائك! هذا الحجز مجاني.", "Thanks for your loyalty! This booking is free.");
            var customerName = await db.Users.Where(u => u.Id == userId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "";
            var ownerId = await notes.AddToOwnerAsync(barber.SalonId, NotificationType.Booked, "حجز جديد بصالونك", "New booking in your salon",
                $"{customerName} حجز {service.NameAr} عند {barber.NameAr} يوم {date:yyyy-MM-dd} الساعة {time}",
                $"{customerName} booked {service.NameEn} with {barber.NameEn} on {date:yyyy-MM-dd} at {time}", ct);
            db.WaitlistEntries.RemoveRange(await db.WaitlistEntries.Where(w => w.CustomerId == userId && w.BarberId == barberId && w.Date == date).ToListAsync(ct));
            await db.SaveChangesAsync(ct);
            await tx.CommitAsync(ct);
            await live.ChangedAsync(barberId, date, "booked");
            await live.UserAsync(barber.UserId, "booking", appt.Id);
            await live.UserAsync(ownerId, "booking", appt.Id);

            appt.Barber = barber;
            appt.Service = service;
            return appt;
        }
        catch (Exception ex) when (ex is DbUpdateException || ex.GetType().Name == "SqlException")   // unique index / serialization conflict
        {
            try { await tx.RollbackAsync(ct); } catch { /* already rolled back by the server */ }
            throw AppException.Conflict("slot_taken", "This time is no longer available");
        }
    }

    public async Task<Appointment> CancelAsync(int userId, bool isAdmin, int id, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review)
                    .FirstOrDefaultAsync(x => x.Id == id, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (!isAdmin && a.CustomerId != userId) throw AppException.Forbidden("not_yours");
        if (a.Status is not (AppointmentStatus.Confirmed or AppointmentStatus.Pending)) throw AppException.Conflict("not_cancellable", "Appointment is not active");
        if (!isAdmin && a.StartsAt - clock.Now < TimeSpan.FromHours(_o.CancelHours))
            throw AppException.Conflict("too_late_to_cancel", $"Cancel at least {_o.CancelHours} hours before");

        a.Status = AppointmentStatus.Cancelled;
        a.CancelledAt = DateTime.UtcNow;
        notes.Add(a.CustomerId, NotificationType.Cancelled, "تم إلغاء موعدك", "Appointment cancelled",
            $"ألغي موعد {a.Service.NameAr} الساعة {a.StartsAt:HH:mm}", $"Your {a.Service.NameEn} at {a.StartsAt:HH:mm} was cancelled");
        if (a.Barber.UserId is int bu)
            notes.Add(bu, NotificationType.Cancelled, "تم إلغاء حجز", "Booking cancelled",
                $"ألغي موعد {a.Service.NameAr} يوم {a.StartsAt:yyyy-MM-dd} الساعة {a.StartsAt:HH:mm}",
                $"{a.Service.NameEn} on {a.StartsAt:yyyy-MM-dd} at {a.StartsAt:HH:mm} was cancelled");
        var who = await db.Users.Where(u => u.Id == a.CustomerId).Select(u => u.FullName).FirstOrDefaultAsync(ct) ?? "";
        var ownerId = await notes.AddToOwnerAsync(a.Barber.SalonId, NotificationType.Cancelled, "زبون ألغى موعده", "A customer cancelled",
            $"{who} ألغى موعد {a.Service.NameAr} عند {a.Barber.NameAr} يوم {a.StartsAt:yyyy-MM-dd} الساعة {a.StartsAt:HH:mm}",
            $"{who} cancelled {a.Service.NameEn} with {a.Barber.NameEn} on {a.StartsAt:yyyy-MM-dd} at {a.StartsAt:HH:mm}", ct);
        await waitlist.NotifyAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), a.CustomerId, ct);
        await db.SaveChangesAsync(ct);
        await live.ChangedAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), "cancelled");
        await live.UserAsync(a.Barber.UserId, "booking", a.Id);
        await live.UserAsync(a.CustomerId, "booking", a.Id);
        await live.UserAsync(ownerId, "booking", a.Id);
        return a;
    }

    /// <summary>The barber cancels one of his own upcoming appointments (confirmed or still pending), e.g. he is no longer free.
    /// The customer is told why, and anyone on the waitlist for that day hears that a time opened.</summary>
    public async Task<Appointment> CancelByBarberAsync(int barberId, int id, string? reason, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review).Include(x => x.Customer)
                    .FirstOrDefaultAsync(x => x.Id == id && x.BarberId == barberId, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (a.Status is not (AppointmentStatus.Confirmed or AppointmentStatus.Pending)) throw AppException.Conflict("not_cancellable", "Appointment is not active");
        if (a.StartsAt <= clock.Now) throw AppException.Conflict("already_started", "This appointment has already started");

        var why = string.IsNullOrWhiteSpace(reason) ? null : reason.Trim();
        var when = $"{a.StartsAt:yyyy-MM-dd} {a.StartsAt:HH:mm}";
        a.Status = AppointmentStatus.Cancelled;
        a.CancelledAt = DateTime.UtcNow;
        a.SuggestedStartsAt = null;
        a.ResponseNote = why;
        notes.Add(a.CustomerId, NotificationType.Cancelled, "الحلاق ألغى موعدك", "Your barber cancelled your appointment",
            $"{a.Barber.NameAr} ألغى موعد {a.Service.NameAr} {when}" + (why is null ? ". احجز وقت ثاني." : $". السبب: {why}"),
            $"{a.Barber.NameEn} cancelled your {a.Service.NameEn} on {when}" + (why is null ? ". Please book another time." : $". Reason: {why}"));
        await sms.SendAsync(a.Customer.Phone, $"BARBERX: {a.Barber.NameEn} cancelled your {a.Service.NameEn} on {when}. Please book another time in the app.", ct);
        var ownerId = await notes.AddToOwnerAsync(a.Barber.SalonId, NotificationType.Cancelled, "حلاق ألغى موعد زبون", "A barber cancelled a booking",
            $"{a.Barber.NameAr} ألغى موعد {a.Customer.FullName} ({a.Service.NameAr} {when})" + (why is null ? ". ما كتب سبب." : $". السبب: {why}"),
            $"{a.Barber.NameEn} cancelled {a.Customer.FullName}'s {a.Service.NameEn} on {when}" + (why is null ? ". No reason given." : $". Reason: {why}"), ct);
        await waitlist.NotifyAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), a.CustomerId, ct);
        await db.SaveChangesAsync(ct);
        await live.ChangedAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), "cancelled");
        await live.UserAsync(a.CustomerId, "booking", a.Id);
        await live.UserAsync(ownerId, "booking", a.Id);
        return a;
    }

    /// <summary>True if [start, start+duration) is free for this barber, ignoring the appointment being moved.</summary>
    public async Task<bool> IsFreeIgnoringAsync(Appointment a, DateTime start, int duration, CancellationToken ct)
    {
        var date = DateOnly.FromDateTime(start);
        var w = await availability.LoadAsync([a.BarberId], date, date, ct);
        w.Busy.RemoveAll(b => b.Start == a.StartsAt && b.CustomerId == a.CustomerId);
        var minute = start.Hour * 60 + start.Minute;
        var slot = availability.Compute(w, a.BarberId, date, duration, a.CustomerId).Slots.FirstOrDefault(s => s.Minute == minute);
        return slot != default && slot.State == SlotState.Free;
    }

    /// <summary>The barber answers a Pending request: accept, decline, or suggest another time on the same day.</summary>
    public async Task<Appointment> RespondAsync(int barberId, int id, string action, string? time, string? note, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review).Include(x => x.Customer)
                    .FirstOrDefaultAsync(x => x.Id == id && x.BarberId == barberId, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (a.Status != AppointmentStatus.Pending) throw AppException.Conflict("not_pending", "This request was already answered");
        a.ResponseNote = string.IsNullOrWhiteSpace(note) ? null : note.Trim();
        var when = $"{a.StartsAt:yyyy-MM-dd} {a.StartsAt:HH:mm}";

        switch (action)
        {
            case "accept":
                a.Status = AppointmentStatus.Confirmed; a.SuggestedStartsAt = null;
                notes.Add(a.CustomerId, NotificationType.Accepted, "الحلاق وافق على حجزك", "Your booking was accepted",
                    $"{a.Barber.NameAr} أكّد موعدك {when}", $"{a.Barber.NameEn} confirmed your appointment on {when}");
                await sms.SendAsync(a.Customer.Phone, $"BARBERX: {a.Barber.NameEn} confirmed your {a.Service.NameEn} on {when}. See you!", ct);
                break;
            case "decline":
                a.Status = AppointmentStatus.Declined; a.CancelledAt = DateTime.UtcNow; a.SuggestedStartsAt = null;
                notes.Add(a.CustomerId, NotificationType.Declined, "الحلاق اعتذر عن الموعد", "Your request was declined",
                    $"{a.Barber.NameAr} ما بيقدر بموعد {when}. جرّب وقت ثاني.", $"{a.Barber.NameEn} can't make {when}. Please pick another time.");
                await waitlist.NotifyAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), a.CustomerId, ct);
                break;
            default:
                if (!TimeOnly.TryParseExact(time, "HH:mm", CultureInfo.InvariantCulture, DateTimeStyles.None, out var t))
                    throw AppException.BadRequest("bad_time", "Pick a time to suggest");
                var start = DateOnly.FromDateTime(a.StartsAt).ToDateTime(t);
                if (start == a.StartsAt) throw AppException.BadRequest("same_time", "Suggest a different time");
                if (start <= clock.Now.AddMinutes(_o.LeadMinutes) || !await IsFreeIgnoringAsync(a, start, (int)(a.EndsAt - a.StartsAt).TotalMinutes, ct))
                    throw AppException.Conflict("slot_taken", "That time is not available");
                a.SuggestedStartsAt = start;
                notes.Add(a.CustomerId, NotificationType.Suggested, "الحلاق اقترح وقت ثاني", "The barber suggested another time",
                    $"{a.Barber.NameAr} بيقترح الساعة {t:HH:mm} بدل {a.StartsAt:HH:mm}", $"{a.Barber.NameEn} suggests {t:HH:mm} instead of {a.StartsAt:HH:mm}");
                break;
        }
        await db.SaveChangesAsync(ct);
        await live.ChangedAsync(a.BarberId, DateOnly.FromDateTime(a.StartsAt), action);
        await live.UserAsync(a.CustomerId, "booking", a.Id);
        return a;
    }

    /// <summary>The customer accepts (moves the booking and confirms it) or declines (cancels) the barber's suggested time.</summary>
    public async Task<Appointment> AnswerSuggestionAsync(int userId, int id, bool accept, CancellationToken ct)
    {
        var a = await db.Appointments.Include(x => x.Barber).Include(x => x.Service).Include(x => x.Review)
                    .FirstOrDefaultAsync(x => x.Id == id && x.CustomerId == userId, ct)
                ?? throw AppException.NotFound("appointment_not_found");
        if (a.Status != AppointmentStatus.Pending || a.SuggestedStartsAt is not DateTime newStart)
            throw AppException.Conflict("no_suggestion", "There is no suggestion to answer");

        var oldDate = DateOnly.FromDateTime(a.StartsAt);
        if (accept)
        {
            var duration = a.EndsAt - a.StartsAt;
            await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable, ct);
            if (!await IsFreeIgnoringAsync(a, newStart, (int)duration.TotalMinutes, ct))
                throw AppException.Conflict("slot_taken", "That time was just taken");
            a.StartsAt = newStart; a.EndsAt = newStart + duration;
            a.Status = AppointmentStatus.Confirmed; a.SuggestedStartsAt = null;
            try { await db.SaveChangesAsync(ct); await tx.CommitAsync(ct); }
            catch (DbUpdateException) { throw AppException.Conflict("slot_taken", "That time was just taken"); }
        }
        else
        {
            a.Status = AppointmentStatus.Cancelled; a.CancelledAt = DateTime.UtcNow; a.SuggestedStartsAt = null;
            await waitlist.NotifyAsync(a.BarberId, oldDate, a.CustomerId, ct);
            await db.SaveChangesAsync(ct);
        }
        if (a.Barber.UserId is int bu)
        {
            notes.Add(bu, accept ? NotificationType.Accepted : NotificationType.Declined,
                accept ? "الزبون وافق على الوقت المقترح" : "الزبون رفض الوقت المقترح", accept ? "Customer accepted your time" : "Customer declined your time",
                $"{a.Service.NameAr} {a.StartsAt:yyyy-MM-dd HH:mm}", $"{a.Service.NameEn} {a.StartsAt:yyyy-MM-dd HH:mm}");
            await db.SaveChangesAsync(ct);
        }
        await live.ChangedAsync(a.BarberId, oldDate, accept ? "moved" : "cancelled");
        await live.UserAsync(a.Barber.UserId, "booking", a.Id);
        return a;
    }
}
