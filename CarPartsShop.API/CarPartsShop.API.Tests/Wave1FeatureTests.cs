using System.ComponentModel.DataAnnotations;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave1FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Fact]
    public void ReviewSummary_ComputesAverageAndDistribution()
    {
        var summary = ReviewDomainRules.ComputeSummary(new[] { 5, 5, 4, 3, 5, 2 });

        Assert.Equal(6, summary.ReviewCount);
        Assert.Equal(4.0, summary.AverageRating);
        Assert.Equal(0, summary.Distribution["1"]);
        Assert.Equal(1, summary.Distribution["2"]);
        Assert.Equal(1, summary.Distribution["3"]);
        Assert.Equal(1, summary.Distribution["4"]);
        Assert.Equal(3, summary.Distribution["5"]);
    }

    [Fact]
    public void ReviewSummary_EmptyRatingsReturnsZeroes()
    {
        var summary = ReviewDomainRules.ComputeSummary(Array.Empty<int>());

        Assert.Equal(0, summary.ReviewCount);
        Assert.Equal(0.0, summary.AverageRating);
        Assert.All(summary.Distribution.Values, v => Assert.Equal(0, v));
    }

    [Fact]
    public void CanDeleteReview_AllowsOwnerOrAdminOnly()
    {
        Assert.True(ReviewDomainRules.CanDeleteReview(isAdmin: true, "admin-1", "user-2"));
        Assert.True(ReviewDomainRules.CanDeleteReview(isAdmin: false, "user-1", "user-1"));
        Assert.False(ReviewDomainRules.CanDeleteReview(isAdmin: false, "user-1", "user-2"));
        Assert.False(ReviewDomainRules.CanDeleteReview(isAdmin: false, null, "user-1"));
    }

    [Fact]
    public async Task DuplicateReviewGuard_DetectsExistingUserReviewForPart()
    {
        await using var db = CreateDb(nameof(DuplicateReviewGuard_DetectsExistingUserReviewForPart));
        db.ProductReviews.Add(new ProductReview
        {
            PartId = 10,
            UserId = "user-1",
            AuthorName = "Alex Mercer",
            Rating = 5,
            Title = "Great",
            Comment = "Worked perfectly",
            VerifiedPurchase = true
        });
        await db.SaveChangesAsync();

        var sameUserSamePart = await db.ProductReviews.AnyAsync(r => r.PartId == 10 && r.UserId == "user-1");
        var diffUserSamePart = await db.ProductReviews.AnyAsync(r => r.PartId == 10 && r.UserId == "user-2");
        var sameUserDiffPart = await db.ProductReviews.AnyAsync(r => r.PartId == 11 && r.UserId == "user-1");

        Assert.True(sameUserSamePart);
        Assert.False(diffUserSamePart);
        Assert.False(sameUserDiffPart);
    }

    [Fact]
    public async Task Wishlist_ScopesByUserAndChecksUniqueness()
    {
        await using var db = CreateDb(nameof(Wishlist_ScopesByUserAndChecksUniqueness));
        db.WishlistItems.AddRange(
            new WishlistItem { UserId = "user-1", PartId = 1, CreatedAt = DateTime.UtcNow.AddMinutes(-10) },
            new WishlistItem { UserId = "user-1", PartId = 2, CreatedAt = DateTime.UtcNow },
            new WishlistItem { UserId = "user-2", PartId = 1, CreatedAt = DateTime.UtcNow });
        await db.SaveChangesAsync();

        var user1Ids = await db.WishlistItems
            .Where(w => w.UserId == "user-1")
            .OrderByDescending(w => w.CreatedAt)
            .Select(w => w.PartId)
            .ToListAsync();

        Assert.Equal(new[] { 2, 1 }, user1Ids);
        Assert.True(await db.WishlistItems.AnyAsync(w => w.UserId == "user-1" && w.PartId == 1));
        Assert.True(await db.WishlistItems.AnyAsync(w => w.UserId == "user-2" && w.PartId == 1));
    }

    [Theory]
    [InlineData("Cash", true, false)]
    [InlineData("cash", true, false)]
    [InlineData("DemoCard", true, true)]
    [InlineData("democard", true, true)]
    [InlineData("Bitcoin", false, false)]
    public void DemoCardPaymentMethod_AndNoteFormatting(string method, bool supported, bool isDemoCard)
    {
        Assert.Equal(supported, OrderDomainRules.IsSupportedPaymentMethod(method));
        Assert.Equal(isDemoCard, OrderDomainRules.IsDemoCardPayment(method));

        var note = OrderDomainRules.BuildDemoCardHistoryNote("ab12cd34");
        Assert.Contains("SIM-AB12CD34", note);
        Assert.Contains("demo mode, no real charge", note);
    }

    [Fact]
    public void ProductSpecs_ValidationEnforcesWarrantyRangeAndLengths()
    {
        var valid = new CreatePartDto
        {
            Name = "Brake Pad",
            Sku = "BRK-TEST",
            Price = 49.99m,
            QuantityInStock = 10,
            CategoryId = 1,
            Brand = "Brembo",
            OemNumber = "34116794300",
            WarrantyMonths = 24
        };
        Assert.True(Validator.TryValidateObject(valid, new ValidationContext(valid), new List<ValidationResult>(), true));

        var invalidWarranty = new CreatePartDto
        {
            Name = "Brake Pad",
            Sku = "BRK-TEST",
            Price = 49.99m,
            QuantityInStock = 10,
            CategoryId = 1,
            WarrantyMonths = 180
        };
        Assert.False(Validator.TryValidateObject(invalidWarranty, new ValidationContext(invalidWarranty), new List<ValidationResult>(), true));

        var invalidBrandLength = new UpdatePartDto
        {
            Name = "Brake Pad",
            Price = 49.99m,
            QuantityInStock = 10,
            CategoryId = 1,
            Brand = new string('B', 81)
        };
        Assert.False(Validator.TryValidateObject(invalidBrandLength, new ValidationContext(invalidBrandLength), new List<ValidationResult>(), true));
    }
}
