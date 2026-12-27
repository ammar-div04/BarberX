using System.ComponentModel.DataAnnotations;
using System.Globalization;

namespace BarberX.Application.Contracts;

// ---------- Auth ----------
/// <summary>
/// AccountType: "customer" (default), "barber" (joins SalonId; hidden until the salon owner or admin approves him)
/// or "owner" (creates a new salon from SalonName + City).
/// </summary>
public sealed record RegisterRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [Required, EmailAddress, StringLength(160)] string Email,
    [Required, StringLength(100, MinimumLength = 6)] string Password,
    [StringLength(20)] string? Phone,
    [RegularExpression("^(customer|barber|owner)$")] string? AccountType = "customer",
    [StringLength(120)] string? Specialty = null,
    [Range(0, 60)] int? YearsExperience = null,
    int? SalonId = null,
    [StringLength(100)] string? SalonName = null,
    [StringLength(60)] string? City = null);

public sealed record GoogleLoginRequest([Required] string Credential);

public sealed record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);

public sealed record ProfileRequest(
    [Required, StringLength(100, MinimumLength = 2)] string FullName,
    [StringLength(20)] string? Phone,
    [RegularExpression("^(ar|en)$")] string Language);

public sealed record ChangePasswordRequest([Required] string CurrentPassword, [Required, StringLength(100, MinimumLength = 6)] string NewPassword);

/// <summary>Visits = completed visits (loyalty: every 10th visit is free; 3+ visits = regular customer).</summary>
public sealed record UserDto(int Id, string FullName, string Email, string? Phone, string Role, string Language, int? BarberId, int UnreadNotifications, int Visits, int? SalonId = null, bool RewardAvailable = false);

public sealed record AuthResponse(string Token, UserDto User);

// ---------- Catalog ----------
public sealed record ServiceDto(int Id, string NameAr, string NameEn, string? DescriptionAr, string? DescriptionEn,
    int DurationMinutes, decimal Price, string Icon, bool IsActive);

public sealed record ServiceUpsertRequest(
    [Required, StringLength(80)] string NameAr,
    [Required, StringLength(80)] string NameEn,
    [StringLength(300)] string? DescriptionAr,
    [StringLength(300)] string? DescriptionEn,
    [Range(5, 240)] int DurationMinutes,
    [Range(0, 999)] decimal Price,
    [StringLength(20)] string? Icon,
    bool IsActive = true);

public sealed record NextSlotDto(DateOnly Date, string Time);

public sealed record BarberDto(int Id, string NameAr, string NameEn, string SpecialtyAr, string SpecialtyEn, int YearsExperience,
    string AvatarColor, int HairStyle, string? PhotoUrl, double Rating, int ReviewsCount, bool IsFavorite, bool IsActive, NextSlotDto? Next,
    List<WorkDayDto> Week, int? SalonId, string? SalonNameAr, string? SalonNameEn, string? CityAr, string? CityEn,
    string? BioAr, string? BioEn, List<int> ServiceIds, decimal? MinPrice);

public sealed record SalonDto(int Id, string NameAr, string NameEn, string CityAr, string CityEn, string? AddressAr, string? AddressEn,
    string? Phone, int BarbersCount, int? FoundedYear = null, bool IsActive = true);

public sealed record SalonRequest(
    [Required, StringLength(100)] string NameAr, [Required, StringLength(100)] string NameEn,
    [Required, StringLength(60)] string CityAr, [Required, StringLength(60)] string CityEn,
    [StringLength(200)] string? AddressAr, [StringLength(200)] string? AddressEn, [StringLength(20)] string? Phone,
    [Range(1900, 2100)] int? FoundedYear = null);

/// <summary>The barber edits his public profile and the services he offers.</summary>
public sealed record BarberProfileRequest(
    [StringLength(120)] string? SpecialtyAr, [StringLength(120)] string? SpecialtyEn,
    [StringLength(400)] string? BioAr, [StringLength(400)] string? BioEn,
    [Required, MinLength(1)] List<int> ServiceIds);

/// <summary>Day = 0 Sunday .. 6 Saturday.</summary>
public sealed record WorkDayDto(int Day, string Open, string Close);

