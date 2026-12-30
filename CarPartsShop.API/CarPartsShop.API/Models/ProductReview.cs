using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class ProductReview
    {
        public int Id { get; set; }

        [Required]
        public int PartId { get; set; }
        public Part? Part { get; set; }

        [Required]
        public string UserId { get; set; } = default!;

        [Required, MaxLength(120)]
        public string AuthorName { get; set; } = default!;

        [Range(1, 5)]
        public int Rating { get; set; }

        [Required, MaxLength(120)]
        public string Title { get; set; } = default!;

        [Required, MaxLength(1500)]
        public string Comment { get; set; } = default!;

        public bool VerifiedPurchase { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
