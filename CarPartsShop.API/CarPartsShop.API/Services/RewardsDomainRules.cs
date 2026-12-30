namespace CarPartsShop.API.Services
{
    public sealed record RewardsSummary(
        int Points,
        decimal TotalSpent,
        int OrderCount,
        string Tier,
        string? NextTier,
        int PointsToNextTier,
        int ProgressPercent);

    public static class RewardsDomainRules
    {
        public static RewardsSummary Compute(decimal totalSpent, int orderCount)
        {
            var safeSpent = Math.Max(0m, Math.Round(totalSpent, 2, MidpointRounding.AwayFromZero));
            var safeCount = Math.Max(0, orderCount);
            var points = (int)Math.Floor(safeSpent);

            if (points >= 1000)
            {
                return new RewardsSummary(points, safeSpent, safeCount, "Platinum", null, 0, 100);
            }

            if (points >= 500)
            {
                var remaining = 1000 - points;
                var pct = (int)Math.Round((points - 500) / 500.0 * 100.0, MidpointRounding.AwayFromZero);
                return new RewardsSummary(points, safeSpent, safeCount, "Gold", "Platinum", remaining, Math.Clamp(pct, 0, 100));
            }

            if (points >= 200)
            {
                var remaining = 500 - points;
                var pct = (int)Math.Round((points - 200) / 300.0 * 100.0, MidpointRounding.AwayFromZero);
                return new RewardsSummary(points, safeSpent, safeCount, "Silver", "Gold", remaining, Math.Clamp(pct, 0, 100));
            }

            var toSilver = 200 - points;
            var bronzePct = (int)Math.Round(points / 200.0 * 100.0, MidpointRounding.AwayFromZero);
            return new RewardsSummary(points, safeSpent, safeCount, "Bronze", "Silver", toSilver, Math.Clamp(bronzePct, 0, 100));
        }
    }
}
