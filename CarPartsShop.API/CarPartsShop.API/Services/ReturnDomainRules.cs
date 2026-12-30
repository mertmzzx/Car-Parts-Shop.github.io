using CarPartsShop.API.Enums;

namespace CarPartsShop.API.Services
{
    public static class ReturnDomainRules
    {
        public const string Pending = "Pending";
        public const string Approved = "Approved";
        public const string Rejected = "Rejected";
        public const string Refunded = "Refunded";

        public static bool IsOrderEligibleForReturn(OrderStatus orderStatus) =>
            orderStatus is OrderStatus.Shipped or OrderStatus.Delivered;

        public static bool HasActiveReturn(IEnumerable<string> existingStatuses) =>
            existingStatuses.Any(s =>
                string.Equals(s, Pending, StringComparison.OrdinalIgnoreCase) ||
                string.Equals(s, Approved, StringComparison.OrdinalIgnoreCase));

        public static bool TryNormalizeAdminStatus(string? rawStatus, out string normalized)
        {
            normalized = string.Empty;
            if (string.IsNullOrWhiteSpace(rawStatus)) return false;

            switch (rawStatus.Trim().ToLowerInvariant())
            {
                case "approved":
                    normalized = Approved;
                    return true;
                case "rejected":
                    normalized = Rejected;
                    return true;
                case "refunded":
                    normalized = Refunded;
                    return true;
                default:
                    return false;
            }
        }

        public static bool CanTransition(string currentStatus, string targetStatus)
        {
            if (string.Equals(currentStatus, targetStatus, StringComparison.OrdinalIgnoreCase))
                return false;

            return currentStatus switch
            {
                Pending => targetStatus is Approved or Rejected or Refunded,
                Approved => targetStatus is Refunded or Rejected,
                Rejected => false,
                Refunded => false,
                _ => false
            };
        }
    }
}
