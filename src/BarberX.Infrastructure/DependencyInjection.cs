using BarberX.Infrastructure.Data;
using BarberX.Infrastructure.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace BarberX.Infrastructure;

public static class DependencyInjection
{
    /// <summary>Registers SQL Server (EF Core), password hashing, JWT issuing, WhatsApp/SMS and the reminder worker.</summary>
    public static IServiceCollection AddInfrastructure(this IServiceCollection services, IConfiguration config)
    {
        services.AddDbContext<AppDbContext>(o => o.UseSqlServer(config.GetConnectionString("Default"),
            sql => sql.MigrationsAssembly(typeof(AppDbContext).Assembly.FullName)));
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());

        services.AddScoped<IPasswordHasher<User>, PasswordHasher<User>>();   // PBKDF2-SHA512 + salt
        services.AddScoped<ITokenService, TokenService>();
        services.AddHttpClient<IOutboundMessenger, TwilioMessenger>();      // logs only until Twilio keys are set
        services.AddHostedService<ReminderWorker>();
        return services;
    }
}
