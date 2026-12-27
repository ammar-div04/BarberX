namespace BarberX.Domain;

public enum UserRole { Customer = 0, Barber = 1, Admin = 2, SalonOwner = 3 }

/// <summary>Pending = waiting for the barber to accept (it still holds the slot). Declined = the barber refused the request.
/// Cancelled and Declined free the slot; all other statuses hold it.</summary>
public enum AppointmentStatus { Confirmed = 0, Completed = 1, Cancelled = 2, NoShow = 3, Pending = 4, Declined = 5 }

public enum NotificationType { Welcome = 0, Booked = 1, Cancelled = 2, Reminder = 3, Completed = 4, Request = 5, Accepted = 6, Declined = 7, Suggested = 8, Message = 9, Approval = 10, Waitlist = 11, Reward = 12, NewSalon = 13, Review = 14, NoShow = 15, SalonStatus = 16 }

/// <summary>Anyone who can sign in: customers, barbers and the shop admin.</summary>
public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public string? Phone { get; set; }
    public UserRole Role { get; set; } = UserRole.Customer;
    public string PreferredLanguage { get; set; } = "ar";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public Barber? Barber { get; set; }
    public List<Appointment> Appointments { get; set; } = [];
}

/// <summary>A barbershop. Owned by a SalonOwner account; barbers work in exactly one salon.</summary>
public class Salon
{
    public int Id { get; set; }
    public string NameAr { get; set; } = "";
    public string NameEn { get; set; } = "";
    public string CityAr { get; set; } = "";
    public string CityEn { get; set; } = "";
    public string? AddressAr { get; set; }
    public string? AddressEn { get; set; }
    public string? Phone { get; set; }
    /// <summary>The year the salon opened (shown in the "About" section).</summary>
    public int? FoundedYear { get; set; }
    public int? OwnerId { get; set; }
    public User? Owner { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Barber> Barbers { get; set; } = [];
}

/// <summary>Which services a barber offers (many-to-many Barber ↔ Service).</summary>
public class BarberService
{
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public int ServiceId { get; set; }
    public Service Service { get; set; } = null!;
}

/// <summary>A barber's public profile. Linked to a User account so the barber can sign in to his panel.</summary>
public class Barber
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public User? User { get; set; }
    public int? SalonId { get; set; }
    public Salon? Salon { get; set; }
    public string NameAr { get; set; } = "";
    public string NameEn { get; set; } = "";
    public string SpecialtyAr { get; set; } = "";
    public string SpecialtyEn { get; set; } = "";
    public string? BioAr { get; set; }
    public string? BioEn { get; set; }
    public int YearsExperience { get; set; }
    public string AvatarColor { get; set; } = "#d4a55a";
    public int HairStyle { get; set; }
    /// <summary>Relative URL of the barber's real photo (uploaded by the admin), e.g. uploads/barbers/3-6389.jpg</summary>
    public string? PhotoUrl { get; set; }
    public bool IsActive { get; set; } = true;

    public List<WorkingHour> WorkingHours { get; set; } = [];
    public List<TimeOff> TimeOffs { get; set; } = [];
    public List<BarberService> Services { get; set; } = [];
    public List<BarberPhoto> Photos { get; set; } = [];
    public List<Appointment> Appointments { get; set; } = [];
}

/// <summary>Something the shop sells: a haircut, a beard trim... Duration drives the slot engine.</summary>
public class Service
{
    public int Id { get; set; }
    public string NameAr { get; set; } = "";
    public string NameEn { get; set; } = "";
    public string? DescriptionAr { get; set; }
    public string? DescriptionEn { get; set; }
    public int DurationMinutes { get; set; }
    public decimal Price { get; set; }
    public string Icon { get; set; } = "scissors";
    public bool IsActive { get; set; } = true;
    public int SortOrder { get; set; }
}

/// <summary>One row per barber per working day. A missing day means the barber is off that day.</summary>
public class WorkingHour
{
    public int Id { get; set; }
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public DayOfWeek DayOfWeek { get; set; }
    public TimeOnly OpenTime { get; set; }
    public TimeOnly CloseTime { get; set; }
    public TimeOnly? BreakStart { get; set; }
    public TimeOnly? BreakEnd { get; set; }
}

/// <summary>A specific date the barber is not working (vacation, sick day).</summary>
public class TimeOff
{
    public int Id { get; set; }
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public DateOnly Date { get; set; }
    public string? Reason { get; set; }
}

/// <summary>A booking. StartsAt/EndsAt are stored in the shop's local time (Asia/Amman).</summary>
public class Appointment
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public User Customer { get; set; } = null!;
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public int ServiceId { get; set; }
    public Service Service { get; set; } = null!;
    public DateTime StartsAt { get; set; }
    public DateTime EndsAt { get; set; }
    public decimal Price { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Confirmed;
    public string? Notes { get; set; }
    public bool ReminderSent { get; set; }
    /// <summary>Another start time proposed by the barber while the request is Pending.</summary>
    public DateTime? SuggestedStartsAt { get; set; }
    public string? ResponseNote { get; set; }
    /// <summary>Loyalty: every 10th visit is on the house — this booking was created free (Price = 0).</summary>
    public bool IsReward { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CancelledAt { get; set; }
    public byte[]? RowVersion { get; set; }

    public Review? Review { get; set; }
}

public class Review
{
    public int Id { get; set; }
    public int AppointmentId { get; set; }
    public Appointment Appointment { get; set; } = null!;
    public int Rating { get; set; }
    public string? Comment { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class FavoriteBarber
{
    public int UserId { get; set; }
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>A chat message between the customer and the barber of one appointment.</summary>
public class Message
{
    public int Id { get; set; }
    public int AppointmentId { get; set; }
    public Appointment Appointment { get; set; } = null!;
    public int SenderId { get; set; }
    public User Sender { get; set; } = null!;
    public string Body { get; set; } = "";
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public bool IsRead { get; set; }
}

/// <summary>A picture in a barber's portfolio (his work), uploaded from the barber panel.</summary>
public class BarberPhoto
{
    public int Id { get; set; }
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public string Url { get; set; } = "";
    public string? Caption { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>A customer waiting for a time to open with a barber on a given day. Notified once when a booking there is cancelled / declined.</summary>
public class WaitlistEntry
{
    public int Id { get; set; }
    public int CustomerId { get; set; }
    public User Customer { get; set; } = null!;
    public int BarberId { get; set; }
    public Barber Barber { get; set; } = null!;
    public int ServiceId { get; set; }
    public Service Service { get; set; } = null!;
    public DateOnly Date { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? NotifiedAt { get; set; }
}

public class Notification
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public NotificationType Type { get; set; }
    public string TitleAr { get; set; } = "";
    public string TitleEn { get; set; } = "";
    public string BodyAr { get; set; } = "";
    public string BodyEn { get; set; } = "";
    public bool IsRead { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}
