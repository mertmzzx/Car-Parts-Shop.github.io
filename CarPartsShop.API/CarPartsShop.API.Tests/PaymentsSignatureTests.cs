using System.Security.Cryptography;
using System.Text;
using CarPartsShop.API.Controllers;
using Xunit;

namespace CarPartsShop.API.Tests;

public class PaymentsSignatureTests
{
    private static string Sign(string payload, string secret, long timestamp)
    {
        using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(secret));
        var hash = hmac.ComputeHash(Encoding.UTF8.GetBytes($"{timestamp}.{payload}"));
        return $"t={timestamp},v1={Convert.ToHexString(hash).ToLowerInvariant()}";
    }

    [Fact]
    public void VerifyStripeSignature_AcceptsValidSignature()
    {
        const string secret = "whsec_test_secret_123";
        const string payload = "{\"id\":\"evt_1\",\"type\":\"checkout.session.completed\"}";
        var now = new DateTimeOffset(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
        var header = Sign(payload, secret, now.ToUnixTimeSeconds());

        Assert.True(PaymentsController.VerifyStripeSignature(payload, header, secret, now: now));
    }

    [Fact]
    public void VerifyStripeSignature_RejectsTamperedPayloadOrWrongSecret()
    {
        const string secret = "whsec_test_secret_123";
        const string payload = "{\"id\":\"evt_1\"}";
        var now = new DateTimeOffset(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
        var header = Sign(payload, secret, now.ToUnixTimeSeconds());

        Assert.False(PaymentsController.VerifyStripeSignature("{\"id\":\"evt_2\"}", header, secret, now: now));
        Assert.False(PaymentsController.VerifyStripeSignature(payload, header, "whsec_wrong", now: now));
    }

    [Fact]
    public void VerifyStripeSignature_RejectsExpiredTimestampAndMalformedHeader()
    {
        const string secret = "whsec_test_secret_123";
        const string payload = "{\"id\":\"evt_1\"}";
        var now = new DateTimeOffset(2026, 12, 30, 10, 0, 0, TimeSpan.Zero);
        var oldHeader = Sign(payload, secret, now.AddMinutes(-10).ToUnixTimeSeconds());

        Assert.False(PaymentsController.VerifyStripeSignature(payload, oldHeader, secret, toleranceSeconds: 300, now: now));
        Assert.False(PaymentsController.VerifyStripeSignature(payload, "invalid-header", secret, now: now));
    }
}
