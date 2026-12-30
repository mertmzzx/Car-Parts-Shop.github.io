using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave6FeatureTests
{
    [Fact]
    public void MaintenanceSchedule_At60000Km_MarksMultiplesDueNowAndSumsCost()
    {
        var schedule = MaintenanceScheduleService.BuildSchedule(60_000, " BMW ");

        Assert.True(schedule.Simulated);
        Assert.Equal(60_000, schedule.MileageKm);
        Assert.Equal("BMW", schedule.Make);
        Assert.Equal(7, schedule.Items.Count);

        var oil = schedule.Items.Single(i => i.Key == "engine-oil");
        var filters = schedule.Items.Single(i => i.Key == "air-cabin-filters");
        var spark = schedule.Items.Single(i => i.Key == "spark-plugs");
        var battery = schedule.Items.Single(i => i.Key == "battery-electrical");

        // Exact multiples of 60,000: 15k (75€), 30k (45€), 60k (120€) => due_now, sum = 240€
        Assert.Equal("due_now", oil.Status);
        Assert.Equal(0, oil.KmRemaining);
        Assert.Equal("due_now", filters.Status);
        Assert.Equal("due_now", spark.Status);
        Assert.Equal(240m, schedule.TotalDueCostEur);

        // 75,000 - 60,000 = 15,000 km remaining => ok
        Assert.Equal("ok", battery.Status);
        Assert.Equal(15_000, battery.KmRemaining);
        Assert.Equal(75_000, battery.NextDueKm);
    }

    [Fact]
    public void MaintenanceSchedule_DetectsUpcomingAndDueNowThresholds()
    {
        // At 26,000 km: air-cabin-filters (30k) has 4,000 km remaining -> upcoming
        // At 29,200 km: engine-oil (30k) & air-cabin-filters (30k) have 800 km remaining -> due_now
        var upcoming = MaintenanceScheduleService.BuildSchedule(26_000);
        Assert.Equal("upcoming", upcoming.Items.Single(i => i.Key == "air-cabin-filters").Status);
        Assert.Equal(4_000, upcoming.Items.Single(i => i.Key == "air-cabin-filters").KmRemaining);
        Assert.Equal(0m, upcoming.TotalDueCostEur);

        var dueSoon = MaintenanceScheduleService.BuildSchedule(29_200);
        Assert.Equal("due_now", dueSoon.Items.Single(i => i.Key == "engine-oil").Status);
        Assert.Equal("due_now", dueSoon.Items.Single(i => i.Key == "air-cabin-filters").Status);
        Assert.Equal(120m, dueSoon.TotalDueCostEur); // 75 + 45
    }

    [Fact]
    public void MaintenanceSchedule_ClampsMileageBoundsAndHandlesZero()
    {
        var low = MaintenanceScheduleService.BuildSchedule(-5000);
        Assert.Equal(0, low.MileageKm);
        Assert.All(low.Items, i => Assert.Equal("ok", i.Status));
        Assert.Equal(0m, low.TotalDueCostEur);

        var high = MaintenanceScheduleService.BuildSchedule(5_000_000);
        Assert.Equal(MaintenanceScheduleService.MaxMileageKm, high.MileageKm);
    }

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
