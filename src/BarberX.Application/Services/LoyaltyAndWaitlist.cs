namespace BarberX.Application.Services;

/// <summary>Loyalty programme: every 10th completed visit is free.</summary>
public static class Loyalty
{
    public const int Every = 10;

    /// <summary>The next booking is free when the customer has 9, 19, 29... completed visits and no free booking is already waiting.</summary>
    public static bool IsDue(int completedVisits, bool hasActiveReward) =>
        !hasActiveReward && completedVisits % Every == Every - 1;

    public static async Task<bool> IsDueAsync(IAppDbContext db, int userId, CancellationToken ct)
    {
        var completed = await db.Appointments.CountAsync(a => a.CustomerId == userId && a.Status == AppointmentStatus.Completed, ct);
        var active = await db.Appointments.AnyAsync(a => a.CustomerId == userId && a.IsReward
            && (a.Status == AppointmentStatus.Pending || a.Status == AppointmentStatus.Confirmed), ct);
        return IsDue(completed, active);
    }
}

/// <summary>"Notify me if a time opens": when a booking is cancelled or declined, everyone waiting for that barber on that day gets a notification (once).</summary>
public sealed class WaitlistNotifier(IAppDbContext db, NotificationService notes, IOutboundMessenger sms)
{
    /// <summary>Adds the notifications to the DbContext; the caller saves.</summary>
    public async Task NotifyAsync(int barberId, DateOnly date, int? exceptCustomerId, CancellationToken ct)
    {
        var waiting = await db.WaitlistEntries.Include(w => w.Customer).Include(w => w.Barber)
            .Where(w => w.BarberId == barberId && w.Date == date && w.NotifiedAt == null && w.CustomerId != exceptCustomerId)
            .ToListAsync(ct);
        foreach (var w in waiting)
        {
            w.NotifiedAt = DateTime.UtcNow;
            notes.Add(w.CustomerId, NotificationType.Waitlist, "انفتح وقت عند حلاقك!", "A time just opened up!",
                $"صار في وقت فاضي عند {w.Barber.NameAr} يوم {date:yyyy-MM-dd}. احجزه قبل ما يروح.",
                $"{w.Barber.NameEn} has a free time on {date:yyyy-MM-dd}. Book it before it's gone.");
            await sms.SendAsync(w.Customer.Phone, $"BARBERX: {w.Barber.NameEn} has a free time on {date:yyyy-MM-dd}. Book now in the app.", ct);
        }
    }
}

