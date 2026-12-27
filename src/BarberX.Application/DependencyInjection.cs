using Microsoft.Extensions.DependencyInjection;

namespace BarberX.Application;

public static class DependencyInjection
{
    /// <summary>Registers the business services (booking rules, availability, notifications, loyalty, waitlist).</summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton<IShopClock, ShopClock>();
        services.AddScoped<NotificationService>();
        services.AddScoped<AvailabilityService>();
        services.AddScoped<BookingService>();
        services.AddScoped<WaitlistNotifier>();
        return services;
    }
}
