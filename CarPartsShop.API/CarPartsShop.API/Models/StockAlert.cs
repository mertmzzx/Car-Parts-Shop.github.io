using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class StockAlert
    {
        public int Id { get; set; }

        [Required]
        public int PartId { get; set; }
        public Part? Part { get; set; }

        [Required, MaxLength(200), EmailAddress]
        public string Email { get; set; } = string.Empty;

        public string? UserId { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? NotifiedAt { get; set; }
    }
}
