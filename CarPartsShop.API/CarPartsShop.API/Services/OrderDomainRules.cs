using CarPartsShop.API.DTOs.Orders;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;

namespace CarPartsShop.API.Services
{
    public sealed record AggregatedOrderItem(int PartId, int Quantity);

    public sealed record OrderEstimateResult(
        decimal Subtotal,
        decimal DiscountAmount,
        string? PromoCode,
        bool PromoValid,
        string PromoMessage,
        decimal ShippingCost,
        decimal TaxAmount,
        decimal Total,
        decimal FreeShippingThreshold,
        decimal RemainingForFreeShipping);

    public static class OrderDomainRules
    {
        public const decimal TaxRate = 0.20m;
        public const decimal FreeShippingThreshold = 150m;
        public const decimal StandardShippingFee = 9.99m;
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

        public static bool IsSupportedPaymentMethod(string paymentMethod) =>
            string.Equals(paymentMethod, "Cash", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(paymentMethod, "CashOnDelivery", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(paymentMethod, "BankTransfer", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(paymentMethod, "Card", StringComparison.OrdinalIgnoreCase) ||
            string.Equals(paymentMethod, "DemoCard", StringComparison.OrdinalIgnoreCase);

        public static bool IsDemoCardPayment(string paymentMethod) =>
            string.Equals(paymentMethod, "DemoCard", StringComparison.OrdinalIgnoreCase);

        public static string BuildDemoCardHistoryNote(string? referenceCode = null)
        {
            var code = string.IsNullOrWhiteSpace(referenceCode)
                ? Guid.NewGuid().ToString("N")[..8].ToUpperInvariant()
                : referenceCode.Trim().ToUpperInvariant();
            return $"Simulated card payment approved (ref: SIM-{code} — demo mode, no real charge).";
        }

        public static bool MatchesTrackingEmail(string? suppliedEmail, string? customerEmail)
        {
            if (string.IsNullOrWhiteSpace(suppliedEmail) || string.IsNullOrWhiteSpace(customerEmail))
                return false;

            return string.Equals(suppliedEmail.Trim(), customerEmail.Trim(), StringComparison.OrdinalIgnoreCase);
        }

        public static DateTime? EstimateDeliveryUtc(DateTime createdAt, OrderStatus status, DateTime? deliveredAt = null)
        {
            return status switch
            {
                OrderStatus.Cancelled => null,
                OrderStatus.Delivered => deliveredAt ?? createdAt.AddDays(3),
                _ => createdAt.AddDays(5)
            };
        }

        public static OrderEstimateResult CalculateEstimate(
            decimal subtotal,
            string? requestedPromoCode,
            PromoCode? promo,
            DateTime? utcNow = null)
        {
            var safeSubtotal = Math.Max(0m, Math.Round(subtotal, 2, MidpointRounding.AwayFromZero));
            decimal discountAmount = 0m;
            string? appliedCode = null;
            bool promoValid = false;
            string promoMessage = string.Empty;

            if (!string.IsNullOrWhiteSpace(requestedPromoCode))
            {
                var check = PromoDomainRules.Validate(promo, safeSubtotal, utcNow);
                promoValid = check.Valid;
                promoMessage = check.Message;
                appliedCode = check.Valid ? check.Code : PromoDomainRules.NormalizeCode(requestedPromoCode);
                discountAmount = check.Valid ? check.DiscountAmount : 0m;
            }

            var discountedSubtotal = Math.Max(0m, safeSubtotal - discountAmount);
            var shippingCost = discountedSubtotal <= 0m
                ? 0m
                : discountedSubtotal >= FreeShippingThreshold ? 0m : StandardShippingFee;
            var remainingForFreeShipping = discountedSubtotal >= FreeShippingThreshold
                ? 0m
                : Math.Round(FreeShippingThreshold - discountedSubtotal, 2, MidpointRounding.AwayFromZero);
            var taxAmount = Math.Round(discountedSubtotal * TaxRate, 2, MidpointRounding.AwayFromZero);
            var total = Math.Max(0m, Math.Round(discountedSubtotal + shippingCost + taxAmount, 2, MidpointRounding.AwayFromZero));

            return new OrderEstimateResult(
                safeSubtotal,
                discountAmount,
                appliedCode,
                promoValid,
                promoMessage,
                shippingCost,
                taxAmount,
                total,
                FreeShippingThreshold,
                remainingForFreeShipping);
        }

        public static string AnonymizeCity(string? shipCity)
        {
            if (string.IsNullOrWhiteSpace(shipCity))
                return "Bulgaria";

            // Strip anything after a comma and remove digits/symbols that could leak street or postal numbers
            var firstSegment = shipCity.Split(',')[0];
            var chars = firstSegment
                .Where(c => char.IsLetter(c) || c == ' ' || c == '-' || c == '\'')
                .ToArray();
            var cleaned = string.Join(" ", new string(chars)
                .Split(' ', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));

            return cleaned.Length < 2 ? "Bulgaria" : cleaned;
        }
    }
}
