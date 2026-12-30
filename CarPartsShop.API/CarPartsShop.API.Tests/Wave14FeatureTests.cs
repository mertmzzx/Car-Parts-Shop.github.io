using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Parts;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave14FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    private static List<PartDto> SampleCatalog() =>
        Enumerable.Range(1, 12)
            .Select(i => new PartDto
            {
                Id = i,
                Name = $"Part {i}",
                Sku = $"SKU-{i:00}",
                Price = 20m + i * 10m,
                QuantityInStock = i == 12 ? 0 : 15, // Part 12 is out of stock
                CategoryId = 1,
                CategoryName = "Brakes"
            })
            .ToList();

    [Fact]
    public void DailyDeals_IsDeterministicForSameDate_AndExcludesOutOfStock()
    {
        var catalog = SampleCatalog();
        var day1 = new DateTime(2026, 12, 30, 11, 0, 0, DateTimeKind.Utc);
        var day1Later = new DateTime(2026, 12, 30, 23, 30, 0, DateTimeKind.Utc);

        var runA = DealDomainRules.SelectDailyDeals(catalog, 4, day1);
        var runB = DealDomainRules.SelectDailyDeals(catalog.AsEnumerable().Reverse(), 4, day1Later);

        Assert.Equal(4, runA.Count);
        Assert.Equal(runA.Select(d => d.Part.Id), runB.Select(d => d.Part.Id));
        Assert.Equal(runA.Select(d => d.DealDiscountPercent), runB.Select(d => d.DealDiscountPercent));
        Assert.All(runA, d =>
        {
            Assert.True(d.Part.QuantityInStock > 0);
            Assert.Contains(d.DealDiscountPercent, new[] { 10, 15, 20, 25 });
            Assert.True(d.DealPrice < d.OriginalPrice);
            Assert.Equal(new DateTime(2026, 12, 31, 0, 0, 0, DateTimeKind.Utc), d.ExpiresAtUtc);
        });
    }

    [Fact]
    public void DailyDeals_RotatesOnDifferentDate_AndClampsLimit()
    {
        var catalog = SampleCatalog();
        var day1 = new DateTime(2026, 12, 30, 10, 0, 0, DateTimeKind.Utc);
        var day2 = new DateTime(2026, 12, 31, 10, 0, 0, DateTimeKind.Utc);

        var d1 = DealDomainRules.SelectDailyDeals(catalog, 4, day1);
        var d2 = DealDomainRules.SelectDailyDeals(catalog, 4, day2);

        Assert.NotEqual(d1.Select(x => x.Part.Id), d2.Select(x => x.Part.Id));

        Assert.Single(DealDomainRules.SelectDailyDeals(catalog, 0, day1));
        Assert.Equal(8, DealDomainRules.SelectDailyDeals(catalog, 50, day1).Count);
    }

    [Fact]
    public async Task NewsletterSubscribe_NormalizesValidatesAndIsIdempotent()
    {
        await using var db = CreateDb(nameof(NewsletterSubscribe_NormalizesValidatesAndIsIdempotent));
        var controller = new NewsletterController(db);

        var bad = await controller.Subscribe(new NewsletterController.SubscribeNewsletterDto { Email = "not-an-email" }, CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(bad);

        var first = Assert.IsType<ObjectResult>(await controller.Subscribe(
            new NewsletterController.SubscribeNewsletterDto { Email = "  Fan@Demo.Shop " }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status201Created, first.StatusCode);

        var duplicate = Assert.IsType<OkObjectResult>(await controller.Subscribe(
            new NewsletterController.SubscribeNewsletterDto { Email = "fan@demo.shop" }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status200OK, duplicate.StatusCode);

        Assert.Equal(1, await db.NewsletterSubscribers.CountAsync());
        Assert.Equal("fan@demo.shop", (await db.NewsletterSubscribers.SingleAsync()).Email);
    }
}
