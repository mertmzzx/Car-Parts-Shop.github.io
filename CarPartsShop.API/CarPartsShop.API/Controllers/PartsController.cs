using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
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
        private readonly IFileStorageService _storage;
        private readonly IEmailService _emailService;
        private readonly ILogger<PartsController> _logger;

        public PartsController(
            AppDbContext db,
            IFileStorageService storage,
            IEmailService emailService,
            ILogger<PartsController> logger)
        {
            _db = db;
            _storage = storage;
            _emailService = emailService;
            _logger = logger;
        }

        [HttpGet]
        public async Task<ActionResult<object>> GetParts(
            [FromQuery] string? q,
            [FromQuery] int? categoryId,
            [FromQuery] decimal? minPrice,
            [FromQuery] decimal? maxPrice,
            [FromQuery] string? make,
            [FromQuery] string? model,
            [FromQuery] int? year,
            [FromQuery] string? brand,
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
                    (p.Description != null && p.Description.ToLower().Contains(term)) ||
                    (p.Brand != null && p.Brand.ToLower().Contains(term)) ||
                    (p.OemNumber != null && p.OemNumber.ToLower().Contains(term)));
            }

            if (categoryId.HasValue)
                query = query.Where(p => p.CategoryId == categoryId.Value);

            if (minPrice.HasValue)
                query = query.Where(p => p.Price >= minPrice.Value);

            if (maxPrice.HasValue)
                query = query.Where(p => p.Price <= maxPrice.Value);

            query = PartQueryHelper.ApplyVehicleFilter(query, make, model, year);
            query = PartQueryHelper.ApplyBrandFilter(query, brand);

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
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty,
                    VehicleMake = p.VehicleMake,
                    VehicleModel = p.VehicleModel,
                    VehicleYearFrom = p.VehicleYearFrom,
                    VehicleYearTo = p.VehicleYearTo,
                    Brand = p.Brand,
                    OemNumber = p.OemNumber,
                    WarrantyMonths = p.WarrantyMonths,
                    ReviewCount = p.Reviews.Count,
                    AverageRating = p.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                })
                .ToListAsync(ct);

            foreach (var item in items)
                item.AverageRating = Math.Round(item.AverageRating, 2);

            Response.Headers["X-Total-Count"] = total.ToString();

            return Ok(new
            {
                page,
                pageSize,
                total,
                items
            });
        }

        [AllowAnonymous]
        [HttpGet("brands")]
        public async Task<IActionResult> GetBrands(CancellationToken ct)
        {
            var rows = await _db.Parts
                .AsNoTracking()
                .Where(p => p.Brand != null && p.Brand != "")
                .Select(p => new
                {
                    Brand = p.Brand!,
                    p.QuantityInStock,
                    ReviewRatings = p.Reviews.Select(r => r.Rating).ToList()
                })
                .ToListAsync(ct);

            var brands = rows
                .GroupBy(r => r.Brand.Trim(), StringComparer.OrdinalIgnoreCase)
                .Select(g =>
                {
                    var allRatings = g.SelectMany(x => x.ReviewRatings).ToList();
                    return new
                    {
                        name = g.First().Brand.Trim(),
                        partCount = g.Count(),
                        inStockCount = g.Count(x => x.QuantityInStock > 0),
                        averageRating = allRatings.Count > 0 ? Math.Round(allRatings.Average(), 2) : 0.0
                    };
                })
                .OrderByDescending(b => b.partCount)
                .ThenBy(b => b.name, StringComparer.OrdinalIgnoreCase)
                .ToList();

            return Ok(brands);
        }

        [AllowAnonymous]
        [HttpGet("deals")]
        public async Task<ActionResult<IEnumerable<DailyDealDto>>> GetDailyDeals(
            [FromQuery] int limit = 4,
            CancellationToken ct = default)
        {
            var inStockParts = await _db.Parts
                .AsNoTracking()
                .Where(p => p.QuantityInStock > 0 && p.Price > 0)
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
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty,
                    VehicleMake = p.VehicleMake,
                    VehicleModel = p.VehicleModel,
                    VehicleYearFrom = p.VehicleYearFrom,
                    VehicleYearTo = p.VehicleYearTo,
                    Brand = p.Brand,
                    OemNumber = p.OemNumber,
                    WarrantyMonths = p.WarrantyMonths,
                    ReviewCount = p.Reviews.Count,
                    AverageRating = p.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                })
                .ToListAsync(ct);

            foreach (var p in inStockParts)
                p.AverageRating = Math.Round(p.AverageRating, 2);

            var deals = DealDomainRules.SelectDailyDeals(inStockParts, limit, DateTime.UtcNow);
            return Ok(deals);
        }

        [AllowAnonymous]
        [HttpGet("recent-activity")]
        public async Task<ActionResult<IEnumerable<RecentActivityItemDto>>> GetRecentActivity(
            [FromQuery] int limit = 8,
            CancellationToken ct = default)
        {
            limit = Math.Clamp(limit, 1, 20);

            var rows = await _db.OrderItems
                .AsNoTracking()
                .Where(oi => oi.Order != null &&
                             oi.Order.Status != CarPartsShop.API.Enums.OrderStatus.Cancelled &&
                             oi.Part != null)
                .OrderByDescending(oi => oi.Order!.CreatedAt)
                .ThenByDescending(oi => oi.Id)
                .Take(limit)
                .Select(oi => new
                {
                    oi.Order!.ShipCity,
                    oi.Order.CreatedAt,
                    oi.PartId,
                    PartName = oi.Part!.Name,
                    CategoryName = oi.Part.Category != null ? oi.Part.Category.Name : string.Empty,
                    PartSku = oi.Part.Sku
                })
                .ToListAsync(ct);

            var result = rows.Select(r => new RecentActivityItemDto
            {
                City = OrderDomainRules.AnonymizeCity(r.ShipCity),
                PartId = r.PartId,
                PartName = r.PartName,
                CategoryName = r.CategoryName,
                PartSku = r.PartSku,
                CreatedAt = r.CreatedAt
            }).ToList();

            return Ok(result);
        }

        [AllowAnonymous]
        [HttpGet("stats")]
        public async Task<ActionResult<CatalogStatsDto>> GetCatalogStats(CancellationToken ct)
        {
            var totalParts = await _db.Parts.AsNoTracking().CountAsync(ct);
            var inStockParts = await _db.Parts.AsNoTracking().CountAsync(p => p.QuantityInStock > 0, ct);
            var totalCategories = await _db.Categories.AsNoTracking().CountAsync(ct);
            var totalBrands = await _db.Parts.AsNoTracking()
                .Where(p => p.Brand != null && p.Brand != "")
                .Select(p => p.Brand!)
                .Distinct()
                .CountAsync(ct);
            var totalBundles = await _db.PartBundles.AsNoTracking().CountAsync(b => b.IsActive, ct);
            var totalReviews = await _db.ProductReviews.AsNoTracking().CountAsync(ct);

            return Ok(new CatalogStatsDto
            {
                TotalParts = totalParts,
                InStockParts = inStockParts,
                TotalCategories = totalCategories,
                TotalBrands = totalBrands,
                TotalBundles = totalBundles,
                TotalReviews = totalReviews
            });
        }

        [HttpGet("vehicles")]
        public async Task<ActionResult<VehiclesResponseDto>> GetVehicles(CancellationToken ct)
        {
            var rows = await _db.Parts
                .AsNoTracking()
                .Where(p => p.VehicleMake != null || p.VehicleYearFrom != null || p.VehicleYearTo != null)
                .Select(p => new
                {
                    p.VehicleMake,
                    p.VehicleModel,
                    p.VehicleYearFrom,
                    p.VehicleYearTo
                })
                .ToListAsync(ct);

            var makes = rows
                .Where(r => !string.IsNullOrWhiteSpace(r.VehicleMake))
                .Select(r => r.VehicleMake!.Trim())
                .Distinct(StringComparer.OrdinalIgnoreCase)
                .OrderBy(m => m, StringComparer.OrdinalIgnoreCase)
                .ToList();

            var modelsByMake = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
            foreach (var m in makes)
            {
                var models = rows
                    .Where(r => string.Equals(r.VehicleMake?.Trim(), m, StringComparison.OrdinalIgnoreCase) &&
                                !string.IsNullOrWhiteSpace(r.VehicleModel))
                    .Select(r => r.VehicleModel!.Trim())
                    .Distinct(StringComparer.OrdinalIgnoreCase)
                    .OrderBy(x => x, StringComparer.OrdinalIgnoreCase)
                    .ToList();

                modelsByMake[m] = models;
            }

            var years = rows
                .SelectMany(r => new[] { r.VehicleYearFrom, r.VehicleYearTo })
                .Where(y => y.HasValue)
                .Select(y => y!.Value)
                .ToList();

            var currentYear = DateTime.UtcNow.Year;
            var minYear = years.Count > 0 ? years.Min() : currentYear - 15;
            var maxYear = years.Count > 0 ? years.Max() : currentYear;

            return Ok(new VehiclesResponseDto
            {
                Makes = makes,
                ModelsByMake = modelsByMake,
                MinYear = minYear,
                MaxYear = maxYear
            });
        }

        [HttpGet("upload-status")]
        [Authorize(Roles = Roles.Administrator)]
        public IActionResult GetUploadStatus()
        {
            return Ok(new
            {
                enabled = _storage.IsConfigured,
                provider = _storage.ProviderName
            });
        }

        [HttpPost("upload-image")]
        [Authorize(Roles = Roles.Administrator)]
        [RequestSizeLimit(ImageUploadValidator.MaxFileSizeBytes + 65536)]
        public async Task<IActionResult> UploadImage(IFormFile? file, CancellationToken ct)
        {
            if (!_storage.IsConfigured)
                return StatusCode(StatusCodes.Status503ServiceUnavailable,
                    new { message = "Image upload storage is not configured." });

            if (file == null)
                return BadRequest(new { message = "No file was uploaded." });

            if (file.Length > ImageUploadValidator.MaxFileSizeBytes)
                return BadRequest(new { message = "File exceeds the maximum allowed size of 5 MB." });

            var header = new byte[12];
            int bytesRead;
            await using (var peek = file.OpenReadStream())
            {
                bytesRead = await peek.ReadAsync(header.AsMemory(0, header.Length), ct);
            }

            var validation = ImageUploadValidator.Validate(
                file.FileName,
                file.ContentType,
                file.Length,
                header.AsSpan(0, bytesRead));

            if (!validation.IsValid)
                return BadRequest(new { message = validation.Error });

            var key = $"parts/{DateTime.UtcNow:yyyy/MM}/{Guid.NewGuid():N}{validation.NormalizedExtension}";
            await using var stream = file.OpenReadStream();
            var url = await _storage.UploadAsync(stream, key, validation.ContentType!, ct);

            await LogAdminAction($"Uploaded product image {key}", ct);
            return Ok(new { url });
        }

        [AllowAnonymous]
        [HttpGet("{id:int}/recommendations")]
        public async Task<ActionResult<IEnumerable<PartDto>>> GetRecommendations(
            int id,
            [FromQuery] int limit = 4,
            CancellationToken ct = default)
        {
            limit = Math.Clamp(limit, 1, 8);

            var target = await _db.Parts
                .AsNoTracking()
                .Where(p => p.Id == id)
                .Select(p => new { p.Id, p.CategoryId, p.VehicleMake })
                .FirstOrDefaultAsync(ct);

            if (target == null)
                return NotFound(new { message = $"Part {id} not found." });

            // 1. Prioritize parts co-ordered with {id} in non-cancelled orders
            var orderIdsWithPart = await _db.OrderItems
                .AsNoTracking()
                .Where(oi => oi.PartId == id &&
                             oi.Order != null &&
                             oi.Order.Status != CarPartsShop.API.Enums.OrderStatus.Cancelled)
                .Select(oi => oi.OrderId)
                .Distinct()
                .ToListAsync(ct);

            var coOrderedIds = new List<int>();
            if (orderIdsWithPart.Count > 0)
            {
                coOrderedIds = await _db.OrderItems
                    .AsNoTracking()
                    .Where(oi => orderIdsWithPart.Contains(oi.OrderId) && oi.PartId != id)
                    .GroupBy(oi => oi.PartId)
                    .OrderByDescending(g => g.Count())
                    .ThenBy(g => g.Key)
                    .Select(g => g.Key)
                    .Take(limit)
                    .ToListAsync(ct);
            }

            var selectedIds = new List<int>(coOrderedIds);

            // 2. Fill remaining slots with compatible vehicle make or same category, ordered by rating/stock
            if (selectedIds.Count < limit)
            {
                var remainingNeeded = limit - selectedIds.Count;
                var candidates = await _db.Parts
                    .AsNoTracking()
                    .Where(p => p.Id != id && !selectedIds.Contains(p.Id))
                    .Select(p => new
                    {
                        p.Id,
                        p.CategoryId,
                        p.VehicleMake,
                        p.QuantityInStock,
                        AvgRating = p.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                    })
                    .ToListAsync(ct);

                var fallbackIds = candidates
                    .Select(c => new
                    {
                        c.Id,
                        VehicleMatch = !string.IsNullOrWhiteSpace(target.VehicleMake) &&
                                       string.Equals(c.VehicleMake, target.VehicleMake, StringComparison.OrdinalIgnoreCase) ? 1 : 0,
                        CategoryMatch = c.CategoryId == target.CategoryId ? 1 : 0,
                        c.AvgRating,
                        c.QuantityInStock
                    })
                    .OrderByDescending(x => x.VehicleMatch)
                    .ThenByDescending(x => x.CategoryMatch)
                    .ThenByDescending(x => x.AvgRating)
                    .ThenByDescending(x => x.QuantityInStock)
                    .ThenBy(x => x.Id)
                    .Take(remainingNeeded)
                    .Select(x => x.Id)
                    .ToList();

                selectedIds.AddRange(fallbackIds);
            }

            if (selectedIds.Count == 0)
                return Ok(new List<PartDto>());

            var dtos = await _db.Parts
                .AsNoTracking()
                .Where(p => selectedIds.Contains(p.Id))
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
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty,
                    VehicleMake = p.VehicleMake,
                    VehicleModel = p.VehicleModel,
                    VehicleYearFrom = p.VehicleYearFrom,
                    VehicleYearTo = p.VehicleYearTo,
                    Brand = p.Brand,
                    OemNumber = p.OemNumber,
                    WarrantyMonths = p.WarrantyMonths,
                    ReviewCount = p.Reviews.Count,
                    AverageRating = p.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                })
                .ToListAsync(ct);

            foreach (var d in dtos)
                d.AverageRating = Math.Round(d.AverageRating, 2);

            var byId = dtos.ToDictionary(d => d.Id);
            var ordered = selectedIds.Where(byId.ContainsKey).Select(k => byId[k]).ToList();
            return Ok(ordered);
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
                    CategoryName = p.Category != null ? p.Category.Name : string.Empty,
                    VehicleMake = p.VehicleMake,
                    VehicleModel = p.VehicleModel,
                    VehicleYearFrom = p.VehicleYearFrom,
                    VehicleYearTo = p.VehicleYearTo,
                    Brand = p.Brand,
                    OemNumber = p.OemNumber,
                    WarrantyMonths = p.WarrantyMonths,
                    ReviewCount = p.Reviews.Count,
                    AverageRating = p.Reviews.Select(r => (double?)r.Rating).Average() ?? 0.0
                })
                .FirstOrDefaultAsync(ct);

            if (part == null)
                return NotFound();

            part.AverageRating = Math.Round(part.AverageRating, 2);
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
            if (dto.VehicleYearFrom.HasValue && dto.VehicleYearTo.HasValue && dto.VehicleYearFrom > dto.VehicleYearTo)
                return BadRequest("VehicleYearFrom cannot be greater than VehicleYearTo.");
            if (dto.WarrantyMonths.HasValue && (dto.WarrantyMonths < 0 || dto.WarrantyMonths > 120))
                return BadRequest("WarrantyMonths must be between 0 and 120.");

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
                CategoryId = dto.CategoryId,
                VehicleMake = string.IsNullOrWhiteSpace(dto.VehicleMake) ? null : dto.VehicleMake.Trim(),
                VehicleModel = string.IsNullOrWhiteSpace(dto.VehicleModel) ? null : dto.VehicleModel.Trim(),
                VehicleYearFrom = dto.VehicleYearFrom,
                VehicleYearTo = dto.VehicleYearTo,
                Brand = string.IsNullOrWhiteSpace(dto.Brand) ? null : dto.Brand.Trim(),
                OemNumber = string.IsNullOrWhiteSpace(dto.OemNumber) ? null : dto.OemNumber.Trim(),
                WarrantyMonths = dto.WarrantyMonths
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
                CategoryName = category.Name,
                VehicleMake = part.VehicleMake,
                VehicleModel = part.VehicleModel,
                VehicleYearFrom = part.VehicleYearFrom,
                VehicleYearTo = part.VehicleYearTo,
                Brand = part.Brand,
                OemNumber = part.OemNumber,
                WarrantyMonths = part.WarrantyMonths,
                AverageRating = 0.0,
                ReviewCount = 0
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
            if (dto.VehicleYearFrom.HasValue && dto.VehicleYearTo.HasValue && dto.VehicleYearFrom > dto.VehicleYearTo)
                return BadRequest("VehicleYearFrom cannot be greater than VehicleYearTo.");
            if (dto.WarrantyMonths.HasValue && (dto.WarrantyMonths < 0 || dto.WarrantyMonths > 120))
                return BadRequest("WarrantyMonths must be between 0 and 120.");

            var part = await _db.Parts.FindAsync(new object[] { id }, ct);
            if (part == null)
                return NotFound();

            var categoryExists = await _db.Categories
                .AsNoTracking()
                .AnyAsync(c => c.Id == dto.CategoryId, ct);

            if (!categoryExists)
                return BadRequest($"Category {dto.CategoryId} does not exist.");

            var previousStock = part.QuantityInStock;

            part.Name = dto.Name.Trim();
            part.Description = dto.Description?.Trim();
            part.ImageUrl = dto.ImageUrl?.Trim();
            part.Price = dto.Price;
            part.QuantityInStock = dto.QuantityInStock;
            part.CategoryId = dto.CategoryId;
            part.VehicleMake = string.IsNullOrWhiteSpace(dto.VehicleMake) ? null : dto.VehicleMake.Trim();
            part.VehicleModel = string.IsNullOrWhiteSpace(dto.VehicleModel) ? null : dto.VehicleModel.Trim();
            part.VehicleYearFrom = dto.VehicleYearFrom;
            part.VehicleYearTo = dto.VehicleYearTo;
            part.Brand = string.IsNullOrWhiteSpace(dto.Brand) ? null : dto.Brand.Trim();
            part.OemNumber = string.IsNullOrWhiteSpace(dto.OemNumber) ? null : dto.OemNumber.Trim();
            part.WarrantyMonths = dto.WarrantyMonths;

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

            if (StockAlertDomainRules.IsRestockTransition(previousStock, part.QuantityInStock))
            {
                var pendingAlerts = await _db.StockAlerts
                    .Where(s => s.PartId == part.Id && s.NotifiedAt == null)
                    .ToListAsync(ct);

                if (pendingAlerts.Count > 0)
                {
                    var notifiedAt = DateTime.UtcNow;
                    foreach (var alert in pendingAlerts)
                        alert.NotifiedAt = notifiedAt;

                    await _db.SaveChangesAsync(ct);

                    foreach (var alert in pendingAlerts)
                    {
                        try
                        {
                            await _emailService.SendBackInStockEmailAsync(
                                alert.Email,
                                part.Id,
                                part.Name,
                                part.Sku,
                                CancellationToken.None);
                        }
                        catch (Exception ex)
                        {
                            _logger.LogWarning(ex, "Back-in-stock email failed for Part #{PartId} to {Email}.", part.Id, alert.Email);
                        }
                    }
                }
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
