using CarPartsShop.API.DTOs.Orders;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;

namespace CarPartsShop.API.Services
{
    public sealed record AggregatedOrderItem(int PartId, int Quantity);

    public static class OrderDomainRules
    {
        public static bool IsValidTransition(OrderStatus current, OrderStatus next)
        {
            if (current == next) return true;

            return current switch
            {
                OrderStatus.Pending => next is OrderStatus.Processing or OrderStatus.Shipped or OrderStatus.Delivered or OrderStatus.Cancelled,
                OrderStatus.Processing => next is OrderStatus.Shipped or OrderStatus.Delivered or OrderStatus.Cancelled,
                OrderStatus.Shipped => next is OrderStatus.Delivered,
                OrderStatus.Delivered => false,
                OrderStatus.Cancelled => false,
                _ => false
            };
        }

        public static List<AggregatedOrderItem> AggregateItems(IEnumerable<CreateOrderItemDto> items)
        {
            return items
                .GroupBy(i => i.PartId)
                .Select(g => new AggregatedOrderItem(g.Key, g.Sum(x => x.Quantity)))
                .ToList();
        }

        public static bool CanAccessOrder(bool isStaff, string? currentUserId, string? orderCustomerUserId)
        {
            if (isStaff) return true;
            if (string.IsNullOrEmpty(currentUserId)) return false;
            return string.Equals(currentUserId, orderCustomerUserId, StringComparison.Ordinal);
        }

        public static IQueryable<Order> ExcludeCancelled(IQueryable<Order> orders) =>
            orders.Where(o => o.Status != OrderStatus.Cancelled);

        public static decimal CalculateNonCancelledRevenue(IEnumerable<Order> orders) =>
            Math.Round(orders.Where(o => o.Status != OrderStatus.Cancelled).Sum(o => o.Total), 2);
    }
}
