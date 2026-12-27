namespace BarberX.Application.Common;

/// <summary>Strongly-typed settings bound from appsettings.json (sections Shop, Google, Jwt, Messaging).</summary>
public sealed class ShopOptions
{
    public string Name { get; set; } = "BarberX";
    public string TimeZone { get; set; } = "Asia/Amman";
    public int SlotStepMinutes { get; set; } = 30;
    public int LeadMinutes { get; set; } = 20;
    public int MaxDaysAhead { get; set; } = 30;
    public int CancelHours { get; set; } = 2;
    public int SearchDays { get; set; } = 14;
    /// <summary>true = a booking is a request the barber must accept (Pending); false = confirmed immediately.</summary>
    public bool RequireApproval { get; set; } = true;
}

public sealed class GoogleOptions
{
    /// <summary>OAuth "Web application" client id from Google Cloud Console. Empty = Google button hidden.</summary>
    public string ClientId { get; set; } = "";
}

public sealed class JwtOptions
{
    public string Issuer { get; set; } = "BarberX";
    public string Audience { get; set; } = "BarberX.Web";
    public string Key { get; set; } = "";
    public int ExpiryDays { get; set; } = 7;
}

public sealed class MessagingOptions
{
    /// <summary>"None" (default: messages are only written to the log) or "Twilio".</summary>
    public string Provider { get; set; } = "None";
    /// <summary>"whatsapp" or "sms".</summary>
    public string Channel { get; set; } = "whatsapp";
    public string AccountSid { get; set; } = "";
    public string AuthToken { get; set; } = "";
    /// <summary>Sender number in E.164, e.g. +14155238886 (the Twilio WhatsApp sandbox).</summary>
    public string From { get; set; } = "";
    /// <summary>Used to turn local numbers like 0791234567 into +962791234567.</summary>
    public string CountryCode { get; set; } = "+962";
}

