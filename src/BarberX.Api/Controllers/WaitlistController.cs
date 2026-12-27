using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace BarberX.Api.Controllers;

/// <summary>"The day is full — tell me if a time opens." One entry per customer / barber / day.</summary>
[ApiController, Authorize(Roles = "Customer")]
[Route("api/waitlist")]
public sealed class WaitlistController(IAppDbContext db, IShopClock clock) : ApiBase
{
    [HttpGet("mine")]
    public async Task<List<WaitlistDto>> Mine(CancellationToken ct)
    {
        var today = clock.Today;
        return await db.WaitlistEntries.AsNoTracking().Where(w => w.CustomerId == UserId && w.Date >= today).OrderBy(w => w.Date)
            .Select(w => new WaitlistDto(w.Id, w.BarberId, w.Barber.NameAr, w.Barber.NameEn, w.ServiceId, w.Service.NameAr, w.Service.NameEn, w.Date, w.NotifiedAt != null))
            .ToListAsync(ct);
    }

    [HttpPost]
    public async Task<WaitlistDto> Join(WaitlistRequest r, CancellationToken ct)
    {
        if (r.Date < clock.Today) throw AppException.BadRequest("past_date", "Date is in the past");
        var b = await db.Barbers.FirstOrDefaultAsync(x => x.Id == r.BarberId && x.IsActive, ct) ?? throw AppException.NotFound("barber_not_found");
        var s = await db.Services.FirstOrDefaultAsync(x => x.Id == r.ServiceId && x.IsActive, ct) ?? throw AppException.NotFound("service_not_found");
        var w = await db.WaitlistEntries.FirstOrDefaultAsync(x => x.CustomerId == UserId && x.BarberId == r.BarberId && x.Date == r.Date, ct);
        if (w is null)
        {
            w = new WaitlistEntry { CustomerId = UserId, BarberId = b.Id, ServiceId = s.Id, Date = r.Date };
            db.WaitlistEntries.Add(w);
        }
        else { w.ServiceId = s.Id; w.NotifiedAt = null; }
        await db.SaveChangesAsync(ct);
        return new WaitlistDto(w.Id, b.Id, b.NameAr, b.NameEn, s.Id, s.NameAr, s.NameEn, w.Date, false);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Leave(int id, CancellationToken ct)
    {
        await db.WaitlistEntries.Where(w => w.Id == id && w.CustomerId == UserId).ExecuteDeleteAsync(ct);
        return NoContent();
    }
}
