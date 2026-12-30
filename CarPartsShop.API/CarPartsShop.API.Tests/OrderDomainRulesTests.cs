using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Orders;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.EntityFrameworkCore;
using Xunit;

namespace CarPartsShop.API.Tests;

public class OrderDomainRulesTests
{
    private static AppDbContext CreateDb(string name)
    {
        var opts = new DbContextOptionsBuilder<AppDbContext>()
            .UseInMemoryDatabase(name)
            .Options;
        return new AppDbContext(opts);
    }

    [Fact]
    public void AggregateItems_CombinesDuplicatePartIds()
    {
        var items = new[]
        {
            new CreateOrderItemDto { PartId = 1, Quantity = 2 },
            new CreateOrderItemDto { PartId = 2, Quantity = 3 },
            new CreateOrderItemDto { PartId = 1, Quantity = 5 },
            new CreateOrderItemDto { PartId = 2, Quantity = 1 },
            new CreateOrderItemDto { PartId = 3, Quantity = 4 }
        };

        var result = OrderDomainRules.AggregateItems(items);

        Assert.Equal(3, result.Count);
        Assert.Equal(7, result.Single(x => x.PartId == 1).Quantity);
        Assert.Equal(4, result.Single(x => x.PartId == 2).Quantity);
        Assert.Equal(4, result.Single(x => x.PartId == 3).Quantity);
    }

    [Theory]
    [InlineData(OrderStatus.Pending, OrderStatus.Pending, true)]
    [InlineData(OrderStatus.Pending, OrderStatus.Processing, true)]
    [InlineData(OrderStatus.Pending, OrderStatus.Shipped, true)]
    [InlineData(OrderStatus.Pending, OrderStatus.Delivered, true)]
    [InlineData(OrderStatus.Pending, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Processing, OrderStatus.Pending, false)]
    [InlineData(OrderStatus.Processing, OrderStatus.Shipped, true)]
    [InlineData(OrderStatus.Processing, OrderStatus.Delivered, true)]
    [InlineData(OrderStatus.Processing, OrderStatus.Cancelled, true)]
    [InlineData(OrderStatus.Shipped, OrderStatus.Pending, false)]
    [InlineData(OrderStatus.Shipped, OrderStatus.Processing, false)]
    [InlineData(OrderStatus.Shipped, OrderStatus.Cancelled, false)]
    [InlineData(OrderStatus.Shipped, OrderStatus.Delivered, true)]
    [InlineData(OrderStatus.Delivered, OrderStatus.Cancelled, false)]
    [InlineData(OrderStatus.Delivered, OrderStatus.Shipped, false)]
    [InlineData(OrderStatus.Delivered, OrderStatus.Processing, false)]
    [InlineData(OrderStatus.Delivered, OrderStatus.Pending, false)]
    [InlineData(OrderStatus.Cancelled, OrderStatus.Pending, false)]
    [InlineData(OrderStatus.Cancelled, OrderStatus.Processing, false)]
    [InlineData(OrderStatus.Cancelled, OrderStatus.Shipped, false)]
    [InlineData(OrderStatus.Cancelled, OrderStatus.Delivered, false)]
    public void IsValidTransition_EnforcesStateMachine(OrderStatus current, OrderStatus next, bool expected)
    {
        Assert.Equal(expected, OrderDomainRules.IsValidTransition(current, next));
    }

    [Theory]
    [InlineData(true, "staff-1", "customer-1", true)]
    [InlineData(true, "staff-1", null, true)]
    [InlineData(false, "user-1", "user-1", true)]
    [InlineData(false, "user-1", "user-2", false)]
    [InlineData(false, null, "user-1", false)]
    [InlineData(false, "", "user-1", false)]
    [InlineData(false, "user-1", null, false)]
    public void CanAccessOrder_EnforcesOwnershipAndStaffBypass(
        bool isStaff,
        string? currentUserId,
        string? orderCustomerUserId,
        bool expected)
    {
        Assert.Equal(expected, OrderDomainRules.CanAccessOrder(isStaff, currentUserId, orderCustomerUserId));
    }

    [Fact]
    public async Task ExcludeCancelled_RemovesCancelledOrdersFromRevenueCalculation()
    {
        await using var db = CreateDb(nameof(ExcludeCancelled_RemovesCancelledOrdersFromRevenueCalculation));

        db.Orders.AddRange(
            new Order { CustomerId = 1, Total = 100.50m, Status = OrderStatus.Pending },
            new Order { CustomerId = 1, Total = 250.25m, Status = OrderStatus.Delivered },
            new Order { CustomerId = 1, Total = 50.00m, Status = OrderStatus.Processing },
            new Order { CustomerId = 1, Total = 999.99m, Status = OrderStatus.Cancelled });
        await db.SaveChangesAsync();

        var revenueFromQuery = await OrderDomainRules.ExcludeCancelled(db.Orders.AsNoTracking())
            .SumAsync(o => (decimal?)o.Total) ?? 0m;

        var allOrders = await db.Orders.AsNoTracking().ToListAsync();
        var revenueFromHelper = OrderDomainRules.CalculateNonCancelledRevenue(allOrders);

        Assert.Equal(400.75m, revenueFromQuery);
        Assert.Equal(400.75m, revenueFromHelper);
    }
}
