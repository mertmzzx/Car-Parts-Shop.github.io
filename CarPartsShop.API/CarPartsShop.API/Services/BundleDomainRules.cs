using System.Text.RegularExpressions;

namespace CarPartsShop.API.Services
{
    public sealed record BundlePricing(decimal OriginalTotal, decimal DiscountAmount, decimal BundlePrice, int TotalItems);

    public static partial class BundleDomainRules
    {
        public static BundlePricing ComputePricing(IEnumerable<(decimal Price, int Quantity)> items, int discountPercent)
        {
            var safeDiscount = Math.Clamp(discountPercent, 0, 50);
            decimal originalTotal = 0m;
            int totalItems = 0;

            foreach (var (price, qty) in items)
            {
                if (qty <= 0) continue;
                originalTotal += Math.Max(0m, price) * qty;
                totalItems += qty;
            }

            originalTotal = Math.Round(originalTotal, 2, MidpointRounding.AwayFromZero);
            var discountAmount = Math.Round(originalTotal * safeDiscount / 100m, 2, MidpointRounding.AwayFromZero);
            var bundlePrice = Math.Max(0m, Math.Round(originalTotal - discountAmount, 2, MidpointRounding.AwayFromZero));

            return new BundlePricing(originalTotal, discountAmount, bundlePrice, totalItems);
        }

        public static string Slugify(string input)
        {
            if (string.IsNullOrWhiteSpace(input)) return string.Empty;
            var lower = input.Trim().ToLowerInvariant();
            var slug = NonAlphaNumRegex().Replace(lower, "-").Trim('-');
            return slug.Length > 120 ? slug[..120].TrimEnd('-') : slug;
        }

        [GeneratedRegex("[^a-z0-9]+")]
        private static partial Regex NonAlphaNumRegex();
    }
}
