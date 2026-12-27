using System.Text;
using System.Text.Json.Serialization;
using BarberX.Api.Hubs;
using BarberX.Application;
using BarberX.Infrastructure;
using BarberX.Infrastructure.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using Scalar.AspNetCore;
using Serilog;

var builder = WebApplication.CreateBuilder(args);
var config = builder.Configuration;

// ---------- logging (Serilog): console + a daily file in logs/ (kept 14 days) ----------
builder.Host.UseSerilog((ctx, services, log) => log
    .ReadFrom.Configuration(ctx.Configuration)
    .ReadFrom.Services(services)
    .Enrich.FromLogContext()
    .WriteTo.Console()
    .WriteTo.File(Path.Combine(ctx.HostingEnvironment.ContentRootPath, "logs", "barberx-.log"),
        rollingInterval: RollingInterval.Day, retainedFileCountLimit: 14));

// ---------- configuration ----------
builder.Services.Configure<ShopOptions>(config.GetSection("Shop"));
builder.Services.Configure<JwtOptions>(config.GetSection("Jwt"));
builder.Services.Configure<GoogleOptions>(config.GetSection("Google"));
builder.Services.Configure<MessagingOptions>(config.GetSection("Messaging"));
var jwt = config.GetSection("Jwt").Get<JwtOptions>() ?? new JwtOptions();
if (Encoding.UTF8.GetByteCount(jwt.Key) < 32)
    throw new InvalidOperationException(
        "Jwt:Key is missing or shorter than 32 characters. The secret key is NOT stored in appsettings.json: " +
        "locally it comes from appsettings.Development.json or user-secrets " +
        "(dotnet user-secrets set \"Jwt:Key\" \"...\" --project src/BarberX.Api), " +
        "and on the server from the environment variable Jwt__Key.");

// ---------- layers (Clean Architecture) ----------
builder.Services.AddApplication();                 // BarberX.Application: business rules
builder.Services.AddInfrastructure(config);        // BarberX.Infrastructure: SQL Server, JWT, WhatsApp/SMS, jobs
builder.Services.AddSingleton<ISlotNotifier, SlotNotifier>();   // real-time pushes (SignalR)

// ---------- security ----------
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(o =>
{
    o.MapInboundClaims = false;
    o.TokenValidationParameters = new TokenValidationParameters
    {
        ValidateIssuer = true, ValidIssuer = jwt.Issuer,
        ValidateAudience = true, ValidAudience = jwt.Audience,
        ValidateIssuerSigningKey = true, IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt.Key)),
        ValidateLifetime = true, ClockSkew = TimeSpan.FromMinutes(1),
        NameClaimType = "name", RoleClaimType = "role",
    };
    // SignalR (WebSockets) cannot send headers from the browser, so the hub accepts the JWT as ?access_token=
    o.Events = new JwtBearerEvents
    {
        OnMessageReceived = ctx =>
        {
            var token = ctx.Request.Query["access_token"];
            if (!string.IsNullOrEmpty(token) && ctx.HttpContext.Request.Path.StartsWithSegments("/hubs")) ctx.Token = token;
            return Task.CompletedTask;
        },
    };
});
builder.Services.AddAuthorization();
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    o.AddFixedWindowLimiter("auth", l => { l.PermitLimit = 10; l.Window = TimeSpan.FromMinutes(1); l.QueueLimit = 0; });
});
builder.Services.AddCors(o => o.AddPolicy("dev", p => p.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod()));

// ---------- web ----------
builder.Services.AddControllers().AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<AppExceptionHandler>();
builder.Services.AddOpenApi();
builder.Services.AddSignalR();

var app = builder.Build();

app.UseExceptionHandler();
app.UseSerilogRequestLogging();   // one log line per request: method, path, status code, time taken
if (app.Environment.IsDevelopment()) app.UseCors("dev");
app.UseDefaultFiles();   // serves wwwroot/index.html (the frontend)
app.UseStaticFiles();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapOpenApi();                 // /openapi/v1.json
app.MapScalarApiReference();      // /scalar/v1  -> interactive API docs
app.MapControllers();
app.MapHub<SlotsHub>("/hubs/slots");
app.MapGet("/api/health", () => Results.Ok(new { status = "ok", app = "BarberX" }));

// ---------- database: apply EF Core migrations (or create it, before the first migration exists) + seed ----------
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
    if (db.Database.GetMigrations().Any())
    {
        // A database made earlier by EnsureCreated (before the first migration existed) has the tables but no
        // migrations history, so Migrate() would fail with "table already exists". In Development it only holds
        // demo data, so it is rebuilt once through the migrations.
        if (app.Environment.IsDevelopment() && await db.Database.CanConnectAsync()
            && !(await db.Database.GetAppliedMigrationsAsync()).Any()
            && await db.Database.SqlQueryRaw<int>(
                   "SELECT COUNT(*) AS [Value] FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Users'").SingleAsync() > 0)
        {
            app.Logger.LogWarning("Old database without migrations history found: rebuilding it with migrations.");
            await db.Database.EnsureDeletedAsync();
        }
        await db.Database.MigrateAsync();
    }
    else await db.Database.EnsureCreatedAsync();
    await DbSeeder.SeedAsync(scope.ServiceProvider);
}

app.Run();

public partial class Program { }
