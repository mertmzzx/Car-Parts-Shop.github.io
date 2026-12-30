using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave6FeatureTests
{
    [Fact]
    public void OrderEstimate_ZeroSubtotalHasZeroShippingTaxAndTotal()
    {
        var est = OrderDomainRules.CalculateEstimate(0m, null, null);
        Assert.Equal(0m, est.Subtotal);
        Assert.Equal(0m, est.ShippingCost);
        Assert.Equal(0m, est.TaxAmount);
        Assert.Equal(0m, est.Total);
        Assert.Equal(OrderDomainRules.FreeShippingThreshold, est.RemainingForFreeShipping);
    }

    [Fact]
    public void OrderEstimate_InvalidPromoDoesNotApplyDiscount()
    {
        var expired = new PromoCode
        {
            Code = "OLD10",
            DiscountPercent = 10,
            IsActive = true,
            ExpiresAt = DateTime.UtcNow.AddDays(-1)
        };

        var est = OrderDomainRules.CalculateEstimate(100m, "old10", expired);
        Assert.False(est.PromoValid);
        Assert.Equal(0m, est.DiscountAmount);
        Assert.Equal("OLD10", est.PromoCode);
        Assert.Equal(9.99m, est.ShippingCost);
        Assert.Equal(129.99m, est.Total);
    }

    [Fact]
    public void OrderDomainRules_CancelledOrderHasNoEstimatedDelivery()
    {
        var created = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        Assert.Null(OrderDomainRules.EstimateDeliveryUtc(created, OrderStatus.Cancelled));
    }
}