public sealed record SlotDto(string Time, string State);
public sealed record DayDto(DateOnly Date, bool IsOff, int FreeCount);
public sealed record DayScheduleDto(DateOnly Date, bool IsOff, string? Open, string? Close, List<SlotDto> Slots);
public sealed record EarliestDto(int BarberId, DateOnly Date, string Time);

// ---------- Appointments ----------
public sealed record BookRequest(
    [Range(1, int.MaxValue)] int BarberId,
    [Range(1, int.MaxValue)] int ServiceId,
    DateOnly Date,
    [Required, RegularExpression("^([01][0-9]|2[0-3]):[0-5][0-9]$")] string Time,
    [StringLength(300)] string? Notes);

public sealed record ReviewRequest([Range(1, 5)] int Rating, [StringLength(500)] string? Comment);

public sealed record StatusRequest([Required] string Status);
public sealed record BarberCancelRequest([StringLength(200)] string? Reason = null);

/// <summary>Action: accept | decline | suggest (Time = "HH:mm" on the same day).</summary>
public sealed record RespondRequest([Required, RegularExpression("^(accept|decline|suggest)$")] string Action,
    [RegularExpression("^([01][0-9]|2[0-3]):[0-5][0-9]$")] string? Time, [StringLength(300)] string? Note);

public sealed record SuggestionAnswer(bool Accept);

public sealed record MessageRequest([Required, StringLength(1000, MinimumLength = 1)] string Body);
public sealed record MessageDto(int Id, bool Mine, string SenderName, string Body, DateTime CreatedAt);

/// <summary>One working day. Off = true means no row (day off).</summary>
public sealed record HourDto(int Day, bool Off, string? Open, string? Close, string? BreakStart, string? BreakEnd);

public sealed record TimeOffRequest(DateOnly Date, [StringLength(200)] string? Reason);

public sealed record ActiveRequest(bool IsActive);

public sealed record AppointmentDto(int Id, int BarberId, string BarberNameAr, string BarberNameEn, int ServiceId,
    string ServiceNameAr, string ServiceNameEn, DateOnly Date, string Time, string EndTime, int DurationMinutes,
    decimal Price, string Status, bool CanCancel, bool CanReview, int? Rating, string? Notes,
    string? CustomerName, string? CustomerPhone, int? CustomerVisits = null, string? SuggestedTime = null, string? ResponseNote = null,
    string? SalonNameAr = null, string? SalonNameEn = null, string? CityAr = null, string? CityEn = null, DateTime? CreatedAt = null, bool IsReward = false);

// ---------- Barber profile page ----------
public sealed record ReviewDto(int Id, int Rating, string? Comment, string CustomerName, string ServiceNameAr, string ServiceNameEn, DateTime CreatedAt);
public sealed record PhotoDto(int Id, string Url, string? Caption);
/// <summary>Breakdown[0] = number of 5-star reviews ... Breakdown[4] = number of 1-star reviews.</summary>
public sealed record BarberDetailsDto(BarberDto Barber, List<ReviewDto> Reviews, int[] Breakdown, List<PhotoDto> Photos, int CompletedVisits);

// ---------- Waitlist ----------
public sealed record WaitlistRequest([Range(1, int.MaxValue)] int BarberId, [Range(1, int.MaxValue)] int ServiceId, DateOnly Date);
public sealed record WaitlistDto(int Id, int BarberId, string BarberNameAr, string BarberNameEn, int ServiceId, string ServiceNameAr, string ServiceNameEn, DateOnly Date, bool Notified);

/// <summary>One chat thread = one appointment.</summary>
public sealed record ConversationDto(int AppointmentId, string OtherName, string ServiceNameAr, string ServiceNameEn,
    string BarberNameAr, string BarberNameEn, DateOnly Date, string Time, string Status, string? LastMessage, DateTime? LastAt, int Unread);

public sealed record NotificationDto(int Id, string Type, string TitleAr, string TitleEn, string BodyAr, string BodyEn, bool IsRead, DateTime CreatedAt);

