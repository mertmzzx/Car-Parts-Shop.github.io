using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Parts
{
    public class CreatePartDto
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = null!;

        [Required]
        [MaxLength(64)]
        public string Sku { get; set; } = null!;

        [MaxLength(2000)]
        public string? Description { get; set; }

        [MaxLength(1024)]
        public string? ImageUrl { get; set; }

        [Range(0, 999999999.99)]
        public decimal Price { get; set; }

        [Range(0, int.MaxValue)]
        public int QuantityInStock { get; set; }

        [Range(1, int.MaxValue)]
        public int CategoryId { get; set; }

        [MaxLength(80)]
        public string? VehicleMake { get; set; }

        [MaxLength(100)]
        public string? VehicleModel { get; set; }

        [Range(1900, 2100)]
        public int? VehicleYearFrom { get; set; }

        [Range(1900, 2100)]
        public int? VehicleYearTo { get; set; }

        [MaxLength(80)]
        public string? Brand { get; set; }

        [MaxLength(80)]
        public string? OemNumber { get; set; }

        [Range(0, 120)]
        public int? WarrantyMonths { get; set; }
    }
}
