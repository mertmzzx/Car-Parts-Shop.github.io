using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Categories;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class CategoriesController : ControllerBase
    {
        private readonly AppDbContext _db;
        public CategoriesController(AppDbContext db) => _db = db;

        [HttpGet]
        public async Task<ActionResult<IEnumerable<CategoryDto>>> GetCategories(
            [FromQuery] string? make = null,
            [FromQuery] string? model = null,
            [FromQuery] int? year = null,
            CancellationToken ct = default)
        {
            var filteredParts = PartQueryHelper.ApplyVehicleFilter(_db.Parts.AsNoTracking(), make, model, year);

            var countsByCategory = await filteredParts
                .GroupBy(p => p.CategoryId)
                .Select(g => new { CategoryId = g.Key, Count = g.Count() })
                .ToDictionaryAsync(x => x.CategoryId, x => x.Count, ct);

            var items = await _db.Categories
                .AsNoTracking()
                .OrderBy(c => c.Name)
                .Select(c => new CategoryDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Description = c.Description
                })
                .ToListAsync(ct);

            foreach (var item in items)
                item.PartCount = countsByCategory.TryGetValue(item.Id, out var count) ? count : 0;

            var ordered = items
                .OrderByDescending(c => c.PartCount > 0)
                .ThenBy(c => c.Name, StringComparer.OrdinalIgnoreCase)
                .ToList();

            return Ok(ordered);
        }

        [HttpGet("{id:int}")]
        public async Task<ActionResult<CategoryDto>> GetCategory(int id, CancellationToken ct)
        {
            var cat = await _db.Categories
                .AsNoTracking()
                .Where(c => c.Id == id)
                .Select(c => new CategoryDto
                {
                    Id = c.Id,
                    Name = c.Name,
                    Description = c.Description,
                    PartCount = c.Parts.Count
                })
                .FirstOrDefaultAsync(ct);

            if (cat == null) return NotFound();
            return Ok(cat);
        }
    }
}
