using System.Security.Claims;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/[controller]")]
    public class WishlistController : ControllerBase
    {
        private readonly AppDbContext _db;

        public WishlistController(AppDbContext db)
        {
            _db = db;
        }

        [HttpGet]
        public async Task<ActionResult<IEnumerable<PartDto>>> GetWishlist(CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var items = await _db.WishlistItems
                .AsNoTracking()
                .Where(w => w.UserId == userId && w.Part != null)
                .OrderByDescending(w => w.CreatedAt)
                .Select(w => new PartDto
                {
                    Id = w.Part!.Id,
                    Name = w.Part.Name,
                    Sku = w.Part.Sku,
                    Description = w.Part.Description,
                    ImageUrl = w.Part.ImageUrl,
                    Price = w.Part.Price,
                    QuantityInStock = w.Part.QuantityInStock,
                    CategoryId = w.Part.CategoryId,
                    CategoryName = w.Part.Category != null ? w.Part.Category.Name : string.Empty,
                    VehicleMake = w.Part.VehicleMake,
                    VehicleModel = w.Part.VehicleModel,
                    VehicleYearFrom = w.Part.VehicleYearFrom,
                    VehicleYearTo = w.Part.VehicleYearTo,
                    Brand = w.Part.Brand,
                    OemNumber = w.Part.OemNumber,
                    WarrantyMonths = w.Part.WarrantyMonths,
                    ReviewCount = w.Part.Reviews.Count,
                    AverageRating = w.Part.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                })
                .ToListAsync(ct);

            foreach (var item in items)
                item.AverageRating = Math.Round(item.AverageRating, 2);

            return Ok(items);
        }

        [HttpPost("{partId:int}")]
        public async Task<IActionResult> AddToWishlist(int partId, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == partId, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {partId} not found." });

            var existing = await _db.WishlistItems
                .AsNoTracking()
                .AnyAsync(w => w.UserId == userId && w.PartId == partId, ct);

            if (existing)
                return Ok(new { partId, added = true });

            _db.WishlistItems.Add(new WishlistItem
            {
                UserId = userId,
                PartId = partId,
                CreatedAt = DateTime.UtcNow
            });

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                // Concurrent duplicate insert — treat idempotently as success
                return Ok(new { partId, added = true });
            }

            return StatusCode(StatusCodes.Status201Created, new { partId, added = true });
        }

        [HttpDelete("{partId:int}")]
        public async Task<IActionResult> RemoveFromWishlist(int partId, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var item = await _db.WishlistItems
                .FirstOrDefaultAsync(w => w.UserId == userId && w.PartId == partId, ct);

            if (item != null)
            {
                _db.WishlistItems.Remove(item);
                await _db.SaveChangesAsync(ct);
            }

            return Ok(new { partId, removed = true });
        }
    }
}
