using Microsoft.EntityFrameworkCore.Infrastructure;

namespace BarberX.Application.Abstractions;

/// <summary>
/// The database as the application layer sees it. Implemented by AppDbContext (Infrastructure).
/// EF Core's DbContext already is a Unit of Work and each DbSet a Repository, so the services
/// and controllers depend on this interface instead of a concrete database class.
/// </summary>
public interface IAppDbContext
{
    DbSet<User> Users { get; }
    DbSet<Salon> Salons { get; }
    DbSet<Barber> Barbers { get; }
    DbSet<BarberService> BarberServices { get; }
    DbSet<Service> Services { get; }
    DbSet<WorkingHour> WorkingHours { get; }
    DbSet<TimeOff> TimeOffs { get; }
    DbSet<Appointment> Appointments { get; }
    DbSet<Review> Reviews { get; }
    DbSet<FavoriteBarber> FavoriteBarbers { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<Message> Messages { get; }
    DbSet<BarberPhoto> BarberPhotos { get; }
    DbSet<WaitlistEntry> WaitlistEntries { get; }

    DatabaseFacade Database { get; }
    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}

/// <summary>Real-time pushes to the browser (implemented with SignalR in the Api project).</summary>
public interface ISlotNotifier
{
    Task ChangedAsync(int barberId, DateOnly date, string reason);
    Task UserAsync(int? userId, string kind, int? appointmentId = null);
}

/// <summary>Issues the JWT access token after a successful sign-in.</summary>
public interface ITokenService
{
    string Create(User user);
}

/// <summary>WhatsApp / SMS to the customer's phone (reminders, confirmations, waitlist). Never throws.</summary>
public interface IOutboundMessenger
{
    Task SendAsync(string? phone, string text, CancellationToken ct = default);
}
