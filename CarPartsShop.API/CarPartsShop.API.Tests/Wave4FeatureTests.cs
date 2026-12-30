using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave4FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Theory]
    [InlineData(0, 5, true)]
    [InlineData(-1, 1, true)]
    [InlineData(0, 0, false)]
    [InlineData(5, 10, false)]
    [InlineData(5, 0, false)]
    public void IsRestockTransition_DetectsZeroToPositiveOnly(int previous, int updated, bool expected)
    {
        Assert.Equal(expected, StockAlertDomainRules.IsRestockTransition(previous, updated));
    }

    [Theory]
    [InlineData("  USER@Example.com ", true, "user@example.com")]
    [InlineData("not-an-email", false, "not-an-email")]
    [InlineData("", false, "")]
    [InlineData(null, false, "")]
    public void StockAlertEmail_ValidatesAndNormalizes(string? input, bool expectedValid, string expectedNormalized)
    {
        Assert.Equal(expectedNormalized, StockAlertDomainRules.NormalizeEmail(input));
        Assert.Equal(expectedValid, StockAlertDomainRules.IsValidEmail(input));
    }

    [Fact]
    public async Task StockAlert_ChecksUniquenessByPartAndNormalizedEmail()
    {
        await using var db = CreateDb(nameof(StockAlert_ChecksUniquenessByPartAndNormalizedEmail));
        db.StockAlerts.Add(new StockAlert
        {
            PartId = 7,
            Email = "buyer@demo.shop",
            CreatedAt = DateTime.UtcNow
        });
        await db.SaveChangesAsync();

        var exists = await db.StockAlerts.AnyAsync(s => s.PartId == 7 && s.Email == "buyer@demo.shop");
        var diffPart = await db.StockAlerts.AnyAsync(s => s.PartId == 8 && s.Email == "buyer@demo.shop");

        Assert.True(exists);
        Assert.False(diffPart);
    }

    [Theory]
    [InlineData(-5, 10)]
    [InlineData(0, 10)]
    [InlineData(1, 1)]
    [InlineData(50, 50)]
    [InlineData(250, 250)]
    [InlineData(999, 250)]
    public void ClampLogTake_ClampsBetween1And250WithDefault10(int input, int expected)
    {
        Assert.Equal(expected, StockAlertDomainRules.ClampLogTake(input));
    }

    [Fact]
    public async Task CatalogStats_ComputesAccurateCounts()
    {
        await using var db = CreateDb(nameof(CatalogStats_ComputesAccurateCounts));
        var cat1 = new Category { Name = "Brakes" };
        var cat2 = new Category { Name = "Filters" };
        db.Categories.AddRange(cat1, cat2);
        await db.SaveChangesAsync();

        var p1 = new Part { Name = "Pad", Sku = "P1", Brand = "Brembo", QuantityInStock = 10, CategoryId = cat1.Id };
        var p2 = new Part { Name = "Disc", Sku = "P2", Brand = "Bosch", QuantityInStock = 0, CategoryId = cat1.Id };
        var p3 = new Part { Name = "Filter", Sku = "P3", Brand = "Bosch", QuantityInStock = 5, CategoryId = cat2.Id };
        db.Parts.AddRange(p1, p2, p3);
        db.PartBundles.AddRange(
            new PartBundle { Name = "Active Kit", Slug = "active-kit", DiscountPercent = 10, IsActive = true },
            new PartBundle { Name = "Inactive Kit", Slug = "inactive-kit", DiscountPercent = 10, IsActive = false });
        await db.SaveChangesAsync();

        db.ProductReviews.Add(new ProductReview
        {
            PartId = p1.Id,
            UserId = "u1",
            AuthorName = "Alex",
            Rating = 5,
            Title = "Great",
            Comment = "Nice"
        });
        await db.SaveChangesAsync();

        var controller = new PartsController(
            db,
            new NoOpStorage(),
            new NoOpEmail(),
            NullLogger<PartsController>.Instance);

        var actionResult = await controller.GetCatalogStats(CancellationToken.None);
        var ok = Assert.IsType<Microsoft.AspNetCore.Mvc.OkObjectResult>(actionResult.Result);
        var stats = Assert.IsType<CarPartsShop.API.DTOs.Parts.CatalogStatsDto>(ok.Value);

        Assert.Equal(3, stats.TotalParts);
        Assert.Equal(2, stats.InStockParts);
        Assert.Equal(2, stats.TotalCategories);
        Assert.Equal(2, stats.TotalBrands);
        Assert.Equal(1, stats.TotalBundles);
        Assert.Equal(1, stats.TotalReviews);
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
        public Task SendBackInStockEmailAsync(string toEmail, int partId, string partName, string partSku, CancellationToken ct = default) =>
            Task.CompletedTask;
    }
}
