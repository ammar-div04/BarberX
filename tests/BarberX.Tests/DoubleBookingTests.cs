using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BarberX.Application.Abstractions;
using BarberX.Domain;
using BarberX.Infrastructure.Data;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace BarberX.Tests;

/// <summary>
/// Integration test against a real SQL Server: many customers try to book the SAME barber at the SAME time,
/// all at once. Exactly one booking may succeed; the Serializable transaction and the unique filtered index
/// must stop all the others.
///
/// Database: a throw-away database is created for the test and deleted afterwards.
///   - On Windows it uses SQL Server LocalDB (installed with Visual Studio).
///   - Elsewhere (GitHub Actions) set BARBERX_TEST_SQL, e.g. "Server=localhost,1433;User Id=sa;Password=...;TrustServerCertificate=True".
/// </summary>
public class DoubleBookingTests : IAsyncLifetime
{
    private const int Customers = 8;
    private readonly WebApplicationFactory<Program> _factory;
    private readonly string _dbName = "BarberX_Test_" + Guid.NewGuid().ToString("N")[..8];

    public DoubleBookingTests()
    {
        var server = Environment.GetEnvironmentVariable("BARBERX_TEST_SQL")
                     ?? @"Server=(localdb)\MSSQLLocalDB;Trusted_Connection=True;TrustServerCertificate=True";
        var connection = $"{server.TrimEnd(';')};Database={_dbName};MultipleActiveResultSets=true";

        // environment variables are read by WebApplication.CreateBuilder, so the app is sure to use the test database
        Environment.SetEnvironmentVariable("ConnectionStrings__Default", connection);
        Environment.SetEnvironmentVariable("Jwt__Key", "test-only-signing-key-at-least-32-characters-long");

        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
        {
            b.UseEnvironment("Development");
            b.UseSetting("ConnectionStrings:Default", connection);
            b.UseSetting("Jwt:Key", "test-only-signing-key-at-least-32-characters-long");
        });
    }

    public Task InitializeAsync() => Task.CompletedTask;

    public async Task DisposeAsync()
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            if (db.Database.GetDbConnection().Database == _dbName)   // safety: only ever drop the throw-away test database
                await db.Database.EnsureDeletedAsync();
        }
        await _factory.DisposeAsync();
        Environment.SetEnvironmentVariable("ConnectionStrings__Default", null);
        Environment.SetEnvironmentVariable("Jwt__Key", null);
    }

    [Fact]
    public async Task Same_slot_booked_at_the_same_moment_only_one_wins()
    {
        const int barberId = 1, serviceId = 1;   // Ahmad Khaled - Classic Haircut (from the seed data)
        var client = _factory.CreateClient();    // starting the app creates + seeds the test database

        // 1) find a free time a few weeks ahead (away from the seeded bookings)
        DateOnly date = default; string? time = null;
        for (var d = 15; d <= 28 && time is null; d++)
        {
            date = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(d));
            var day = await client.GetFromJsonAsync<DaySchedule>(
                $"/api/barbers/{barberId}/slots?serviceId={serviceId}&date={date:yyyy-MM-dd}");
            time = day?.Slots.FirstOrDefault(s => s.State == "free")?.Time;
        }
        Assert.NotNull(time);

        // 2) create fresh customers and sign each one in (tokens made directly, so the login rate limit is not hit)
        var tokens = new List<string>();
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var tokenService = scope.ServiceProvider.GetRequiredService<ITokenService>();
            var users = Enumerable.Range(1, Customers).Select(i => new User
            {
                FullName = $"Race Tester {i}", Email = $"race{i}@test.local", PasswordHash = "-", Role = UserRole.Customer,
            }).ToList();
            db.Users.AddRange(users);
            await db.SaveChangesAsync();
            tokens.AddRange(users.Select(tokenService.Create));
        }

        // 3) everybody presses "Book" at the same moment
        var start = new TaskCompletionSource();
        var attempts = tokens.Select(async token =>
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, "/api/appointments")
            {
                Content = JsonContent.Create(new { barberId, serviceId, date = date.ToString("yyyy-MM-dd"), time, notes = (string?)null }),
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
            await start.Task;
            using var response = await client.SendAsync(request);
            return response.StatusCode;
        }).ToList();
        start.SetResult();
        var results = await Task.WhenAll(attempts);

        // 4) exactly one booking went through, the rest were refused
        Assert.Equal(1, results.Count(s => s == HttpStatusCode.Created));
        Assert.All(results.Where(s => s != HttpStatusCode.Created), s => Assert.False((int)s is >= 200 and < 300));

        // 5) and the database agrees: one active appointment in that slot
        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            var startsAt = date.ToDateTime(TimeOnly.Parse(time!));
            var active = await db.Appointments.CountAsync(a => a.BarberId == barberId && a.StartsAt == startsAt
                && a.Status != AppointmentStatus.Cancelled && a.Status != AppointmentStatus.Declined);
            Assert.Equal(1, active);
        }
    }

    internal sealed record DaySchedule(List<Slot> Slots);
    internal sealed record Slot(string Time, string State);
}
