namespace CarPartsShop.API.DTOs.Parts
{
    public class PartDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = default!;
        public string Sku { get; set; } = default!;
        public string? Description { get; set; }

        public string? ImageUrl { get; set; }

        public decimal Price { get; set; }
        public int QuantityInStock { get; set; }
        public int CategoryId { get; set; }
        public string CategoryName { get; set; } = default!;

        public string? VehicleMake { get; set; }
        public string? VehicleModel { get; set; }
        public int? VehicleYearFrom { get; set; }
        public int? VehicleYearTo { get; set; }

        public string? Brand { get; set; }
        public string? OemNumber { get; set; }
        public int? WarrantyMonths { get; set; }

        public double AverageRating { get; set; }
        public int ReviewCount { get; set; }
    }
}
