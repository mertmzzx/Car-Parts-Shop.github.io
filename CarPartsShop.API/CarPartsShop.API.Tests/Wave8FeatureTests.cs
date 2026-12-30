using CarPartsShop.API.Controllers;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Admin;
using CarPartsShop.API.DTOs.Bundles;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using Xunit;

namespace CarPartsShop.API.Tests;

public class Wave8FeatureTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    private static (UserManager<AppUser> UserMgr, RoleManager<AppRole> RoleMgr) CreateIdentityManagers(AppDbContext db)
    {
        var userStore = new UserStore<AppUser, AppRole, AppDbContext>(db);
        var roleStore = new RoleStore<AppRole, AppDbContext>(db);

        var userMgr = new UserManager<AppUser>(
            userStore,
            Options.Create(new IdentityOptions()),
            new PasswordHasher<AppUser>(),
            Array.Empty<IUserValidator<AppUser>>(),
            Array.Empty<IPasswordValidator<AppUser>>(),
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            services: null!,
            NullLogger<UserManager<AppUser>>.Instance);

        var roleMgr = new RoleManager<AppRole>(
            roleStore,
            Array.Empty<IRoleValidator<AppRole>>(),
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            NullLogger<RoleManager<AppRole>>.Instance);

        return (userMgr, roleMgr);
    }

    [Fact]
    public async Task BundlesController_IncludesCategoryNameOnItems()
    {
        await using var db = CreateDb(nameof(BundlesController_IncludesCategoryNameOnItems));
        var brakes = new Category { Name = "Brakes" };
        var filters = new Category { Name = "Filters" };
        db.Categories.AddRange(brakes, filters);
        await db.SaveChangesAsync();

        var pad = new Part { Name = "Brake Pad", Sku = "BRK-W8", Brand = "Brembo", Price = 50m, QuantityInStock = 12, CategoryId = brakes.Id };
        var filter = new Part { Name = "Oil Filter", Sku = "FLT-W8", Brand = "Mann-Filter", Price = 15m, QuantityInStock = 30, CategoryId = filters.Id };
        db.Parts.AddRange(pad, filter);
        await db.SaveChangesAsync();

        var bundle = new PartBundle
        {
            Name = "Wave 8 Kit",
            Slug = "wave-8-kit",
            Description = "Test bundle",
            DiscountPercent = 10,
            IsActive = true,
            Items = new List<PartBundleItem>
            {
                new() { PartId = pad.Id, Quantity = 1 },
                new() { PartId = filter.Id, Quantity = 2 }
            }
        };
        db.PartBundles.Add(bundle);
        await db.SaveChangesAsync();

        var controller = new BundlesController(db);

        var listResult = await controller.GetActiveBundles(CancellationToken.None);
        var listOk = Assert.IsType<OkObjectResult>(listResult.Result);
        var bundles = Assert.IsType<List<BundleDto>>(listOk.Value);
        Assert.Single(bundles);
        Assert.Equal("Brakes", bundles[0].Items.Single(i => i.Sku == "BRK-W8").CategoryName);
        Assert.Equal("Filters", bundles[0].Items.Single(i => i.Sku == "FLT-W8").CategoryName);

        var singleResult = await controller.GetBundleById(bundle.Id, CancellationToken.None);
        var singleOk = Assert.IsType<OkObjectResult>(singleResult.Result);
        var single = Assert.IsType<BundleDto>(singleOk.Value);
        Assert.Equal("Brakes", single.Items.Single(i => i.Sku == "BRK-W8").CategoryName);
    }

    [Fact]
    public async Task AdminStats_UsesDefaultThreshold10_AndRespectsCustomThreshold()
    {
        await using var db = CreateDb(nameof(AdminStats_UsesDefaultThreshold10_AndRespectsCustomThreshold));
        db.Parts.AddRange(
            new Part { Name = "P1", Sku = "S1", QuantityInStock = 3, CategoryId = 1 },
            new Part { Name = "P2", Sku = "S2", QuantityInStock = 10, CategoryId = 1 },
            new Part { Name = "P3", Sku = "S3", QuantityInStock = 15, CategoryId = 1 },
            new Part { Name = "P4", Sku = "S4", QuantityInStock = 25, CategoryId = 1 });
        db.Orders.AddRange(
            new Order { CustomerId = 1, Total = 100m, Status = OrderStatus.Processing },
            new Order { CustomerId = 1, Total = 50m, Status = OrderStatus.Cancelled });
        await db.SaveChangesAsync();

        var (userMgr, roleMgr) = CreateIdentityManagers(db);
        var controller = new AdminUsersController(userMgr, roleMgr, db, NullLogger<AdminUsersController>.Instance);

        var defaultRes = await controller.GetStats(ct: CancellationToken.None);
        var defaultOk = Assert.IsType<OkObjectResult>(defaultRes.Result);
        var defaultStats = Assert.IsType<AdminStatsDto>(defaultOk.Value);
        Assert.Equal(10, defaultStats.LowStockThreshold);
        Assert.Equal(2, defaultStats.LowStockCount); // qty 3 and qty 10
        Assert.Equal(100m, defaultStats.TotalRevenue); // Processing included, Cancelled excluded
        Assert.Equal(1, defaultStats.CancelledOrders);

        var customRes = await controller.GetStats(lowStockThreshold: 5, ct: CancellationToken.None);
        var customOk = Assert.IsType<OkObjectResult>(customRes.Result);
        var customStats = Assert.IsType<AdminStatsDto>(customOk.Value);
        Assert.Equal(5, customStats.LowStockThreshold);
        Assert.Equal(1, customStats.LowStockCount); // only qty 3

        var negRes = await controller.GetStats(lowStockThreshold: -3, ct: CancellationToken.None);
        var negOk = Assert.IsType<OkObjectResult>(negRes.Result);
        var negStats = Assert.IsType<AdminStatsDto>(negOk.Value);
        Assert.Equal(10, negStats.LowStockThreshold); // negative falls back to default 10
    }

    [Fact]
    public void OrderDomainRules_HandlesProcessingStatusConsistently()
    {
        Assert.True(OrderDomainRules.IsValidTransition(OrderStatus.Pending, OrderStatus.Processing));
        Assert.True(OrderDomainRules.IsValidTransition(OrderStatus.Processing, OrderStatus.Processing));
        Assert.True(OrderDomainRules.IsValidTransition(OrderStatus.Processing, OrderStatus.Shipped));
        Assert.True(OrderDomainRules.IsValidTransition(OrderStatus.Processing, OrderStatus.Delivered));
        Assert.True(OrderDomainRules.IsValidTransition(OrderStatus.Processing, OrderStatus.Cancelled));
        Assert.False(OrderDomainRules.IsValidTransition(OrderStatus.Processing, OrderStatus.Pending));
        Assert.False(OrderDomainRules.IsValidTransition(OrderStatus.Shipped, OrderStatus.Processing));

        var created = new DateTime(2026, 12, 20, 8, 0, 0, DateTimeKind.Utc);
        Assert.Equal(created.AddDays(5), OrderDomainRules.EstimateDeliveryUtc(created, OrderStatus.Processing));
        Assert.False(ReturnDomainRules.IsOrderEligibleForReturn(OrderStatus.Processing));
    }
}
