using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Bundles
{
    public class BundleItemDto
    {
        public int PartId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Sku { get; set; } = string.Empty;
        public string? Brand { get; set; }
        public string? CategoryName { get; set; }
        public decimal Price { get; set; }
        public int QuantityInStock { get; set; }
        public string? ImageUrl { get; set; }
        public int Quantity { get; set; }
    }

    public class BundleDto
    {
        public int Id { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Slug { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public int DiscountPercent { get; set; }
        public string? VehicleMake { get; set; }
        public string? VehicleModel { get; set; }
        public int? VehicleYearFrom { get; set; }
        public int? VehicleYearTo { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
        public decimal OriginalTotal { get; set; }
        public decimal DiscountAmount { get; set; }
        public decimal BundlePrice { get; set; }
        public int TotalItems { get; set; }
        public List<BundleItemDto> Items { get; set; } = new();
    }

    public class CreateBundleItemDto
    {
        [Range(1, int.MaxValue)]
        public int PartId { get; set; }

        [Range(1, 100)]
        public int Quantity { get; set; } = 1;
    }

    public class CreateBundleDto
    {
        [Required, MaxLength(120)]
        public string Name { get; set; } = string.Empty;

        [MaxLength(120)]
        public string? Slug { get; set; }

        [MaxLength(500)]
        public string Description { get; set; } = string.Empty;

        [Range(1, 50)]
        public int DiscountPercent { get; set; }

        [MaxLength(80)]
        public string? VehicleMake { get; set; }

        [MaxLength(100)]
        public string? VehicleModel { get; set; }

        [Range(1900, 2100)]
        public int? VehicleYearFrom { get; set; }

        [Range(1900, 2100)]
        public int? VehicleYearTo { get; set; }

        public bool IsActive { get; set; } = true;

        public List<CreateBundleItemDto> Items { get; set; } = new();
    }
}
