using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave12FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Theory]
    [InlineData("Sofia", "Sofia")]
    [InlineData("  Plovdiv  ", "Plovdiv")]
    [InlineData("Varna 9000, Main St 12", "Varna")]
    [InlineData("San Diego, CA", "San Diego")]
    [InlineData("12345", "Bulgaria")]
    [InlineData("", "Bulgaria")]
    [InlineData(null, "Bulgaria")]
    public void AnonymizeCity_StripsNumbersAndFallsBackSafely(string? input, string expected)
    {
        Assert.Equal(expected, OrderDomainRules.AnonymizeCity(input));
    }

    [Fact]
    public void RecentActivityDto_ExposesStrictlyNoPiiProperties()
    {
        var propNames = typeof(RecentActivityItemDto)
            .GetProperties()
            .Select(p => p.Name)
            .OrderBy(n => n)
            .ToArray();

        Assert.Equal(
            new[] { "CategoryName", "City", "CreatedAt", "PartId", "PartName", "PartSku" },
            propNames);
    }

    [Fact]
    public async Task GetRecentActivity_ExcludesCancelledAndRespectsLimit()
    {
        await using var db = CreateDb(nameof(GetRecentActivity_ExcludesCancelledAndRespectsLimit));
        var brakes = new Category { Name = "Brakes" };
        db.Categories.Add(brakes);
        await db.SaveChangesAsync();

        var p1 = new Part { Name = "Pad Set", Sku = "BRK-1", CategoryId = brakes.Id, Price = 40m, QuantityInStock = 10 };
        var p2 = new Part { Name = "Disc", Sku = "BRK-2", CategoryId = brakes.Id, Price = 60m, QuantityInStock = 10 };
        db.Parts.AddRange(p1, p2);
        await db.SaveChangesAsync();

        var now = DateTime.UtcNow;
        db.Orders.AddRange(
            new Order
            {
                CustomerId = 1,
                Status = OrderStatus.Delivered,
                ShipCity = "Sofia 1000, Blvd 5",
                CreatedAt = now.AddMinutes(-10),
                Items = new List<OrderItem> { new() { PartId = p1.Id, Quantity = 1, UnitPrice = 40m } }
            },
            new Order
            {
                CustomerId = 1,
                Status = OrderStatus.Cancelled,
                ShipCity = "Secret City",
                CreatedAt = now.AddMinutes(-1),
                Items = new List<OrderItem> { new() { PartId = p2.Id, Quantity = 1, UnitPrice = 60m } }
            });
        await db.SaveChangesAsync();

        var controller = new PartsController(db, new NoOpStorage(), new NoOpEmail(), NullLogger<PartsController>.Instance);
        var res = await controller.GetRecentActivity(limit: 8, CancellationToken.None);
        var ok = Assert.IsType<OkObjectResult>(res.Result);
        var items = Assert.IsType<List<RecentActivityItemDto>>(ok.Value);

        Assert.Single(items);
        Assert.Equal("Sofia", items[0].City);
        Assert.Equal("Pad Set", items[0].PartName);
        Assert.Equal("Brakes", items[0].CategoryName);
        Assert.Equal("BRK-1", items[0].PartSku);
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
