using CarPartsShop.API.Enums;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave7FeatureTests
{
    [Theory]
    [InlineData(0, "Bronze", "Silver", 200, 0)]
    [InlineData(100.90, "Bronze", "Silver", 100, 50)]
    [InlineData(199.99, "Bronze", "Silver", 1, 100)]
    [InlineData(200.00, "Silver", "Gold", 300, 0)]
    [InlineData(350.00, "Silver", "Gold", 150, 50)]
    [InlineData(500.00, "Gold", "Platinum", 500, 0)]
    [InlineData(750.00, "Gold", "Platinum", 250, 50)]
    [InlineData(1000.00, "Platinum", null, 0, 100)]
    [InlineData(2450.75, "Platinum", null, 0, 100)]
    public void RewardsCompute_CalculatesTierPointsAndProgress(
        decimal totalSpent,
        string expectedTier,
        string? expectedNextTier,
        int expectedPointsToNext,
        int expectedProgress)
    {
        var result = RewardsDomainRules.Compute(totalSpent, orderCount: 5);

        Assert.Equal((int)Math.Floor(totalSpent), result.Points);
        Assert.Equal(expectedTier, result.Tier);
        Assert.Equal(expectedNextTier, result.NextTier);
        Assert.Equal(expectedPointsToNext, result.PointsToNextTier);
        Assert.Equal(expectedProgress, result.ProgressPercent);
        Assert.Equal(5, result.OrderCount);
    }

    [Theory]
    [InlineData(OrderStatus.Pending, false)]
    [InlineData(OrderStatus.Processing, false)]
    [InlineData(OrderStatus.Cancelled, false)]
    [InlineData(OrderStatus.Shipped, true)]
    [InlineData(OrderStatus.Delivered, true)]
    public void ReturnEligibility_AllowsOnlyShippedAndDeliveredOrders(OrderStatus status, bool expected)
    {
        Assert.Equal(expected, ReturnDomainRules.IsOrderEligibleForReturn(status));
    }

    [Fact]
    public void ReturnActiveCheck_FlagsPendingAndApprovedOnly()
    {
        Assert.True(ReturnDomainRules.HasActiveReturn(new[] { "Rejected", "Pending" }));
        Assert.True(ReturnDomainRules.HasActiveReturn(new[] { "Approved" }));
        Assert.False(ReturnDomainRules.HasActiveReturn(new[] { "Rejected", "Refunded" }));
        Assert.False(ReturnDomainRules.HasActiveReturn(Array.Empty<string>()));
    }

    [Theory]
    [InlineData("Pending", "Approved", true)]
    [InlineData("Pending", "Rejected", true)]
    [InlineData("Pending", "Refunded", true)]
    [InlineData("Approved", "Refunded", true)]
    [InlineData("Approved", "Rejected", true)]
    [InlineData("Approved", "Approved", false)]
    [InlineData("Rejected", "Approved", false)]
    [InlineData("Refunded", "Rejected", false)]
    public void ReturnTransitions_EnforcesStateMachine(string current, string target, bool expected)
    {
        Assert.Equal(expected, ReturnDomainRules.CanTransition(current, target));
    }

    [Theory]
    [InlineData("approved", true, "Approved")]
    [InlineData(" REJECTED ", true, "Rejected")]
    [InlineData("Refunded", true, "Refunded")]
    [InlineData("Pending", false, "")]
    [InlineData("Unknown", false, "")]
    public void TryNormalizeAdminStatus_AcceptsOnlyAllowedResolutions(string input, bool expectedValid, string expectedNormalized)
    {
        var ok = ReturnDomainRules.TryNormalizeAdminStatus(input, out var normalized);
        Assert.Equal(expectedValid, ok);
        Assert.Equal(expectedNormalized, normalized);
    }
}
