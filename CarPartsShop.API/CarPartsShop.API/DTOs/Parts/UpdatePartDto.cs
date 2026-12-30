using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Parts
{
    public class UpdatePartDto
    {
        [Required]
        [MaxLength(150)]
        public string Name { get; set; } = null!;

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
    }
}
