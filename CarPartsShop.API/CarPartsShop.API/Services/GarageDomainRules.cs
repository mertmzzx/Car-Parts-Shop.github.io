using CarPartsShop.API.Models;

namespace CarPartsShop.API.Services
{
    public static class GarageDomainRules
    {
        public static bool IsOwner(string? currentUserId, string? vehicleUserId)
        {
            if (string.IsNullOrEmpty(currentUserId)) return false;
            return string.Equals(currentUserId, vehicleUserId, StringComparison.Ordinal);
        }

        public static int? PickReplacementDefaultId(bool deletedWasDefault, IEnumerable<GarageVehicle> remaining)
        {
            if (!deletedWasDefault) return null;
            return remaining
                .OrderByDescending(v => v.CreatedAt)
                .ThenByDescending(v => v.Id)
                .Select(v => (int?)v.Id)
                .FirstOrDefault();
        }

        public static decimal ComputeTotalServiceCost(IEnumerable<VehicleServiceLog> logs) =>
            Math.Round(logs.Sum(l => Math.Max(0m, l.CostEur)), 2, MidpointRounding.AwayFromZero);
    }
}
