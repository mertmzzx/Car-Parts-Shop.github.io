using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class WishlistItem
    {
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; } = default!;

        [Required]
        public int PartId { get; set; }
        public Part? Part { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
