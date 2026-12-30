using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class StockAlertsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public StockAlertsController(AppDbContext db)
        {
            _db = db;
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("api/parts/{id:int}/stock-alert")]
        public async Task<IActionResult> Subscribe(
            int id,
            [FromBody] CreateStockAlertDto dto,
            CancellationToken ct)
        {
            var normalizedEmail = StockAlertDomainRules.NormalizeEmail(dto.Email);
            if (!StockAlertDomainRules.IsValidEmail(normalizedEmail))
                return BadRequest(new { message = "A valid email address is required." });

            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == id, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {id} not found." });

            var existing = await _db.StockAlerts
                .FirstOrDefaultAsync(s => s.PartId == id && s.Email == normalizedEmail, ct);

            if (existing != null)
            {
                // If previously notified and user re-subscribes while out of stock, reopen alert
                if (existing.NotifiedAt.HasValue)
                {
                    existing.NotifiedAt = null;
                    existing.CreatedAt = DateTime.UtcNow;
                    await _db.SaveChangesAsync(ct);
                }

                return Ok(new { partId = id, email = normalizedEmail, subscribed = true });
            }

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            _db.StockAlerts.Add(new StockAlert
            {
                PartId = id,
                Email = normalizedEmail,
                UserId = string.IsNullOrEmpty(userId) ? null : userId,
                CreatedAt = DateTime.UtcNow
            });

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                return Ok(new { partId = id, email = normalizedEmail, subscribed = true });
            }

            return StatusCode(StatusCodes.Status201Created,
                new { partId = id, email = normalizedEmail, subscribed = true });
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/stock-alerts")]
        public async Task<IActionResult> GetAdminStockAlerts(CancellationToken ct)
        {
            var items = await _db.StockAlerts
                .AsNoTracking()
                .OrderBy(s => s.NotifiedAt.HasValue)
                .ThenByDescending(s => s.CreatedAt)
                .Select(s => new StockAlertItemDto
                {
                    Id = s.Id,
                    PartId = s.PartId,
                    PartName = s.Part != null ? s.Part.Name : $"Part #{s.PartId}",
                    PartSku = s.Part != null ? s.Part.Sku : string.Empty,
                    QuantityInStock = s.Part != null ? s.Part.QuantityInStock : 0,
                    Email = s.Email,
                    CreatedAt = s.CreatedAt,
                    NotifiedAt = s.NotifiedAt
                })
                .ToListAsync(ct);

            return Ok(new { items });
        }
    }
}
