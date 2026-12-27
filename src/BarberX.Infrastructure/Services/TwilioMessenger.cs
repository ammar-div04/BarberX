using System.Net.Http.Headers;
using System.Text;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace BarberX.Infrastructure.Services;

/// <summary>Sends WhatsApp or SMS through the Twilio REST API. Until Messaging:Provider = "Twilio" it only logs the message.</summary>
public sealed class TwilioMessenger(HttpClient http, IOptions<MessagingOptions> options, ILogger<TwilioMessenger> logger) : IOutboundMessenger
{
    private readonly MessagingOptions _o = options.Value;

    public static string? Normalize(string? phone, string countryCode)
    {
        if (string.IsNullOrWhiteSpace(phone)) return null;
        var digits = new string(phone.Where(c => char.IsDigit(c) || c == '+').ToArray());
        if (digits.StartsWith('+')) return digits;
        if (digits.StartsWith("00")) return "+" + digits[2..];
        if (digits.StartsWith('0')) return countryCode + digits[1..];
        return countryCode + digits;
    }

    public async Task SendAsync(string? phone, string text, CancellationToken ct = default)
    {
        var to = Normalize(phone, _o.CountryCode);
        if (to is null) return;
        if (!string.Equals(_o.Provider, "Twilio", StringComparison.OrdinalIgnoreCase) || string.IsNullOrWhiteSpace(_o.AccountSid))
        {
            logger.LogInformation("[{Channel} not configured] to {To}: {Text}", _o.Channel, to, text);
            return;
        }
        try
        {
            var wa = string.Equals(_o.Channel, "whatsapp", StringComparison.OrdinalIgnoreCase);
            using var req = new HttpRequestMessage(HttpMethod.Post, $"https://api.twilio.com/2010-04-01/Accounts/{_o.AccountSid}/Messages.json")
            {
                Content = new FormUrlEncodedContent(new Dictionary<string, string>
                {
                    ["To"] = wa ? "whatsapp:" + to : to,
                    ["From"] = wa ? "whatsapp:" + _o.From : _o.From,
                    ["Body"] = text,
                }),
            };
            req.Headers.Authorization = new AuthenticationHeaderValue("Basic",
                Convert.ToBase64String(Encoding.ASCII.GetBytes($"{_o.AccountSid}:{_o.AuthToken}")));
            using var res = await http.SendAsync(req, ct);
            if (!res.IsSuccessStatusCode)
                logger.LogWarning("Twilio returned {Status}: {Body}", (int)res.StatusCode, await res.Content.ReadAsStringAsync(ct));
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Sending {Channel} message failed", _o.Channel);
        }
    }
}
