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

public class Wave5FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Fact]
    public void OrderEstimate_AppliesShippingThresholdAndPromoDiscount()
    {
        // Below $150 free shipping threshold, no promo
        var below = OrderDomainRules.CalculateEstimate(100m, null, null);
        Assert.Equal(100m, below.Subtotal);
        Assert.Equal(9.99m, below.ShippingCost);
        Assert.Equal(50m, below.RemainingForFreeShipping);
        Assert.Equal(20m, below.TaxAmount);
        Assert.Equal(129.99m, below.Total);

        // Above $150 -> free shipping
        var above = OrderDomainRules.CalculateEstimate(200m, null, null);
        Assert.Equal(0m, above.ShippingCost);
        Assert.Equal(0m, above.RemainingForFreeShipping);
        Assert.Equal(40m, above.TaxAmount);
        Assert.Equal(240m, above.Total);

        // $160 subtotal with 10% promo -> $144 discounted subtotal -> drops below $150 so shipping applies!
        var promo = new PromoCode { Code = "WELCOME10", DiscountPercent = 10, MinOrderAmount = 0m, IsActive = true };
        var withPromo = OrderDomainRules.CalculateEstimate(160m, "welcome10", promo);
        Assert.True(withPromo.PromoValid);
        Assert.Equal("WELCOME10", withPromo.PromoCode);
        Assert.Equal(16m, withPromo.DiscountAmount);
        Assert.Equal(9.99m, withPromo.ShippingCost);
        Assert.Equal(6m, withPromo.RemainingForFreeShipping);
        Assert.Equal(28.80m, withPromo.TaxAmount);
        Assert.Equal(182.79m, withPromo.Total);
    }

    [Fact]
    public async Task Recommendations_ExcludesTargetPartAndPrioritizesCoOrdered()
    {
        await using var db = CreateDb(nameof(Recommendations_ExcludesTargetPartAndPrioritizesCoOrdered));
        var brakes = new Category { Name = "Brakes" };
        var lights = new Category { Name = "Lighting" };
        db.Categories.AddRange(brakes, lights);
        await db.SaveChangesAsync();

        var p1 = new Part { Name = "Target Pad", Sku = "T1", CategoryId = brakes.Id, VehicleMake = "BMW", Price = 50m, QuantityInStock = 10 };
        var p2 = new Part { Name = "CoOrdered Bulb", Sku = "C1", CategoryId = lights.Id, VehicleMake = null, Price = 10m, QuantityInStock = 10 };
        var p3 = new Part { Name = "Same Make Disc", Sku = "V1", CategoryId = brakes.Id, VehicleMake = "BMW", Price = 70m, QuantityInStock = 10 };
        var p4 = new Part { Name = "Other Part", Sku = "O1", CategoryId = lights.Id, VehicleMake = "Toyota", Price = 15m, QuantityInStock = 10 };
        db.Parts.AddRange(p1, p2, p3, p4);
        await db.SaveChangesAsync();

        // Co-order p1 and p2 in a Delivered order, and p1 and p4 in a Cancelled order (should be ignored!)
        db.Orders.AddRange(
            new Order
            {
                CustomerId = 1,
                Status = OrderStatus.Delivered,
                Items = new List<OrderItem>
                {
                    new() { PartId = p1.Id, Quantity = 1, UnitPrice = 50m },
                    new() { PartId = p2.Id, Quantity = 1, UnitPrice = 10m }
                }
            },
            new Order
            {
                CustomerId = 1,
                Status = OrderStatus.Cancelled,
                Items = new List<OrderItem>
                {
                    new() { PartId = p1.Id, Quantity = 1, UnitPrice = 50m },
                    new() { PartId = p4.Id, Quantity = 1, UnitPrice = 15m }
                }
            });
        await db.SaveChangesAsync();

        var controller = new PartsController(db, new NoOpStorage(), new NoOpEmail(), NullLogger<PartsController>.Instance);
        var res = await controller.GetRecommendations(p1.Id, limit: 2, CancellationToken.None);
        var ok = Assert.IsType<OkObjectResult>(res.Result);
        var list = Assert.IsType<List<PartDto>>(ok.Value);

        Assert.Equal(2, list.Count);
        Assert.DoesNotContain(list, x => x.Id == p1.Id);
        Assert.Equal(p2.Id, list[0].Id); // co-ordered non-cancelled comes first
        Assert.Equal(p3.Id, list[1].Id); // same vehicle + category fills slot #2 before unrelated p4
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
