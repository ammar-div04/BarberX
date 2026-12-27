using Microsoft.AspNetCore.SignalR;

namespace BarberX.Api.Hubs;

/// <summary>
/// Real-time channel. Clients join one group per barber they are looking at
/// (a customer choosing a time, or the barber watching his own schedule).
/// When a booking changes, everyone in that barber's group refreshes instantly.
/// </summary>
public sealed class SlotsHub : Hub
{
    public static string Group(int barberId) => $"barber-{barberId}";
    public static string UserGroup(int userId) => $"user-{userId}";

    /// <summary>Signed-in users (token sent as ?access_token=) join their own group for personal pushes: requests, answers, chat.</summary>
    public override async Task OnConnectedAsync()
    {
        if (int.TryParse(Context.User?.FindFirst("sub")?.Value, out var uid))
            await Groups.AddToGroupAsync(Context.ConnectionId, UserGroup(uid));
        await base.OnConnectedAsync();
    }

    public Task JoinBarber(int barberId) => Groups.AddToGroupAsync(Context.ConnectionId, Group(barberId));

    public Task LeaveBarber(int barberId) => Groups.RemoveFromGroupAsync(Context.ConnectionId, Group(barberId));
}

/// <summary>ISlotNotifier implemented with SignalR.</summary>
public sealed class SlotNotifier(IHubContext<SlotsHub> hub, ILogger<SlotNotifier> logger) : ISlotNotifier
{
    /// <summary>Tells every client watching this barber that the given day changed. Never throws.</summary>
    public async Task ChangedAsync(int barberId, DateOnly date, string reason)
    {
        try
        {
            await hub.Clients.Group(SlotsHub.Group(barberId))
                .SendAsync("slotsChanged", barberId, date.ToString("yyyy-MM-dd"), reason);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not push slot change for barber {BarberId}", barberId);
        }
    }

    /// <summary>Tells one user that something of theirs changed (kind: booking | message | approval). Never throws.</summary>
    public async Task UserAsync(int? userId, string kind, int? appointmentId = null)
    {
        if (userId is not int id) return;
        try { await hub.Clients.Group(SlotsHub.UserGroup(id)).SendAsync("changed", kind, appointmentId); }
        catch (Exception ex) { logger.LogWarning(ex, "Could not push to user {UserId}", id); }
    }
}