// ---------- Panels ----------
public sealed record BarberSummaryDto(int TodayCount, decimal TodayRevenue, int WeekCompleted, double Rating, int ReviewsCount,
    int PendingCount, bool Approved, List<AmountByDay> Earnings7);

public sealed record AmountByDay(DateOnly Date, decimal Amount);

public sealed record OwnerBarberDto(int Id, string NameAr, string NameEn, string? PhotoUrl, string AvatarColor, bool IsActive,
    int Completed30, int Upcoming, double Rating, string Email);

public sealed record OwnerDashboardDto(SalonDto Salon, int TodayCount, int PendingCount, decimal RevenueMonth, int Customers,
    List<AmountByDay> Revenue7, List<OwnerBarberDto> Barbers, List<AppointmentDto> Upcoming);
public sealed record ServiceCount(int ServiceId, string NameAr, string NameEn, int Count);
public sealed record BarberPerformance(int BarberId, string NameAr, string NameEn, string? PhotoUrl, string AvatarColor, int Completed, double Rating, bool IsActive);

public sealed record AdminStatsDto(int Customers, int AppointmentsToday, int Upcoming, decimal RevenueMonth, double NoShowRate,
    List<AmountByDay> Revenue7, List<ServiceCount> TopServices, List<BarberPerformance> Barbers);

public static class Map
{
    public static string Hm(int minutes) => $"{minutes / 60:00}:{minutes % 60:00}";
    public static string Hm(DateTime d) => d.ToString("HH:mm", CultureInfo.InvariantCulture);
    public static string Hm(TimeOnly t) => t.ToString("HH:mm", CultureInfo.InvariantCulture);

    public static ServiceDto ToDto(this Service s) =>
        new(s.Id, s.NameAr, s.NameEn, s.DescriptionAr, s.DescriptionEn, s.DurationMinutes, s.Price, s.Icon, s.IsActive);

    /// <summary>Needs Barber, Service and Review loaded (and Customer when includeCustomer is true).</summary>
    public static AppointmentDto ToDto(this Appointment a, DateTime shopNow, int cancelHours, bool includeCustomer = false, int? customerVisits = null) => new(
        a.Id, a.BarberId, a.Barber.NameAr, a.Barber.NameEn, a.ServiceId, a.Service.NameAr, a.Service.NameEn,
        DateOnly.FromDateTime(a.StartsAt), Hm(a.StartsAt), Hm(a.EndsAt), (int)(a.EndsAt - a.StartsAt).TotalMinutes,
        a.Price, a.Status.ToString(),
        CanCancel: (a.Status is AppointmentStatus.Confirmed or AppointmentStatus.Pending) && a.StartsAt - shopNow >= TimeSpan.FromHours(cancelHours),
        CanReview: a.Status == AppointmentStatus.Completed && a.Review is null,
        Rating: a.Review?.Rating,
        Notes: a.Notes,
        CustomerName: includeCustomer ? a.Customer?.FullName : null,
        CustomerPhone: includeCustomer ? a.Customer?.Phone : null,
        CustomerVisits: includeCustomer ? customerVisits : null,
        SuggestedTime: a.SuggestedStartsAt is { } sg ? Hm(sg) : null,
        ResponseNote: a.ResponseNote,
        SalonNameAr: a.Barber.Salon?.NameAr, SalonNameEn: a.Barber.Salon?.NameEn,
        CityAr: a.Barber.Salon?.CityAr, CityEn: a.Barber.Salon?.CityEn,
        CreatedAt: DateTime.SpecifyKind(a.CreatedAt, DateTimeKind.Utc),
        IsReward: a.IsReward);

    public static SalonDto ToDto(this Salon s, int barbers) =>
        new(s.Id, s.NameAr, s.NameEn, s.CityAr, s.CityEn, s.AddressAr, s.AddressEn, s.Phone, barbers, s.FoundedYear, s.IsActive);

    public static NotificationDto ToDto(this Notification n) =>
        new(n.Id, n.Type.ToString(), n.TitleAr, n.TitleEn, n.BodyAr, n.BodyEn, n.IsRead, DateTime.SpecifyKind(n.CreatedAt, DateTimeKind.Utc));
}
