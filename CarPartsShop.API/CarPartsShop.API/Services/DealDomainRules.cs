using CarPartsShop.API.DTOs.Parts;

namespace CarPartsShop.API.Services
{
    public sealed class DailyDealDto
    {
        public PartDto Part { get; set; } = default!;
        public int DealDiscountPercent { get; set; }
        public decimal DealPrice { get; set; }
        public decimal OriginalPrice { get; set; }
        public DateTime ExpiresAtUtc { get; set; }
    }

    public static class DealDomainRules
    {
        private static readonly int[] DiscountOptions = { 10, 15, 20, 25 };

        public static List<DailyDealDto> SelectDailyDeals(
            IEnumerable<PartDto> inStockParts,
            int limit,
            DateTime utcNow)
        {
            var safeLimit = Math.Clamp(limit, 1, 8);
            var utcDate = utcNow.Kind == DateTimeKind.Utc
                ? utcNow.Date
                : DateTime.SpecifyKind(utcNow.ToUniversalTime().Date, DateTimeKind.Utc);
            var expiresAtUtc = utcDate.AddDays(1);
            var seed = utcDate.Year * 10000 + utcDate.Month * 100 + utcDate.Day;

            // Sort by Id first so deterministic shuffle never depends on database return order
            var candidates = inStockParts
                .Where(p => p.QuantityInStock > 0 && p.Price > 0m)
                .OrderBy(p => p.Id)
                .ToList();

            var rng = new Random(seed);
            var shuffled = candidates
                .Select(p => (Part: p, SortKey: rng.Next()))
                .OrderBy(x => x.SortKey)
                .ThenBy(x => x.Part.Id)
                .Take(safeLimit)
                .ToList();

            var results = new List<DailyDealDto>(shuffled.Count);
            foreach (var item in shuffled)
            {
                var discountPct = DiscountOptions[rng.Next(DiscountOptions.Length)];
                var original = Math.Round(item.Part.Price, 2, MidpointRounding.AwayFromZero);
                var dealPrice = Math.Round(original * (100 - discountPct) / 100m, 2, MidpointRounding.AwayFromZero);

                results.Add(new DailyDealDto
                {
                    Part = item.Part,
                    DealDiscountPercent = discountPct,
                    DealPrice = dealPrice,
                    OriginalPrice = original,
                    ExpiresAtUtc = expiresAtUtc
                });
            }

            return results;
        }
    }
}
