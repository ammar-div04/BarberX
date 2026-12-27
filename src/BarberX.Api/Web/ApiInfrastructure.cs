using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace BarberX.Api.Web;

/// <summary>Turns every exception into a ProblemDetails JSON body: { title, status, code }.</summary>
public sealed class AppExceptionHandler(ILogger<AppExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        int status; string code; string title;
        if (ex is AppException app)
        {
            status = app.Status; code = app.Code; title = app.Message;
        }
        else
        {
            logger.LogError(ex, "Unhandled error on {Path}", ctx.Request.Path);
            status = StatusCodes.Status500InternalServerError; code = "server_error"; title = "Unexpected server error";
        }

        var problem = new ProblemDetails { Status = status, Title = title };
        problem.Extensions["code"] = code;
        ctx.Response.StatusCode = status;
        await ctx.Response.WriteAsJsonAsync(problem, ct);
        return true;
    }
}

public abstract class ApiBase : ControllerBase
{
    protected int UserId => int.TryParse(User.FindFirst("sub")?.Value, out var id)
        ? id : throw AppException.Unauthorized("unauthorized", "Not signed in");

    protected int? UserIdOrNull => int.TryParse(User.FindFirst("sub")?.Value, out var id) ? id : null;
}
