    using System.ComponentModel.DataAnnotations;
    using Microsoft.EntityFrameworkCore;

    namespace CarPartsShop.API.Models
    {
        [Index(nameof(Sku), IsUnique = true)]
        public class Part
        {
            public int Id { get; set; }

            [Required, MaxLength(150)]
            public string Name { get; set; } = default!;

            [Required, MaxLength(64)]
            public string Sku { get; set; } = default!;

            [MaxLength(2000)]
            public string? Description { get; set; }

            [MaxLength(1024)]
            public string? ImageUrl { get; set; }

            [Precision(18, 2)]
            public decimal Price { get; set; }

            [Range(0, int.MaxValue)]
            public int QuantityInStock { get; set; }


            // Vehicle compatibility (nullable = universal fit)
            [MaxLength(80)]
            public string? VehicleMake { get; set; }

            [MaxLength(100)]
            public string? VehicleModel { get; set; }

            public int? VehicleYearFrom { get; set; }

            public int? VehicleYearTo { get; set; }

            // Product specifications
            [MaxLength(80)]
            public string? Brand { get; set; }

            [MaxLength(80)]
            public string? OemNumber { get; set; }

            [Range(0, 120)]
            public int? WarrantyMonths { get; set; }

            // FK
            [Required]
            public int CategoryId { get; set; }
            public Category? Category { get; set; }

            public ICollection<ProductReview> Reviews { get; set; } = new List<ProductReview>();
        }
    }
