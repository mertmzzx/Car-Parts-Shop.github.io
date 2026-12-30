using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Promos;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class PromosController : ControllerBase
    {
        private readonly AppDbContext _db;

        public PromosController(AppDbContext db)
        {
            _db = db;
        }

        [AllowAnonymous]
        [HttpPost("api/promos/validate")]
        public async Task<ActionResult<ValidatePromoResponseDto>> ValidatePromo(
            [FromBody] ValidatePromoRequestDto dto,
            CancellationToken ct)
        {
            var normalized = PromoDomainRules.NormalizeCode(dto.Code);
            if (string.IsNullOrEmpty(normalized))
            {
                return Ok(new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = string.Empty,
                    Message = "Promo code is required."
                });
            }

            var promo = await _db.PromoCodes
                .AsNoTracking()
                .FirstOrDefaultAsync(p => p.Code == normalized, ct);

            var result = PromoDomainRules.Validate(promo, dto.Subtotal);
            if (string.IsNullOrEmpty(result.Code))
                result.Code = normalized;

            return Ok(result);
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/promos")]
        public async Task<ActionResult<IEnumerable<PromoCodeDto>>> GetAllPromos(CancellationToken ct)
        {
            var items = await _db.PromoCodes
                .AsNoTracking()
                .OrderByDescending(p => p.CreatedAt)
                .Select(p => new PromoCodeDto
                {
                    Id = p.Id,
                    Code = p.Code,
                    Description = p.Description,
                    DiscountPercent = p.DiscountPercent,
                    MinOrderAmount = p.MinOrderAmount,
                    MaxUses = p.MaxUses,
                    TimesUsed = p.TimesUsed,
                    ExpiresAt = p.ExpiresAt,
                    IsActive = p.IsActive,
                    CreatedAt = p.CreatedAt
                })
                .ToListAsync(ct);

            return Ok(items);
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPost("api/admin/promos")]
        public async Task<IActionResult> CreatePromo([FromBody] CreatePromoCodeDto dto, CancellationToken ct)
        {
            var code = PromoDomainRules.NormalizeCode(dto.Code);
            if (string.IsNullOrEmpty(code))
                return BadRequest(new { message = "Promo code is required." });

            var exists = await _db.PromoCodes.AsNoTracking().AnyAsync(p => p.Code == code, ct);
            if (exists)
            {
                return Problem(
                    title: "Duplicate promo code",
                    detail: $"Promo code '{code}' already exists.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            DateTime? expiresUtc = dto.ExpiresAt.HasValue
                ? (dto.ExpiresAt.Value.Kind == DateTimeKind.Unspecified
                    ? DateTime.SpecifyKind(dto.ExpiresAt.Value, DateTimeKind.Utc)
                    : dto.ExpiresAt.Value.ToUniversalTime())
                : null;

            var promo = new PromoCode
            {
                Code = code,
                Description = dto.Description?.Trim() ?? string.Empty,
                DiscountPercent = dto.DiscountPercent,
                MinOrderAmount = Math.Round(dto.MinOrderAmount, 2),
                MaxUses = dto.MaxUses,
                TimesUsed = 0,
                ExpiresAt = expiresUtc,
                IsActive = dto.IsActive,
                CreatedAt = DateTime.UtcNow
            };

            _db.PromoCodes.Add(promo);
            await _db.SaveChangesAsync(ct);

            return CreatedAtAction(nameof(GetAllPromos), new { id = promo.Id }, new PromoCodeDto
            {
                Id = promo.Id,
                Code = promo.Code,
                Description = promo.Description,
                DiscountPercent = promo.DiscountPercent,
                MinOrderAmount = promo.MinOrderAmount,
                MaxUses = promo.MaxUses,
                TimesUsed = promo.TimesUsed,
                ExpiresAt = promo.ExpiresAt,
                IsActive = promo.IsActive,
                CreatedAt = promo.CreatedAt
            });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPatch("api/admin/promos/{id:int}/toggle")]
        public async Task<IActionResult> TogglePromo(int id, CancellationToken ct)
        {
            var promo = await _db.PromoCodes.FindAsync(new object[] { id }, ct);
            if (promo == null)
                return NotFound();

            promo.IsActive = !promo.IsActive;
            await _db.SaveChangesAsync(ct);

            return Ok(new { id = promo.Id, code = promo.Code, isActive = promo.IsActive });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpDelete("api/admin/promos/{id:int}")]
        public async Task<IActionResult> DeletePromo(int id, CancellationToken ct)
        {
            var promo = await _db.PromoCodes.FindAsync(new object[] { id }, ct);
            if (promo == null)
                return NotFound();

            _db.PromoCodes.Remove(promo);
            await _db.SaveChangesAsync(ct);
            return NoContent();
        }
    }
}
