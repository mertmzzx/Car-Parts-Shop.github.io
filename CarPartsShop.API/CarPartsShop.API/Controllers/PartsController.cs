using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PartsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public PartsController(AppDbContext db)
        {
            _db = db;
        }

        [HttpGet]
        public async Task<ActionResult<object>> GetParts(
            [FromQuery] string? q,
            [FromQuery] int? categoryId,
            [FromQuery] decimal? minPrice,
            [FromQuery] decimal? maxPrice,
            [FromQuery] string? sort, // name|price|price_desc|newest
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10,
            CancellationToken ct = default)
        {
            if (page <= 0) page = 1;
            if (pageSize <= 0 || pageSize > 100) pageSize = 10;

            var query = _db.Parts.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(q))
            {
                var term = q.Trim().ToLower();
                query = query.Where(p =>
                    p.Name.ToLower().Contains(term) ||
                    p.Sku.ToLower().Contains(term) ||
                    (p.Description != null && p.Description.ToLower().Contains(term)));
            }

            if (categoryId.HasValue)
                query = query.Where(p => p.CategoryId == categoryId.Value);

            if (minPrice.HasValue)
                query = query.Where(p => p.Price >= minPrice.Value);

            if (maxPrice.HasValue)
                query = query.Where(p => p.Price <= maxPrice.Value);

            query = sort?.ToLowerInvariant() switch
            {
                "name" => query.OrderBy(p => p.Name),
                "price" => query.OrderBy(p => p.Price),
                "price_desc" => query.OrderByDescending(p => p.Price),
                "newest" => query.OrderByDescending(p => p.Id),
                _ => query.OrderBy(p => p.Id)
            };

            var total = await query.CountAsync(ct);

            var items = await query
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(p => new PartDto
                {
                    Id = p.Id,
                    Name = p.Name,
                    Sku = p.Sku,
                    Description = p.Description,
                    ImageUrl = p.ImageUrl,
                    Price = p.Price,
                    QuantityInStock = p.QuantityInStock,
                    CategoryId = p.CategoryId,
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty
                })
                .ToListAsync(ct);

            Response.Headers["X-Total-Count"] = total.ToString();

            return Ok(new
            {
                page,
                pageSize,
                total,
                items
            });
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<PartDto>> GetPartById(int id, CancellationToken ct)
        {
            var part = await _db.Parts
                .AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new PartDto
                {
                    Id = p.Id,
                    Name = p.Name,
                    Sku = p.Sku,
                    Description = p.Description,
                    ImageUrl = p.ImageUrl,
                    Price = p.Price,
                    QuantityInStock = p.QuantityInStock,
                    CategoryId = p.CategoryId,
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty
                })
                .FirstOrDefaultAsync(ct);

            if (part == null)
                return NotFound();

            return Ok(part);
        }

        // POST: /api/parts
        [HttpPost]
        [Authorize(Roles = Roles.Administrator)]
        public async Task<IActionResult> CreatePart([FromBody] CreatePartDto dto, CancellationToken ct)
        {
            var sku = dto.Sku.Trim();
            var name = dto.Name.Trim();

            if (dto.Price < 0)
                return BadRequest("Price cannot be negative.");
            if (dto.QuantityInStock < 0)
                return BadRequest("QuantityInStock cannot be negative.");

            var category = await _db.Categories
                .AsNoTracking()
                .Where(c => c.Id == dto.CategoryId)
                .Select(c => new { c.Id, c.Name })
                .FirstOrDefaultAsync(ct);

            if (category == null)
                return BadRequest($"Category {dto.CategoryId} does not exist.");

            var skuExists = await _db.Parts
                .AsNoTracking()
                .AnyAsync(p => p.Sku.ToLower() == sku.ToLower(), ct);

            if (skuExists)
            {
                return Problem(
                    title: "Duplicate SKU",
                    detail: $"A part with SKU '{sku}' already exists.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var part = new Part
            {
                Name = name,
                Sku = sku,
                Description = dto.Description?.Trim(),
                ImageUrl = dto.ImageUrl?.Trim(),
                Price = dto.Price,
                QuantityInStock = dto.QuantityInStock,
                CategoryId = dto.CategoryId
            };

            _db.Parts.Add(part);
            await _db.SaveChangesAsync(ct);

            await LogAdminAction($"Created product {part.Name} (SKU: {part.Sku})", ct);

            var result = new PartDto
            {
                Id = part.Id,
                Name = part.Name,
                Sku = part.Sku,
                Description = part.Description,
                ImageUrl = part.ImageUrl,
                Price = part.Price,
                QuantityInStock = part.QuantityInStock,
                CategoryId = part.CategoryId,
                CategoryName = category.Name
            };

            return CreatedAtAction(nameof(GetPartById), new { id = part.Id }, result);
        }

        [HttpPut("{id:int}")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        public async Task<IActionResult> UpdatePart(int id, [FromBody] UpdatePartDto dto, CancellationToken ct)
        {
            if (dto.Price < 0)
                return BadRequest("Price cannot be negative.");
            if (dto.QuantityInStock < 0)
                return BadRequest("QuantityInStock cannot be negative.");

            var part = await _db.Parts.FindAsync(new object[] { id }, ct);
            if (part == null)
                return NotFound();

            var categoryExists = await _db.Categories
                .AsNoTracking()
                .AnyAsync(c => c.Id == dto.CategoryId, ct);

            if (!categoryExists)
                return BadRequest($"Category {dto.CategoryId} does not exist.");

            part.Name = dto.Name.Trim();
            part.Description = dto.Description?.Trim();
            part.ImageUrl = dto.ImageUrl?.Trim();
            part.Price = dto.Price;
            part.QuantityInStock = dto.QuantityInStock;
            part.CategoryId = dto.CategoryId;

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                return Problem(
                    title: "Concurrency conflict",
                    detail: "This part was modified by another request. Please refresh and try again.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            await LogAdminAction($"Updated product {part.Name} (ID: {part.Id})", ct);

            return Ok(dto);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = Roles.Administrator)]
        public async Task<IActionResult> DeletePart(int id, CancellationToken ct)
        {
            var part = await _db.Parts.FindAsync(new object[] { id }, ct);
            if (part == null)
                return NotFound();

            var isReferenced = await _db.OrderItems
                .AsNoTracking()
                .AnyAsync(oi => oi.PartId == id, ct);

            if (isReferenced)
            {
                return Problem(
                    title: "Part is in use",
                    detail: "This part is referenced by existing orders and cannot be deleted.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            _db.Parts.Remove(part);
            await _db.SaveChangesAsync(ct);

            await LogAdminAction($"Deleted product {part.Name} (ID: {part.Id})", ct);

            return NoContent();
        }

        private async Task LogAdminAction(string action, CancellationToken ct = default)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown";
            var userEmail = User.Identity?.Name ?? "unknown";

            _db.AdminLogs.Add(new AdminLog
            {
                Timestamp = DateTime.UtcNow,
                PerformedById = userId,
                PerformedByEmail = userEmail,
                Action = action
            });

            await _db.SaveChangesAsync(ct);
        }
    }
}
