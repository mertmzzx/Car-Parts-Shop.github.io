using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave3FeatureTests
{
    [Fact]
    public void GarageOwnership_ChecksUserIdStrictly()
    {
        Assert.True(GarageDomainRules.IsOwner("user-1", "user-1"));
        Assert.False(GarageDomainRules.IsOwner("user-1", "user-2"));
        Assert.False(GarageDomainRules.IsOwner(null, "user-1"));
        Assert.False(GarageDomainRules.IsOwner("", "user-1"));
    }

    [Fact]
    public void GarageDeleteDefault_PromotesNewestRemainingVehicle()
    {
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var remaining = new[]
        {
            new GarageVehicle { Id = 10, CreatedAt = t0 },
            new GarageVehicle { Id = 20, CreatedAt = t0.AddDays(5) },
            new GarageVehicle { Id = 15, CreatedAt = t0.AddDays(2) }
        };

        Assert.Equal(20, GarageDomainRules.PickReplacementDefaultId(deletedWasDefault: true, remaining));
        Assert.Null(GarageDomainRules.PickReplacementDefaultId(deletedWasDefault: false, remaining));
        Assert.Null(GarageDomainRules.PickReplacementDefaultId(deletedWasDefault: true, Array.Empty<GarageVehicle>()));
    }

    [Fact]
    public void BundlePricing_ComputesTotalsSavingsAndItemCount()
    {
        var pricing = BundleDomainRules.ComputePricing(
            new[] { (45.99m, 1), (69.50m, 2), (14.50m, 1) },
            discountPercent: 12);

        // 45.99 + 139.00 + 14.50 = 199.49
        Assert.Equal(199.49m, pricing.OriginalTotal);
        Assert.Equal(23.94m, pricing.DiscountAmount); // 199.49 * 0.12 = 23.9388 -> 23.94
        Assert.Equal(175.55m, pricing.BundlePrice);
        Assert.Equal(4, pricing.TotalItems);
    }

    [Fact]
    public void BundleSlugify_NormalizesName()
    {
        Assert.Equal("bmw-3-series-brake-service-kit", BundleDomainRules.Slugify("BMW 3 Series Brake Service Kit!"));
        Assert.Equal("vw-golf-electrical-lighting-kit", BundleDomainRules.Slugify("  VW Golf — Electrical & Lighting Kit  "));
    }

    [Theory]
    [InlineData("customer@demo.shop", "customer@demo.shop", true)]
    [InlineData("  CUSTOMER@DEMO.SHOP ", "customer@demo.shop", true)]
    [InlineData("other@demo.shop", "customer@demo.shop", false)]
    [InlineData("", "customer@demo.shop", false)]
    [InlineData(null, "customer@demo.shop", false)]
    public void OrderTrackingEmail_MatchesCaseInsensitivelyAndRejectsMismatch(
        string? supplied,
        string? actual,
        bool expected)
    {
        Assert.Equal(expected, OrderDomainRules.MatchesTrackingEmail(supplied, actual));
    }

    [Fact]
    public void OrderEstimateDelivery_HandlesCancelledDeliveredAndActive()
    {
        var created = new DateTime(2026, 12, 10, 12, 0, 0, DateTimeKind.Utc);
        var delivered = new DateTime(2026, 12, 12, 16, 0, 0, DateTimeKind.Utc);

        Assert.Null(OrderDomainRules.EstimateDeliveryUtc(created, OrderStatus.Cancelled));
        Assert.Equal(delivered, OrderDomainRules.EstimateDeliveryUtc(created, OrderStatus.Delivered, delivered));
        Assert.Equal(created.AddDays(5), OrderDomainRules.EstimateDeliveryUtc(created, OrderStatus.Shipped));
    }
}
