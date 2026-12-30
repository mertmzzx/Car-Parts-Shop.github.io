using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.Data.Seed;
using CarPartsShop.API.DTOs.Categories;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using System.Text.Json;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave17FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Fact]
    public async Task GetAttentionCounts_ComputesExactCountsAcrossAllBuckets()
    {
        await using var db = CreateDb(nameof(GetAttentionCounts_ComputesExactCountsAcrossAllBuckets));

        db.Orders.AddRange(
            new Order { CustomerId = 1, Status = OrderStatus.Pending, Total = 50m },
            new Order { CustomerId = 1, Status = OrderStatus.Pending, Total = 75m },
            new Order { CustomerId = 1, Status = OrderStatus.Processing, Total = 60m },
            new Order { CustomerId = 1, Status = OrderStatus.Cancelled, Total = 90m });

        db.Parts.AddRange(
            new Part { Name = "Low 1", Sku = "L1", QuantityInStock = 0, CategoryId = 1 },
            new Part { Name = "Low 2", Sku = "L2", QuantityInStock = 10, CategoryId = 1 },
            new Part { Name = "OK", Sku = "OK1", QuantityInStock = 11, CategoryId = 1 });

        db.StockAlerts.AddRange(
            new StockAlert { PartId = 1, Email = "a@demo.shop", NotifiedAt = null },
            new StockAlert { PartId = 1, Email = "b@demo.shop", NotifiedAt = DateTime.UtcNow });

        db.ReturnRequests.AddRange(
            new ReturnRequest { OrderId = 1, UserId = "u1", Reason = "R1", Status = ReturnDomainRules.Pending },
            new ReturnRequest { OrderId = 2, UserId = "u2", Reason = "R2", Status = ReturnDomainRules.Approved },
            new ReturnRequest { OrderId = 3, UserId = "u3", Reason = "R3", Status = ReturnDomainRules.Pending });

        db.ContactMessages.AddRange(
            new ContactMessage { Name = "A", Email = "a@demo.shop", Subject = "S", Message = "M", Status = ContactDomainRules.New },
            new ContactMessage { Name = "B", Email = "b@demo.shop", Subject = "S", Message = "M", Status = ContactDomainRules.Replied },
            new ContactMessage { Name = "C", Email = "c@demo.shop", Subject = "S", Message = "M", Status = ContactDomainRules.New });

        db.PartQuestions.AddRange(
            new PartQuestion { PartId = 1, AuthorName = "X", Question = "Q1", AnsweredAt = null },
            new PartQuestion { PartId = 1, AuthorName = "Y", Question = "Q2", Answer = "A", AnsweredAt = DateTime.UtcNow });

        await db.SaveChangesAsync();

        var controller = new AdminAnalyticsController(db);
        var res = await controller.GetAttentionCounts(ct: CancellationToken.None);
        var ok = Assert.IsType<OkObjectResult>(res.Result);
        var counts = Assert.IsType<AdminAttentionCountsDto>(ok.Value);

        Assert.Equal(2, counts.PendingOrders);
        Assert.Equal(2, counts.LowStockParts);
        Assert.Equal(1, counts.PendingStockAlerts);
        Assert.Equal(2, counts.PendingReturns);
        Assert.Equal(2, counts.NewContactMessages);
        Assert.Equal(1, counts.UnansweredQuestions);
        Assert.Equal(10, counts.Total);
    }

    [Fact]
    public async Task GetCategories_WithoutVehicleFilter_ReturnsAccuratePartCounts()
    {
        await using var db = CreateDb(nameof(GetCategories_WithoutVehicleFilter_ReturnsAccuratePartCounts));

        var brakes = new Category { Name = "Brakes" };
        var engine = new Category { Name = "Engine" };
        var lighting = new Category { Name = "Lighting" };
        db.Categories.AddRange(brakes, engine, lighting);
        await db.SaveChangesAsync();

        db.Parts.AddRange(
            new Part { Name = "Pad", Sku = "B1", CategoryId = brakes.Id, VehicleMake = "BMW", VehicleModel = "3 Series (E90/E91)", VehicleYearFrom = 2005, VehicleYearTo = 2012 },
            new Part { Name = "Disc", Sku = "B2", CategoryId = brakes.Id, VehicleMake = "Audi", VehicleModel = "A4 (B8)", VehicleYearFrom = 2008, VehicleYearTo = 2015 },
            new Part { Name = "Belt", Sku = "E1", CategoryId = engine.Id, VehicleMake = "BMW", VehicleModel = "3 Series (E90/E91)", VehicleYearFrom = 2005, VehicleYearTo = 2012 });
        await db.SaveChangesAsync();

        var controller = new CategoriesController(db);
        var res = await controller.GetCategories(ct: CancellationToken.None);
        var ok = Assert.IsType<OkObjectResult>(res.Result);
        var items = Assert.IsAssignableFrom<IEnumerable<CategoryDto>>(ok.Value).ToList();

        Assert.Equal(3, items.Count);
        // Categories with matching parts come first (Brakes, Engine), then 0-count (Lighting)
        Assert.Equal(new[] { "Brakes", "Engine", "Lighting" }, items.Select(c => c.Name));
        Assert.Equal(2, items[0].PartCount);
        Assert.Equal(1, items[1].PartCount);
        Assert.Equal(0, items[2].PartCount);
    }

    [Fact]
    public async Task GetCategories_WithVehicleFilter_CountsMatchingPartsAndSortsPositiveFirst()
    {
        await using var db = CreateDb(nameof(GetCategories_WithVehicleFilter_CountsMatchingPartsAndSortsPositiveFirst));

        var brakes = new Category { Name = "Brakes" };
        var exhaust = new Category { Name = "Exhaust" };
        var filters = new Category { Name = "Filters" };
        db.Categories.AddRange(brakes, exhaust, filters);
        await db.SaveChangesAsync();

        db.Parts.AddRange(
            new Part { Name = "BMW E90 Exhaust Sensor", Sku = "EX1", CategoryId = exhaust.Id, VehicleMake = "BMW", VehicleModel = "3 Series (E90/E91)", VehicleYearFrom = 2005, VehicleYearTo = 2012 },
            new Part { Name = "BMW F30 Brake Pad", Sku = "BR1", CategoryId = brakes.Id, VehicleMake = "BMW", VehicleModel = "3 Series (F30)", VehicleYearFrom = 2012, VehicleYearTo = 2019 },
            new Part { Name = "Audi A4 Filter", Sku = "FL1", CategoryId = filters.Id, VehicleMake = "Audi", VehicleModel = "A4 (B8)", VehicleYearFrom = 2008, VehicleYearTo = 2015 },
            new Part { Name = "Universal Filter", Sku = "FL2", CategoryId = filters.Id, VehicleMake = null, VehicleModel = null });
        await db.SaveChangesAsync();

        var controller = new CategoriesController(db);
        var res = await controller.GetCategories(make: "bmw", model: "e90", year: 2009, ct: CancellationToken.None);
        var ok = Assert.IsType<OkObjectResult>(res.Result);
        var items = Assert.IsAssignableFrom<IEnumerable<CategoryDto>>(ok.Value).ToList();

        Assert.Equal("Exhaust", items[0].Name);
        Assert.Equal(1, items[0].PartCount);
        Assert.Equal(0, items[1].PartCount);
        Assert.Equal(0, items[2].PartCount);

        // Single category endpoint also populates PartCount
        var single = await controller.GetCategory(filters.Id, CancellationToken.None);
        var singleOk = Assert.IsType<OkObjectResult>(single.Result);
        var singleDto = Assert.IsType<CategoryDto>(singleOk.Value);
        Assert.Equal(2, singleDto.PartCount);
    }

    [Fact]
    public async Task RealCatalogSeeder_SeedsRichCatalogAndIsIdempotent()
    {
        await using var db = CreateDb(nameof(RealCatalogSeeder_SeedsRichCatalogAndIsIdempotent));

        // Pre-seed one existing legacy part to ensure it is never overwritten or deleted
        var existingCat = new Category { Name = "Brakes", Description = "Original" };
        db.Categories.Add(existingCat);
        await db.SaveChangesAsync();

        db.Parts.Add(new Part
        {
            Sku = "LEGACY-KEEP-01",
            Name = "Custom Existing Part",
            CategoryId = existingCat.Id,
            Price = 19.99m,
            QuantityInStock = 10,
            ImageUrl = "https://example.com/custom.jpg"
        });
        await db.SaveChangesAsync();

        // First seed run
        await RealCatalogSeeder.SeedAsync(db, NullLogger.Instance);

        var categories = await db.Categories.AsNoTracking().ToListAsync();
        Assert.Equal(10, categories.Count);

        var seededParts = await db.Parts
            .AsNoTracking()
            .Where(p => p.Sku != "LEGACY-KEEP-01")
            .ToListAsync();

        // Count & uniqueness
        Assert.True(seededParts.Count >= 110, $"Expected >= 110 seeded parts, got {seededParts.Count}");
        Assert.Equal(seededParts.Count, seededParts.Select(p => p.Sku).Distinct(StringComparer.OrdinalIgnoreCase).Count());

        // 12 makes & 48 model generations
        var makes = seededParts
            .Where(p => !string.IsNullOrWhiteSpace(p.VehicleMake))
            .Select(p => p.VehicleMake!)
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        Assert.Equal(12, makes.Count);

        var models = seededParts
            .Where(p => !string.IsNullOrWhiteSpace(p.VehicleMake) && !string.IsNullOrWhiteSpace(p.VehicleModel))
            .Select(p => $"{p.VehicleMake}|{p.VehicleModel}")
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        Assert.Equal(48, models.Count);

        // At least 10 parts per category
        foreach (var cat in categories)
        {
            var count = seededParts.Count(p => p.CategoryId == cat.Id);
            Assert.True(count >= 10, $"Category '{cat.Name}' expected >= 10 parts, got {count}");
        }

        // Field constraints & quality checks
        var validWarranties = new[] { 12, 24, 36 };
        foreach (var p in seededParts)
        {
            Assert.Null(p.ImageUrl);
            Assert.InRange(p.Price, 8.90m, 489.00m);
            Assert.NotNull(p.Brand);
            Assert.NotNull(p.OemNumber);
            Assert.NotNull(p.WarrantyMonths);
            Assert.Contains(p.WarrantyMonths!.Value, validWarranties);
            Assert.True(p.Name.Length <= 120, $"Name too long for {p.Sku}: {p.Name.Length}");
            Assert.True(p.Sku.Length <= 64, $"SKU too long: {p.Sku}");
            Assert.True(p.Brand!.Length <= 80, $"Brand too long for {p.Sku}");
            Assert.True(p.OemNumber!.Length <= 80, $"OemNumber too long for {p.Sku}");
            if (p.VehicleYearFrom.HasValue && p.VehicleYearTo.HasValue)
                Assert.True(p.VehicleYearFrom <= p.VehicleYearTo, $"Invalid year range for {p.Sku}");
        }

        // Stock distribution checks
        var outOfStock = seededParts.Count(p => p.QuantityInStock == 0);
        var lowStock = seededParts.Count(p => p.QuantityInStock >= 2 && p.QuantityInStock <= 9);
        var universal = seededParts.Count(p => p.VehicleMake == null && p.VehicleModel == null);
        Assert.Equal(4, outOfStock);
        Assert.InRange(lowStock, 6, 15);
        Assert.True(universal >= 6, $"Expected >= 6 universal parts, got {universal}");

        // Second seed run must be strictly idempotent
        var firstTotal = await db.Parts.CountAsync();
        await RealCatalogSeeder.SeedAsync(db, NullLogger.Instance);
        Assert.Equal(10, await db.Categories.CountAsync());
        Assert.Equal(firstTotal, await db.Parts.CountAsync());

        // Existing legacy part preserved verbatim
        var legacy = await db.Parts.AsNoTracking().SingleAsync(p => p.Sku == "LEGACY-KEEP-01");
        Assert.Equal("Custom Existing Part", legacy.Name);
        Assert.Equal("https://example.com/custom.jpg", legacy.ImageUrl);
    }

    [Fact]
    public async Task GetParts_SearchesByOemNumberAndBrand()
    {
        await using var db = CreateDb(nameof(GetParts_SearchesByOemNumberAndBrand));

        var cat = new Category { Name = "Brakes" };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();

        db.Parts.AddRange(
            new Part { Name = "Front Pad Set", Sku = "P-1", Brand = "Brembo", OemNumber = "34116794300", CategoryId = cat.Id, Price = 55m, QuantityInStock = 20 },
            new Part { Name = "Rear Disc", Sku = "P-2", Brand = "ATE", OemNumber = "8K0615601B", CategoryId = cat.Id, Price = 75m, QuantityInStock = 15 });
        await db.SaveChangesAsync();

        var controller = new PartsController(db, new NoOpStorage(), new NoOpEmail(), NullLogger<PartsController>.Instance)
        {
            ControllerContext = new ControllerContext { HttpContext = new DefaultHttpContext() }
        };

        // Search by OEM number (partial + exact)
        var oemResult = await controller.GetParts(q: "34116794300", categoryId: null, minPrice: null, maxPrice: null,
            make: null, model: null, year: null, brand: null, sort: null, page: 1, pageSize: 10, ct: CancellationToken.None);
        var oemOk = Assert.IsType<OkObjectResult>(oemResult.Result);
        var oemJson = JsonDocument.Parse(JsonSerializer.Serialize(oemOk.Value));
        Assert.Equal(1, oemJson.RootElement.GetProperty("total").GetInt32());
        Assert.Equal("P-1", oemJson.RootElement.GetProperty("items")[0].GetProperty("Sku").GetString());

        // Search by brand (case-insensitive)
        var brandResult = await controller.GetParts(q: "brembo", categoryId: null, minPrice: null, maxPrice: null,
            make: null, model: null, year: null, brand: null, sort: null, page: 1, pageSize: 10, ct: CancellationToken.None);
        var brandOk = Assert.IsType<OkObjectResult>(brandResult.Result);
        var brandJson = JsonDocument.Parse(JsonSerializer.Serialize(brandOk.Value));
        Assert.Equal(1, brandJson.RootElement.GetProperty("total").GetInt32());
        Assert.Equal("P-1", brandJson.RootElement.GetProperty("items")[0].GetProperty("Sku").GetString());
    }

    private sealed class NoOpStorage : IFileStorageService
    {
        public bool IsConfigured => false;
        public string ProviderName => "none";
        public Task<string> UploadAsync(Stream content, string objectKey, string contentType, CancellationToken ct = default) =>
            throw new NotSupportedException();
    }

    private sealed class NoOpEmail : IEmailService
    {
        public bool IsConfigured => false;
        public Task SendPasswordResetEmailAsync(string toEmail, string firstName, string resetToken, CancellationToken ct = default) =>
            Task.CompletedTask;
        public Task SendOrderConfirmationEmailAsync(string toEmail, string customerName, int orderId, decimal subtotal, decimal tax, decimal total, IReadOnlyList<OrderEmailLineItem> items, CancellationToken ct = default) =>
            Task.CompletedTask;
        public Task SendBackInStockEmailAsync(string toEmail, int partId, string partName, string sku, CancellationToken ct = default) =>
            Task.CompletedTask;
    }
}
