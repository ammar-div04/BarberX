using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Google.Apis.Auth;

namespace BarberX.Api.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IAppDbContext db, IPasswordHasher<User> hasher, ITokenService tokens, NotificationService notes,
    IOptions<GoogleOptions> google) : ApiBase
{
    /// <summary>What the login page needs to know (e.g. whether Google sign-in is configured).</summary>
    [HttpGet("config")]
    public object Config() => new { googleClientId = string.IsNullOrWhiteSpace(google.Value.ClientId) ? null : google.Value.ClientId };

    /// <summary>
    /// Google sign-in: the browser gets an ID token from Google, we verify its signature, audience and expiry
    /// with Google's public keys, then sign the user in (creating the account on first visit).
    /// </summary>
    [HttpPost("google"), EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> GoogleSignIn(GoogleLoginRequest r, CancellationToken ct)
    {
        var clientId = google.Value.ClientId;
        if (string.IsNullOrWhiteSpace(clientId)) throw AppException.BadRequest("google_disabled", "Google sign-in is not configured");

        GoogleJsonWebSignature.Payload payload;
        try
        {
            payload = await GoogleJsonWebSignature.ValidateAsync(r.Credential,
                new GoogleJsonWebSignature.ValidationSettings { Audience = new[] { clientId } });
        }
        catch (InvalidJwtException)
        {
            throw AppException.Unauthorized("google_invalid", "Google token is not valid");
        }
        if (!payload.EmailVerified) throw AppException.Unauthorized("google_invalid", "Google email is not verified");

        var email = payload.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);
        if (user is null)
        {
            user = new User { FullName = string.IsNullOrWhiteSpace(payload.Name) ? email.Split('@')[0] : payload.Name, Email = email, Role = UserRole.Customer };
            user.PasswordHash = hasher.HashPassword(user, Convert.ToBase64String(System.Security.Cryptography.RandomNumberGenerator.GetBytes(32)));
            db.Users.Add(user);
            await db.SaveChangesAsync(ct);
            notes.Add(user.Id, NotificationType.Welcome, "أهلاً بك في BARBERX", "Welcome to BARBERX",
                "احجز موعدك الأول خلال ثوانٍ.", "Book your first appointment in seconds.");
            await db.SaveChangesAsync(ct);
        }
        return new AuthResponse(tokens.Create(user), await ToDto(user, ct));
    }

    [HttpPost("register"), EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest r, CancellationToken ct)
    {
        var email = r.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(u => u.Email == email, ct))
            throw AppException.Conflict("email_taken", "This email is already registered");

        var asBarber = r.AccountType == "barber";
        var asOwner = r.AccountType == "owner";
        Salon? salon = null;
        if (asBarber)
        {
            salon = await db.Salons.FirstOrDefaultAsync(x => x.Id == r.SalonId && x.IsActive, ct)
                    ?? throw AppException.BadRequest("salon_required", "Choose the salon you work in");
        }
        if (asOwner && (string.IsNullOrWhiteSpace(r.SalonName) || string.IsNullOrWhiteSpace(r.City)))
            throw AppException.BadRequest("salon_details_required", "Salon name and city are required");

        var user = new User
        {
            FullName = r.FullName.Trim(), Email = email, Phone = r.Phone?.Trim(),
            Role = asBarber ? UserRole.Barber : asOwner ? UserRole.SalonOwner : UserRole.Customer,
        };
        user.PasswordHash = hasher.HashPassword(user, r.Password);
        db.Users.Add(user);
        await db.SaveChangesAsync(ct);

        if (asOwner)
        {
            // a new salon stays hidden until a BARBERX admin approves it
            db.Salons.Add(new Salon
            {
                NameAr = r.SalonName!.Trim(), NameEn = r.SalonName!.Trim(), CityAr = r.City!.Trim(), CityEn = r.City!.Trim(),
                Phone = user.Phone, OwnerId = user.Id, FoundedYear = DateTime.UtcNow.Year, IsActive = false,
            });
            await notes.AddToAdminsAsync(NotificationType.NewSalon, "صالون جديد بانتظار موافقتك", "New salon waiting for approval",
                $"{user.FullName} سجّل صالون «{r.SalonName!.Trim()}» في {r.City!.Trim()}. راجعه وفعّله من لوحة الإدارة.",
                $"{user.FullName} registered \"{r.SalonName!.Trim()}\" in {r.City!.Trim()}. Review and approve it from the admin dashboard.", ct);
            notes.Add(user.Id, NotificationType.SalonStatus, "صالونك بانتظار موافقة الإدارة", "Your salon is waiting for approval",
                "راح نراجع صالونك ونفعّله قريباً، وبيوصلك إشعار أول ما يصير ظاهر للزبائن.", "We'll review your salon soon. You'll be notified as soon as it is visible to customers.");
        }

        if (asBarber)
        {
            // New barbers start hidden (IsActive = false) until the salon owner (or the admin) approves them.
            string[] colors = ["#d4a55a", "#b8572f", "#5b7a8c", "#7a8f5a", "#8c5b7a", "#5a7a8f"];
            var barber = new Barber
            {
                UserId = user.Id, SalonId = salon!.Id, NameAr = user.FullName, NameEn = user.FullName,
                SpecialtyAr = r.Specialty?.Trim() ?? "", SpecialtyEn = r.Specialty?.Trim() ?? "",
                YearsExperience = r.YearsExperience ?? 0, AvatarColor = colors[user.Id % colors.Length], IsActive = false,
            };
            foreach (var day in Enum.GetValues<DayOfWeek>())
                barber.WorkingHours.Add(new WorkingHour
                {
                    DayOfWeek = day, OpenTime = new TimeOnly(day == DayOfWeek.Friday ? 14 : 10, 0), CloseTime = new TimeOnly(22, 0),
                    BreakStart = new TimeOnly(15, 0), BreakEnd = new TimeOnly(16, 0),
                });
            foreach (var serviceId in await db.Services.Where(x => x.IsActive).Select(x => x.Id).ToListAsync(ct))
                barber.Services.Add(new BarberService { ServiceId = serviceId });
            db.Barbers.Add(barber);

            // the salon owner approves his own barbers; the admin steps in only for a salon that has no owner
            if (salon.OwnerId is int ownerId)
                notes.Add(ownerId, NotificationType.Approval, "حلاق جديد بانتظار موافقتك", "A new barber is waiting for you",
                    $"{user.FullName} انضم إلى {salon.NameAr} كحلاق. فعّله من لوحة الصالون ليبدأ يستقبل الحجوزات.",
                    $"{user.FullName} joined {salon.NameEn} as a barber. Approve them from your salon dashboard.");
            else
                await notes.AddToAdminsAsync(NotificationType.Approval, "حلاق بصالون بدون مالك", "Barber at a salon with no owner",
                    $"{user.FullName} انضم إلى {salon.NameAr}، والصالون ما إله مالك. فعّله من لوحة الإدارة.",
                    $"{user.FullName} joined {salon.NameEn}, which has no owner. Approve them from the admin dashboard.", ct);
        }

        notes.Add(user.Id, NotificationType.Welcome, "أهلاً بك في BARBERX", "Welcome to BARBERX",
            "احجز موعدك الأول خلال ثوانٍ.", "Book your first appointment in seconds.");
        await db.SaveChangesAsync(ct);
        return new AuthResponse(tokens.Create(user), await ToDto(user, ct));
    }

    [HttpPost("login"), EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest r, CancellationToken ct)
    {
        var email = r.Email.Trim().ToLowerInvariant();
        var user = await db.Users.FirstOrDefaultAsync(u => u.Email == email, ct);
        var result = user is null ? PasswordVerificationResult.Failed : hasher.VerifyHashedPassword(user, user.PasswordHash, r.Password);
        if (user is null || result == PasswordVerificationResult.Failed)
            throw AppException.Unauthorized("invalid_credentials", "Email or password is incorrect");

        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = hasher.HashPassword(user, r.Password);
            await db.SaveChangesAsync(ct);
        }
        return new AuthResponse(tokens.Create(user), await ToDto(user, ct));
    }

    [Authorize, HttpGet("me")]
    public async Task<ActionResult<UserDto>> Me(CancellationToken ct)
    {
        var user = await db.Users.FindAsync([UserId], ct) ?? throw AppException.Unauthorized("unauthorized", "User no longer exists");
        return await ToDto(user, ct);
    }

    [Authorize, HttpPut("profile")]
    public async Task<ActionResult<UserDto>> UpdateProfile(ProfileRequest r, CancellationToken ct)
    {
        var user = await db.Users.FindAsync([UserId], ct) ?? throw AppException.Unauthorized("unauthorized", "User no longer exists");
        user.FullName = r.FullName.Trim();
        user.Phone = string.IsNullOrWhiteSpace(r.Phone) ? null : r.Phone.Trim();
        user.PreferredLanguage = r.Language;
        await db.SaveChangesAsync(ct);
        return await ToDto(user, ct);
    }

    [Authorize, HttpPost("change-password"), EnableRateLimiting("auth")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest r, CancellationToken ct)
    {
        var user = await db.Users.FindAsync([UserId], ct) ?? throw AppException.Unauthorized("unauthorized", "User no longer exists");
        if (hasher.VerifyHashedPassword(user, user.PasswordHash, r.CurrentPassword) == PasswordVerificationResult.Failed)
            throw AppException.BadRequest("wrong_password", "Current password is incorrect");
        user.PasswordHash = hasher.HashPassword(user, r.NewPassword);
        await db.SaveChangesAsync(ct);
        return NoContent();
    }

    private async Task<UserDto> ToDto(User u, CancellationToken ct)
    {
        var barber = await db.Barbers.AsNoTracking().Where(b => b.UserId == u.Id).Select(b => new { b.Id, b.SalonId }).FirstOrDefaultAsync(ct);
        var salonId = barber?.SalonId
                      ?? await db.Salons.Where(s => s.OwnerId == u.Id).Select(s => (int?)s.Id).FirstOrDefaultAsync(ct);
        var unread = await db.Notifications.CountAsync(n => n.UserId == u.Id && !n.IsRead, ct);
        var visits = await db.Appointments.CountAsync(a => a.CustomerId == u.Id && a.Status == AppointmentStatus.Completed, ct);
        var reward = u.Role == UserRole.Customer && await Loyalty.IsDueAsync(db, u.Id, ct);
        return new UserDto(u.Id, u.FullName, u.Email, u.Phone, u.Role.ToString(), u.PreferredLanguage, barber?.Id, unread, visits, salonId, reward);
    }
}
