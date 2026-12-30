using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Bundles;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class BundlesController : ControllerBase
    {
        private readonly AppDbContext _db;

        public BundlesController(AppDbContext db)
        {
            _db = db;
        }

        private static BundleDto MapBundle(PartBundle bundle)
        {
            var itemDtos = bundle.Items
                .Where(i => i.Part != null)
                .Select(i => new BundleItemDto
                {
                    PartId = i.PartId,
                    Name = i.Part!.Name,
                    Sku = i.Part.Sku,
                    Brand = i.Part.Brand,
                    CategoryName = i.Part.Category?.Name,
                    Price = i.Part.Price,
                    QuantityInStock = i.Part.QuantityInStock,
                    ImageUrl = i.Part.ImageUrl,
                    Quantity = i.Quantity
                })
                .ToList();

            var pricing = BundleDomainRules.ComputePricing(
                itemDtos.Select(x => (x.Price, x.Quantity)),
                bundle.DiscountPercent);

            return new BundleDto
            {
                Id = bundle.Id,
                Name = bundle.Name,
                Slug = bundle.Slug,
                Description = bundle.Description,
                DiscountPercent = bundle.DiscountPercent,
                VehicleMake = bundle.VehicleMake,
                VehicleModel = bundle.VehicleModel,
                VehicleYearFrom = bundle.VehicleYearFrom,
                VehicleYearTo = bundle.VehicleYearTo,
                IsActive = bundle.IsActive,
                CreatedAt = bundle.CreatedAt,
                OriginalTotal = pricing.OriginalTotal,
                DiscountAmount = pricing.DiscountAmount,
                BundlePrice = pricing.BundlePrice,
                TotalItems = pricing.TotalItems,
                Items = itemDtos
            };
        }

        [AllowAnonymous]
        [HttpGet("api/bundles")]
        public async Task<ActionResult<IEnumerable<BundleDto>>> GetActiveBundles(CancellationToken ct)
        {
            var bundles = await _db.PartBundles
                .AsNoTracking()
                .Where(b => b.IsActive)
                .Include(b => b.Items)
                    .ThenInclude(i => i.Part!)
                        .ThenInclude(p => p.Category)
                .OrderBy(b => b.Name)
                .ToListAsync(ct);

            return Ok(bundles.Select(MapBundle).ToList());
        }

        [AllowAnonymous]
        [HttpGet("api/bundles/{id:int}")]
        public async Task<ActionResult<BundleDto>> GetBundleById(int id, CancellationToken ct)
        {
            var bundle = await _db.PartBundles
                .AsNoTracking()
                .Where(b => b.Id == id && b.IsActive)
                .Include(b => b.Items)
                    .ThenInclude(i => i.Part!)
                        .ThenInclude(p => p.Category)
                .FirstOrDefaultAsync(ct);

            if (bundle == null)
                return NotFound();

            return Ok(MapBundle(bundle));
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/bundles")]
        public async Task<ActionResult<IEnumerable<BundleDto>>> GetAllBundles(CancellationToken ct)
        {
            var bundles = await _db.PartBundles
                .AsNoTracking()
                .Include(b => b.Items)
                    .ThenInclude(i => i.Part!)
                        .ThenInclude(p => p.Category)
                .OrderByDescending(b => b.CreatedAt)
                .ToListAsync(ct);

            return Ok(bundles.Select(MapBundle).ToList());
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPost("api/admin/bundles")]
        public async Task<IActionResult> CreateBundle([FromBody] CreateBundleDto dto, CancellationToken ct)
        {
            if (dto.Items == null || dto.Items.Count == 0)
                return BadRequest(new { message = "Bundle must contain at least one part." });

            if (dto.VehicleYearFrom.HasValue && dto.VehicleYearTo.HasValue && dto.VehicleYearFrom > dto.VehicleYearTo)
                return BadRequest(new { message = "VehicleYearFrom cannot be greater than VehicleYearTo." });

            var slug = BundleDomainRules.Slugify(string.IsNullOrWhiteSpace(dto.Slug) ? dto.Name : dto.Slug);
            if (string.IsNullOrEmpty(slug))
                return BadRequest(new { message = "Valid bundle name or slug is required." });

            var slugExists = await _db.PartBundles.AsNoTracking().AnyAsync(b => b.Slug == slug, ct);
            if (slugExists)
            {
                return Problem(
                    title: "Duplicate slug",
                    detail: $"A bundle with slug '{slug}' already exists.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var groupedItems = dto.Items
                .GroupBy(i => i.PartId)
                .Select(g => new { PartId = g.Key, Quantity = g.Sum(x => x.Quantity) })
                .ToList();

            var partIds = groupedItems.Select(x => x.PartId).ToList();
            var existingParts = await _db.Parts
                .Include(p => p.Category)
                .Where(p => partIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, ct);

            if (existingParts.Count != partIds.Count)
            {
                var missing = partIds.First(id => !existingParts.ContainsKey(id));
                return BadRequest(new { message = $"Part {missing} does not exist." });
            }

            var bundle = new PartBundle
            {
                Name = dto.Name.Trim(),
                Slug = slug,
                Description = dto.Description?.Trim() ?? string.Empty,
                DiscountPercent = dto.DiscountPercent,
                VehicleMake = string.IsNullOrWhiteSpace(dto.VehicleMake) ? null : dto.VehicleMake.Trim(),
                VehicleModel = string.IsNullOrWhiteSpace(dto.VehicleModel) ? null : dto.VehicleModel.Trim(),
                VehicleYearFrom = dto.VehicleYearFrom,
                VehicleYearTo = dto.VehicleYearTo,
                IsActive = dto.IsActive,
                CreatedAt = DateTime.UtcNow,
                Items = groupedItems.Select(i => new PartBundleItem
                {
                    PartId = i.PartId,
                    Quantity = i.Quantity,
                    Part = existingParts[i.PartId]
                }).ToList()
            };

            _db.PartBundles.Add(bundle);
            await _db.SaveChangesAsync(ct);

            return CreatedAtAction(nameof(GetBundleById), new { id = bundle.Id }, MapBundle(bundle));
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPatch("api/admin/bundles/{id:int}/toggle")]
        public async Task<IActionResult> ToggleBundle(int id, CancellationToken ct)
        {
            var bundle = await _db.PartBundles.FindAsync(new object[] { id }, ct);
            if (bundle == null)
                return NotFound();

            bundle.IsActive = !bundle.IsActive;
            await _db.SaveChangesAsync(ct);

            return Ok(new { id = bundle.Id, slug = bundle.Slug, isActive = bundle.IsActive });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpDelete("api/admin/bundles/{id:int}")]
        public async Task<IActionResult> DeleteBundle(int id, CancellationToken ct)
        {
            var bundle = await _db.PartBundles.FindAsync(new object[] { id }, ct);
            if (bundle == null)
                return NotFound();

            _db.PartBundles.Remove(bundle);
            await _db.SaveChangesAsync(ct);
            return NoContent();
        }
    }
}
