using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class PartBundle
    {
        public int Id { get; set; }

        [Required, MaxLength(120)]
        public string Name { get; set; } = string.Empty;

        [Required, MaxLength(120)]
        public string Slug { get; set; } = string.Empty;

        [MaxLength(500)]
        public string Description { get; set; } = string.Empty;

        [Range(1, 50)]
        public int DiscountPercent { get; set; }

        [MaxLength(80)]
        public string? VehicleMake { get; set; }

        [MaxLength(100)]
        public string? VehicleModel { get; set; }

        public int? VehicleYearFrom { get; set; }

        public int? VehicleYearTo { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public ICollection<PartBundleItem> Items { get; set; } = new List<PartBundleItem>();
    }

    public class PartBundleItem
    {
        public int Id { get; set; }

        [Required]
        public int BundleId { get; set; }
        public PartBundle? Bundle { get; set; }

        [Required]
        public int PartId { get; set; }
        public Part? Part { get; set; }

        [Range(1, int.MaxValue)]
        public int Quantity { get; set; } = 1;
    }
}
