using Microsoft.Extensions.Options;

namespace BarberX.Application.Common;

/// <summary>The shop lives in Amman, whatever time zone the server runs in.</summary>
public interface IShopClock
{
    DateTime Now { get; }
    DateOnly Today { get; }
}

public sealed class ShopClock : IShopClock
{
    private readonly TimeZoneInfo _tz;

    public ShopClock(IOptions<ShopOptions> options)
    {
        _tz = Find(options.Value.TimeZone) ?? Find("Jordan Standard Time") ?? TimeZoneInfo.Local;
    }

    private static TimeZoneInfo? Find(string id)
    {
        try { return TimeZoneInfo.FindSystemTimeZoneById(id); } catch { return null; }
    }

    public DateTime Now => DateTime.SpecifyKind(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, _tz), DateTimeKind.Unspecified);
    public DateOnly Today => DateOnly.FromDateTime(Now);
}

