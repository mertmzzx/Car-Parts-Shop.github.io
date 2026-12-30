using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave2FeatureTests
{
    [Fact]
    public void PromoValidate_ActiveWithinRules_CalculatesRoundedDiscount()
    {
        var promo = new PromoCode
        {
            Code = "GARAGE15",
            DiscountPercent = 15,
            MinOrderAmount = 100m,
            MaxUses = 500,
            TimesUsed = 12,
            IsActive = true
        };

        var result = PromoDomainRules.Validate(promo, 150.00m, DateTime.UtcNow);

        Assert.True(result.Valid);
        Assert.Equal("GARAGE15", result.Code);
        Assert.Equal(15, result.DiscountPercent);
        Assert.Equal(22.50m, result.DiscountAmount);
    }

    [Fact]
    public void PromoValidate_RejectsMissingInactiveExpiredMaxUsedAndBelowMin()
    {
        var now = new DateTime(2026, 12, 30, 10, 0, 0, DateTimeKind.Utc);

        Assert.False(PromoDomainRules.Validate(null, 100m, now).Valid);

        var inactive = new PromoCode { Code = "OFF", DiscountPercent = 10, IsActive = false };
        Assert.False(PromoDomainRules.Validate(inactive, 100m, now).Valid);
        Assert.Contains("inactive", PromoDomainRules.Validate(inactive, 100m, now).Message, StringComparison.OrdinalIgnoreCase);

        var expired = new PromoCode { Code = "OLD", DiscountPercent = 10, IsActive = true, ExpiresAt = now.AddMinutes(-1) };
        Assert.False(PromoDomainRules.Validate(expired, 100m, now).Valid);
        Assert.Contains("expired", PromoDomainRules.Validate(expired, 100m, now).Message, StringComparison.OrdinalIgnoreCase);

        var maxed = new PromoCode { Code = "DONE", DiscountPercent = 10, IsActive = true, MaxUses = 5, TimesUsed = 5 };
        Assert.False(PromoDomainRules.Validate(maxed, 100m, now).Valid);
        Assert.Contains("limit", PromoDomainRules.Validate(maxed, 100m, now).Message, StringComparison.OrdinalIgnoreCase);

        var belowMin = new PromoCode { Code = "VIP20", DiscountPercent = 20, IsActive = true, MinOrderAmount = 200m };
        Assert.False(PromoDomainRules.Validate(belowMin, 199.99m, now).Valid);
        Assert.Contains("Minimum", PromoDomainRules.Validate(belowMin, 199.99m, now).Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void PromoNormalizeCode_TrimsAndUppercases()
    {
        Assert.Equal("WELCOME10", PromoDomainRules.NormalizeCode("  welcome10 "));
        Assert.Equal(string.Empty, PromoDomainRules.NormalizeCode("   "));
    }

    [Fact]
    public void SvgDataUriHelper_EncodesRawHashesAndPreservesHttpUrls()
    {
        var rawSvg = "data:image/svg+xml;utf8,<svg><rect fill='#e9ecef'/><text fill='#6c757d'>Pad</text></svg>";
        var fixedSvg = SvgDataUriHelper.EncodeHashIfSvgDataUri(rawSvg);

        Assert.NotNull(fixedSvg);
        Assert.DoesNotContain("#", fixedSvg!);
        Assert.Contains("%23e9ecef", fixedSvg!);
        Assert.Contains("%236c757d", fixedSvg!);

        var httpUrl = "https://cdn.example.com/image.png#v2";
        Assert.Equal(httpUrl, SvgDataUriHelper.EncodeHashIfSvgDataUri(httpUrl));

        var built = SvgDataUriHelper.BuildPlaceholderDataUri("Brake Pad");
        Assert.StartsWith("data:image/svg+xml;utf8,", built);
        Assert.DoesNotContain("#", built);
    }

    [Theory]
    [InlineData("Cash", true)]
    [InlineData("CashOnDelivery", true)]
    [InlineData("cashondelivery", true)]
    [InlineData("BankTransfer", true)]
    [InlineData("Card", true)]
    [InlineData("DemoCard", true)]
    [InlineData("Crypto", false)]
    public void OrderDomainRules_SupportsExpectedPaymentMethodAliases(string method, bool expected)
    {
        Assert.Equal(expected, OrderDomainRules.IsSupportedPaymentMethod(method));
    }
}
