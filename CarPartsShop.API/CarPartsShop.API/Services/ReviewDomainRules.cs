namespace CarPartsShop.API.Services
{
    public sealed record ReviewSummary(double AverageRating, int ReviewCount, Dictionary<string, int> Distribution);

    public static class ReviewDomainRules
    {
        public static ReviewSummary ComputeSummary(IEnumerable<int> ratings)
        {
            var distribution = new Dictionary<string, int>
            {
                ["1"] = 0,
                ["2"] = 0,
                ["3"] = 0,
                ["4"] = 0,
                ["5"] = 0
            };

            int count = 0;
            int sum = 0;
            foreach (var r in ratings)
            {
                if (r < 1 || r > 5) continue;
                distribution[r.ToString()]++;
                sum += r;
                count++;
            }

            var avg = count == 0 ? 0.0 : Math.Round((double)sum / count, 2);
            return new ReviewSummary(avg, count, distribution);
        }

        public static bool CanDeleteReview(bool isAdmin, string? currentUserId, string? reviewUserId)
        {
            if (isAdmin) return true;
            if (string.IsNullOrEmpty(currentUserId)) return false;
            return string.Equals(currentUserId, reviewUserId, StringComparison.Ordinal);
        }
    }
}
