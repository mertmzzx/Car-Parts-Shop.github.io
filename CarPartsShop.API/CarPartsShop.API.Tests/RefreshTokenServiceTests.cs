using CarPartsShop.API.Data;
using CarPartsShop.API.Services;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Xunit;

namespace CarPartsShop.API.Tests;

public class RefreshTokenServiceTests
{
    private static (AppDbContext Db, RefreshTokenService Service) CreateFixture(string dbName, int days = 14)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(dbName)
            .Options;
        var db = new AppDbContext(opts);
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:RefreshTokenDays"] = days.ToString()
            })
            .Build();

        return (db, new RefreshTokenService(db, config));
    }

    [Fact]
    public async Task IssueAsync_StoresOnlySha256Hash()
    {
        var (db, svc) = CreateFixture(nameof(IssueAsync_StoresOnlySha256Hash), days: 7);
        await using var _ = db;
        var now = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);

        var issued = await svc.IssueAsync("user-1", utcNow: now);

        Assert.False(string.IsNullOrWhiteSpace(issued.PlainToken));
        Assert.NotEqual(issued.PlainToken, issued.Entity.TokenHash);
        Assert.Equal(64, issued.Entity.TokenHash.Length);
        Assert.Equal(RefreshTokenService.HashToken(issued.PlainToken), issued.Entity.TokenHash);
        Assert.Equal(now.AddDays(7), issued.Entity.ExpiresAt);
        Assert.Null(issued.Entity.RevokedAt);
    }

    [Fact]
    public async Task RotateAsync_RevokesOldTokenAndIssuesReplacement()
    {
        var (db, svc) = CreateFixture(nameof(RotateAsync_RevokesOldTokenAndIssuesReplacement));
        await using var _ = db;
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);
        var t1 = t0.AddHours(1);

        var initial = await svc.IssueAsync("user-42", utcNow: t0);
        var rotated = await svc.RotateAsync(initial.PlainToken, utcNow: t1);

        Assert.True(rotated.Succeeded);
        Assert.Equal("user-42", rotated.UserId);
        Assert.NotNull(rotated.NewPlainToken);
        Assert.NotEqual(initial.PlainToken, rotated.NewPlainToken);

        var oldRow = await db.RefreshTokens.SingleAsync(t => t.Id == initial.Entity.Id);
        Assert.Equal(t1, oldRow.RevokedAt);
        Assert.Equal(RefreshTokenService.HashToken(rotated.NewPlainToken!), oldRow.ReplacedByTokenHash);

        // Reusing the rotated-out token must fail
        var replay = await svc.RotateAsync(initial.PlainToken, utcNow: t1.AddMinutes(5));
        Assert.False(replay.Succeeded);
        Assert.Contains("revoked", replay.Error!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task RotateAsync_RejectsExpiredAndInvalidTokens()
    {
        var (db, svc) = CreateFixture(nameof(RotateAsync_RejectsExpiredAndInvalidTokens), days: 1);
        await using var _ = db;
        var t0 = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);

        var issued = await svc.IssueAsync("user-99", utcNow: t0);

        var invalid = await svc.RotateAsync("does-not-exist", utcNow: t0.AddMinutes(10));
        Assert.False(invalid.Succeeded);

        var expired = await svc.RotateAsync(issued.PlainToken, utcNow: t0.AddDays(2));
        Assert.False(expired.Succeeded);
        Assert.Contains("expired", expired.Error!, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task RevokeAsync_And_RevokeAllForUserAsync_WorkAsExpected()
    {
        var (db, svc) = CreateFixture(nameof(RevokeAsync_And_RevokeAllForUserAsync_WorkAsExpected));
        await using var _ = db;
        var now = new DateTime(2026, 12, 1, 10, 0, 0, DateTimeKind.Utc);

        var u1a = await svc.IssueAsync("user-1", utcNow: now);
        var u1b = await svc.IssueAsync("user-1", utcNow: now);
        var u2 = await svc.IssueAsync("user-2", utcNow: now);

        Assert.True(await svc.RevokeAsync(u1a.PlainToken, utcNow: now.AddMinutes(1)));
        Assert.False(await svc.RevokeAsync(u1a.PlainToken, utcNow: now.AddMinutes(2))); // already revoked

        var revokedCount = await svc.RevokeAllForUserAsync("user-1", utcNow: now.AddMinutes(3));
        Assert.Equal(1, revokedCount); // only u1b was still active

        var u2Row = await db.RefreshTokens.SingleAsync(t => t.Id == u2.Entity.Id);
        Assert.Null(u2Row.RevokedAt);
        var u1bRow = await db.RefreshTokens.SingleAsync(t => t.Id == u1b.Entity.Id);
        Assert.NotNull(u1bRow.RevokedAt);
    }
}
