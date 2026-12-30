using CarPartsShop.API.Models;

namespace CarPartsShop.API.Services
{
    public static class PartQueryHelper
    {
        public static IQueryable<Part> ApplyVehicleFilter(
            IQueryable<Part> query,
            string? make,
            string? model,
            int? year)
        {
            if (!string.IsNullOrWhiteSpace(make))
            {
                var makeLower = make.Trim().ToLower();
                query = query.Where(p => p.VehicleMake != null && p.VehicleMake.ToLower().Contains(makeLower));
            }

            if (!string.IsNullOrWhiteSpace(model))
            {
                var modelLower = model.Trim().ToLower();
                query = query.Where(p => p.VehicleModel != null && p.VehicleModel.ToLower().Contains(modelLower));
            }

            if (year.HasValue)
            {
                var y = year.Value;
                query = query.Where(p =>
                    (p.VehicleMake == null && p.VehicleModel == null && p.VehicleYearFrom == null && p.VehicleYearTo == null) ||
                    ((p.VehicleYearFrom == null || p.VehicleYearFrom <= y) &&
                     (p.VehicleYearTo == null || p.VehicleYearTo >= y)));
            }

            return query;
        }

        public static IQueryable<Part> ApplyBrandFilter(IQueryable<Part> query, string? brand)
        {
            if (string.IsNullOrWhiteSpace(brand))
                return query;

            var brandLower = brand.Trim().ToLower();
            return query.Where(p => p.Brand != null && p.Brand.ToLower() == brandLower);
        }
    }
}
