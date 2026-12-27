using Microsoft.EntityFrameworkCore;

namespace BarberX.Infrastructure.Data;

/// <summary>EF Core database context for SQL Server: tables, relations, indexes and constraints.</summary>
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options), IAppDbContext
{
    public DbSet<User> Users => Set<User>();
    public DbSet<Salon> Salons => Set<Salon>();
    public DbSet<Barber> Barbers => Set<Barber>();
    public DbSet<BarberService> BarberServices => Set<BarberService>();
    public DbSet<Service> Services => Set<Service>();
    public DbSet<WorkingHour> WorkingHours => Set<WorkingHour>();
    public DbSet<TimeOff> TimeOffs => Set<TimeOff>();
    public DbSet<Appointment> Appointments => Set<Appointment>();
    public DbSet<Review> Reviews => Set<Review>();
    public DbSet<FavoriteBarber> FavoriteBarbers => Set<FavoriteBarber>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<BarberPhoto> BarberPhotos => Set<BarberPhoto>();
    public DbSet<WaitlistEntry> WaitlistEntries => Set<WaitlistEntry>();

    protected override void OnModelCreating(ModelBuilder b)
    {
        b.Entity<User>(e =>
        {
            e.Property(x => x.FullName).HasMaxLength(100).IsRequired();
            e.Property(x => x.Email).HasMaxLength(160).IsRequired();
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.PasswordHash).IsRequired();
            e.Property(x => x.Phone).HasMaxLength(20);
            e.Property(x => x.PreferredLanguage).HasMaxLength(2);
        });

        b.Entity<Salon>(e =>
        {
            e.Property(x => x.NameAr).HasMaxLength(100).IsRequired();
            e.Property(x => x.NameEn).HasMaxLength(100).IsRequired();
            e.Property(x => x.CityAr).HasMaxLength(60).IsRequired();
            e.Property(x => x.CityEn).HasMaxLength(60).IsRequired();
            e.Property(x => x.AddressAr).HasMaxLength(200);
            e.Property(x => x.AddressEn).HasMaxLength(200);
            e.Property(x => x.Phone).HasMaxLength(20);
            e.HasOne(x => x.Owner).WithMany().HasForeignKey(x => x.OwnerId).OnDelete(DeleteBehavior.SetNull);
            e.HasIndex(x => x.OwnerId);
        });

        b.Entity<BarberService>(e =>
        {
            e.HasKey(x => new { x.BarberId, x.ServiceId });
            e.HasOne(x => x.Barber).WithMany(x => x.Services).HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Service).WithMany().HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Barber>(e =>
        {
            e.Property(x => x.BioAr).HasMaxLength(400);
            e.Property(x => x.BioEn).HasMaxLength(400);
            e.HasOne(x => x.Salon).WithMany(x => x.Barbers).HasForeignKey(x => x.SalonId).OnDelete(DeleteBehavior.SetNull);
            e.Navigation(x => x.Salon).AutoInclude();   // every loaded barber carries his salon (name + city) for the DTOs
            e.Property(x => x.NameAr).HasMaxLength(80).IsRequired();
            e.Property(x => x.NameEn).HasMaxLength(80).IsRequired();
            e.Property(x => x.SpecialtyAr).HasMaxLength(120);
            e.Property(x => x.SpecialtyEn).HasMaxLength(120);
            e.Property(x => x.AvatarColor).HasMaxLength(9);
            e.Property(x => x.PhotoUrl).HasMaxLength(200);
            e.HasOne(x => x.User).WithOne(u => u.Barber)
                .HasForeignKey<Barber>(x => x.UserId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Service>(e =>
        {
            e.Property(x => x.NameAr).HasMaxLength(80).IsRequired();
            e.Property(x => x.NameEn).HasMaxLength(80).IsRequired();
            e.Property(x => x.DescriptionAr).HasMaxLength(300);
            e.Property(x => x.DescriptionEn).HasMaxLength(300);
            e.Property(x => x.Icon).HasMaxLength(20);
            e.Property(x => x.Price).HasPrecision(8, 2);
            e.ToTable(t => t.HasCheckConstraint("CK_Service_Duration", "[DurationMinutes] BETWEEN 5 AND 240"));
        });

        b.Entity<WorkingHour>(e =>
        {
            e.HasIndex(x => new { x.BarberId, x.DayOfWeek }).IsUnique();
            e.HasOne(x => x.Barber).WithMany(x => x.WorkingHours).HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("CK_WorkingHour_Range", "[CloseTime] > [OpenTime]"));
        });

        b.Entity<TimeOff>(e =>
        {
            e.HasIndex(x => new { x.BarberId, x.Date }).IsUnique();
            e.Property(x => x.Reason).HasMaxLength(200);
            e.HasOne(x => x.Barber).WithMany(x => x.TimeOffs).HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<Appointment>(e =>
        {
            e.Property(x => x.Price).HasPrecision(8, 2);
            e.Property(x => x.Notes).HasMaxLength(300);
            e.Property(x => x.ResponseNote).HasMaxLength(300);
            e.Property(x => x.RowVersion).IsRowVersion();
            e.HasOne(x => x.Customer).WithMany(u => u.Appointments).HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Barber).WithMany(x => x.Appointments).HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Service).WithMany().HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Restrict);
            // Last line of defence against double booking: one active appointment per barber per start time.
            e.HasIndex(x => new { x.BarberId, x.StartsAt }).IsUnique().HasFilter("[Status] <> 2 AND [Status] <> 5");
            e.HasIndex(x => new { x.CustomerId, x.StartsAt });
            e.ToTable(t => t.HasCheckConstraint("CK_Appointment_Range", "[EndsAt] > [StartsAt]"));
        });

        b.Entity<Review>(e =>
        {
            e.HasIndex(x => x.AppointmentId).IsUnique();
            e.Property(x => x.Comment).HasMaxLength(500);
            e.HasOne(x => x.Appointment).WithOne(a => a.Review).HasForeignKey<Review>(x => x.AppointmentId).OnDelete(DeleteBehavior.Cascade);
            e.ToTable(t => t.HasCheckConstraint("CK_Review_Rating", "[Rating] BETWEEN 1 AND 5"));
        });

        b.Entity<FavoriteBarber>(e =>
        {
            e.HasKey(x => new { x.UserId, x.BarberId });
            e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Barber).WithMany().HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Message>(e =>
        {
            e.Property(x => x.Body).HasMaxLength(1000).IsRequired();
            e.HasIndex(x => new { x.AppointmentId, x.CreatedAt });
            e.HasIndex(x => new { x.AppointmentId, x.IsRead });
            e.HasOne(x => x.Appointment).WithMany().HasForeignKey(x => x.AppointmentId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Sender).WithMany().HasForeignKey(x => x.SenderId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<BarberPhoto>(e =>
        {
            e.Property(x => x.Url).HasMaxLength(200).IsRequired();
            e.Property(x => x.Caption).HasMaxLength(120);
            e.HasOne(x => x.Barber).WithMany(x => x.Photos).HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Cascade);
        });

        b.Entity<WaitlistEntry>(e =>
        {
            e.HasIndex(x => new { x.BarberId, x.Date });
            e.HasIndex(x => new { x.CustomerId, x.BarberId, x.Date }).IsUnique();
            e.HasOne(x => x.Customer).WithMany().HasForeignKey(x => x.CustomerId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Barber).WithMany().HasForeignKey(x => x.BarberId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Service).WithMany().HasForeignKey(x => x.ServiceId).OnDelete(DeleteBehavior.Restrict);
        });

        b.Entity<Notification>(e =>
        {
            e.Property(x => x.TitleAr).HasMaxLength(120);
            e.Property(x => x.TitleEn).HasMaxLength(120);
            e.Property(x => x.BodyAr).HasMaxLength(400);
            e.Property(x => x.BodyEn).HasMaxLength(400);
            e.HasIndex(x => new { x.UserId, x.IsRead });
            e.HasOne<User>().WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });
    }
}
