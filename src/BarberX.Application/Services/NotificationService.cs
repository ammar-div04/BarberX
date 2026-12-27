namespace BarberX.Application.Services;

/// <summary>Adds in-app notifications to the unit of work (the caller saves).</summary>
public sealed class NotificationService(IAppDbContext db)
{
    public void Add(int userId, NotificationType type, string titleAr, string titleEn, string bodyAr, string bodyEn) =>
        db.Notifications.Add(new Notification
        {
            UserId = userId, Type = type, TitleAr = titleAr, TitleEn = titleEn, BodyAr = bodyAr, BodyEn = bodyEn,
        });

    /// <summary>The owner of this salon (if it has one) hears about what happens in his salon. Returns the owner's id.</summary>
    public async Task<int?> AddToOwnerAsync(int? salonId, NotificationType type, string titleAr, string titleEn, string bodyAr, string bodyEn, CancellationToken ct = default)
    {
        if (salonId is null) return null;
        var ownerId = await db.Salons.Where(s => s.Id == salonId).Select(s => s.OwnerId).FirstOrDefaultAsync(ct);
        if (ownerId is int id) Add(id, type, titleAr, titleEn, bodyAr, bodyEn);
        return ownerId;
    }

    /// <summary>Every platform admin hears about platform-level events (new salons, serious complaints).</summary>
    public async Task<List<int>> AddToAdminsAsync(NotificationType type, string titleAr, string titleEn, string bodyAr, string bodyEn, CancellationToken ct = default)
    {
        var admins = await db.Users.Where(u => u.Role == UserRole.Admin).Select(u => u.Id).ToListAsync(ct);
        foreach (var id in admins) Add(id, type, titleAr, titleEn, bodyAr, bodyEn);
        return admins;
    }
}
