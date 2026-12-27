namespace BarberX.Application.Common;

/// <summary>Business errors. "Code" is a stable key the frontend translates (Arabic / English).</summary>
public sealed class AppException(int status, string code, string message) : Exception(message)
{
    public int Status { get; } = status;
    public string Code { get; } = code;

    public static AppException NotFound(string code, string msg = "Not found") => new(404, code, msg);
    public static AppException Conflict(string code, string msg) => new(409, code, msg);
    public static AppException BadRequest(string code, string msg) => new(400, code, msg);
    public static AppException Forbidden(string code, string msg = "Forbidden") => new(403, code, msg);
    public static AppException Unauthorized(string code, string msg) => new(401, code, msg);
}

