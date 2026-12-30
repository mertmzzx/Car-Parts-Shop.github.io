using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave15FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Theory]
    [InlineData("new", true, "New")]
    [InlineData(" REPLIED ", true, "Replied")]
    [InlineData("Archived", true, "Archived")]
    [InlineData("Closed", false, "")]
    [InlineData("", false, "")]
    public void ContactStatus_ValidatesAndNormalizes(string input, bool expectedValid, string expectedNormalized)
    {
        var ok = ContactDomainRules.TryNormalizeStatus(input, out var normalized);
        Assert.Equal(expectedValid, ok);
        Assert.Equal(expectedNormalized, normalized);
    }

    [Fact]
    public async Task ContactController_SubmitUpdateAndDeleteWorkCorrectly()
    {
        await using var db = CreateDb(nameof(ContactController_SubmitUpdateAndDeleteWorkCorrectly));
        var controller = new ContactController(db);

        var bad = await controller.Submit(new ContactController.CreateContactMessageDto
        {
            Name = "Alex",
            Email = "bad-email",
            Subject = "Hi",
            Message = "Hello"
        }, CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(bad);

        var created = Assert.IsType<ObjectResult>(await controller.Submit(new ContactController.CreateContactMessageDto
        {
            Name = "Alex Mercer",
            Email = "  ALEX@DEMO.SHOP ",
            Subject = "Fitment question",
            Message = "Does BRK-001 fit 2016 BMW 328i?"
        }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status201Created, created.StatusCode);

        var row = await db.ContactMessages.SingleAsync();
        Assert.Equal("alex@demo.shop", row.Email);
        Assert.Equal("New", row.Status);

        var badStatus = await controller.UpdateStatus(row.Id, new ContactController.UpdateContactStatusDto { Status = "Spam" }, CancellationToken.None);
        Assert.IsType<BadRequestObjectResult>(badStatus);

        var updated = Assert.IsType<OkObjectResult>(await controller.UpdateStatus(row.Id, new ContactController.UpdateContactStatusDto { Status = "replied" }, CancellationToken.None));
        Assert.Equal(StatusCodes.Status200OK, updated.StatusCode);
        Assert.Equal("Replied", (await db.ContactMessages.SingleAsync()).Status);
        Assert.NotNull((await db.ContactMessages.SingleAsync()).UpdatedAt);

        Assert.IsType<NoContentResult>(await controller.Delete(row.Id, CancellationToken.None));
        Assert.Equal(0, await db.ContactMessages.CountAsync());
    }

    [Fact]
    public void BrandFilter_MatchesCaseInsensitivelyExact()
    {
        var parts = new[]
        {
            new Part { Id = 1, Name = "P1", Sku = "S1", Brand = "Bosch" },
            new Part { Id = 2, Name = "P2", Sku = "S2", Brand = "Bosch Pro" },
            new Part { Id = 3, Name = "P3", Sku = "S3", Brand = "Brembo" },
            new Part { Id = 4, Name = "P4", Sku = "S4", Brand = null }
        }.AsQueryable();

        var filtered = PartQueryHelper.ApplyBrandFilter(parts, "  bosch ").ToList();
        Assert.Single(filtered);
        Assert.Equal(1, filtered[0].Id);
    }

    [Fact]
    public async Task GetBrands_AggregatesAndSortsByPartCountThenName()
    {
        await using var db = CreateDb(nameof(GetBrands_AggregatesAndSortsByPartCountThenName));
        var cat = new Category { Name = "Brakes" };
        db.Categories.Add(cat);
        await db.SaveChangesAsync();

        var p1 = new Part { Name = "P1", Sku = "S1", Brand = "Bosch", QuantityInStock = 5, CategoryId = cat.Id };
        var p2 = new Part { Name = "P2", Sku = "S2", Brand = "Bosch", QuantityInStock = 0, CategoryId = cat.Id };
        var p3 = new Part { Name = "P3", Sku = "S3", Brand = "Valeo", QuantityInStock = 3, CategoryId = cat.Id };
        var p4 = new Part { Name = "P4", Sku = "S4", Brand = "Audi OE", QuantityInStock = 2, CategoryId = cat.Id };
        var p5 = new Part { Name = "P5", Sku = "S5", Brand = null, QuantityInStock = 9, CategoryId = cat.Id };
        db.Parts.AddRange(p1, p2, p3, p4, p5);
        await db.SaveChangesAsync();

        db.ProductReviews.AddRange(
            new ProductReview { PartId = p1.Id, UserId = "u1", AuthorName = "A", Rating = 5, Title = "T", Comment = "C" },
            new ProductReview { PartId = p2.Id, UserId = "u2", AuthorName = "B", Rating = 4, Title = "T", Comment = "C" });
        await db.SaveChangesAsync();

        var controller = new PartsController(db, new NoOpStorage(), new NoOpEmail(), NullLogger<PartsController>.Instance);
        var res = Assert.IsType<OkObjectResult>(await controller.GetBrands(CancellationToken.None));
        var list = ((System.Collections.IEnumerable)res.Value!).Cast<object>().ToList();

        Assert.Equal(3, list.Count);
        Assert.Equal("Bosch", list[0].GetType().GetProperty("name")!.GetValue(list[0]));
        Assert.Equal(2, list[0].GetType().GetProperty("partCount")!.GetValue(list[0]));
        Assert.Equal(1, list[0].GetType().GetProperty("inStockCount")!.GetValue(list[0]));
        Assert.Equal(4.5, list[0].GetType().GetProperty("averageRating")!.GetValue(list[0]));

        // Tie on partCount=1 sorted alphabetically: Audi OE before Valeo
        Assert.Equal("Audi OE", list[1].GetType().GetProperty("name")!.GetValue(list[1]));
        Assert.Equal("Valeo", list[2].GetType().GetProperty("name")!.GetValue(list[2]));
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
