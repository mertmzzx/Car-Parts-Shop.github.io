namespace CarPartsShop.API.Services
{
    public sealed record MaintenanceScheduleItem(
        string Key,
        string Name,
        int IntervalKm,
        int NextDueKm,
        int KmRemaining,
        string Status,
        string Category,
        decimal EstimatedCostEur);

    public sealed record MaintenanceScheduleResult(
        int MileageKm,
        string? Make,
        bool Simulated,
        List<MaintenanceScheduleItem> Items,
        decimal TotalDueCostEur);

    public static class MaintenanceScheduleService
    {
        public const int MinMileageKm = 0;
        public const int MaxMileageKm = 1_000_000;
        public const int DefaultMileageKm = 60_000;
        public const int DueNowThresholdKm = 1_000;
        public const int UpcomingThresholdKm = 5_000;

        private sealed record IntervalDefinition(string Key, string Name, int IntervalKm, string Category, decimal CostEur);

        private static readonly IntervalDefinition[] Intervals =
        {
            new("engine-oil", "Engine Oil & Oil Filter", 15_000, "Filters", 75m),
            new("air-cabin-filters", "Air & Cabin Filters", 30_000, "Filters", 45m),
            new("brake-pads", "Brake Pads & Inspection", 40_000, "Brakes", 140m),
            new("brake-fluid-lighting", "Brake Fluid & Lighting Check", 45_000, "Lighting", 55m),
            new("spark-plugs", "Spark Plugs & Ignition", 60_000, "Engine", 120m),
            new("battery-electrical", "Battery & Electrical Load Test", 75_000, "Electrical", 160m),
            new("suspension-shocks", "Suspension & Shock Absorbers", 80_000, "Suspension", 320m)
        };

        public static MaintenanceScheduleResult BuildSchedule(int mileageKm, string? make = null)
        {
            var safeMileage = Math.Clamp(mileageKm, MinMileageKm, MaxMileageKm);
            var cleanMake = string.IsNullOrWhiteSpace(make) ? null : make.Trim();

            var items = new List<MaintenanceScheduleItem>(Intervals.Length);
            decimal totalDue = 0m;

            foreach (var def in Intervals)
            {
                int nextDueKm;
                int kmRemaining;

                if (safeMileage == 0)
                {
                    nextDueKm = def.IntervalKm;
                    kmRemaining = def.IntervalKm;
                }
                else
                {
                    var remainder = safeMileage % def.IntervalKm;
                    if (remainder == 0)
                    {
                        nextDueKm = safeMileage;
                        kmRemaining = 0;
                    }
                    else
                    {
                        kmRemaining = def.IntervalKm - remainder;
                        nextDueKm = safeMileage + kmRemaining;
                    }
                }

                var status = kmRemaining <= DueNowThresholdKm
                    ? "due_now"
                    : kmRemaining <= UpcomingThresholdKm
                        ? "upcoming"
                        : "ok";

                if (status == "due_now")
                    totalDue += def.CostEur;

                items.Add(new MaintenanceScheduleItem(
                    def.Key,
                    def.Name,
                    def.IntervalKm,
                    nextDueKm,
                    kmRemaining,
                    status,
                    def.Category,
                    def.CostEur));
            }

            return new MaintenanceScheduleResult(
                safeMileage,
                cleanMake,
                true,
                items,
                totalDue);
        }
    }
}
