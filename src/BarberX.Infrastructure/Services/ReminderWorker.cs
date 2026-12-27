using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace BarberX.Infrastructure.Services;

/// <summary>Every 5 minutes: sends the "your appointment is in 1 hour" reminder (in-app + WhatsApp/SMS).</summary>
public sealed class ReminderWorker(IServiceScopeFactory scopes, ILogger<ReminderWorker> logger) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken ct)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromMinutes(5));
        try
        {
            do
            {
                try { await RunOnceAsync(ct); }
                catch (Exception ex) when (!ct.IsCancellationRequested) { logger.LogWarning(ex, "Reminder run failed"); }
            } while (await timer.WaitForNextTickAsync(ct));
        }
        catch (OperationCanceledException) { /* shutting down */ }
    }

    private async Task RunOnceAsync(CancellationToken ct)
    {
        using var scope = scopes.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var clock = scope.ServiceProvider.GetRequiredService<IShopClock>();
        var notes = scope.ServiceProvider.GetRequiredService<NotificationService>();
        var sms = scope.ServiceProvider.GetRequiredService<IOutboundMessenger>();
        var now = clock.Now;
        var until = now.AddMinutes(60);

        var due = await db.Appointments.Include(a => a.Barber).Include(a => a.Customer)
            .Where(a => a.Status == AppointmentStatus.Confirmed && !a.ReminderSent && a.StartsAt > now && a.StartsAt <= until)
            .ToListAsync(ct);

        foreach (var a in due)
        {
            var t = a.StartsAt.ToString("HH:mm");
            notes.Add(a.CustomerId, NotificationType.Reminder,
                "تذكير بموعدك", "Appointment reminder",
                $"موعدك عند {a.Barber.NameAr} الساعة {t}", $"Your appointment with {a.Barber.NameEn} is at {t}");
            a.ReminderSent = true;
            await sms.SendAsync(a.Customer.Phone, $"BARBERX reminder: your appointment with {a.Barber.NameEn} is today at {t}.", ct);
        }
        if (due.Count > 0) await db.SaveChangesAsync(ct);
    }
}
