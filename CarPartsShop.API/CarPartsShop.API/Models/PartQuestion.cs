using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class PartQuestion
    {
        public int Id { get; set; }

        [Required]
        public int PartId { get; set; }
        public Part? Part { get; set; }

        public string? UserId { get; set; }

        [Required, MaxLength(100)]
        public string AuthorName { get; set; } = string.Empty;

        [Required, MaxLength(600)]
        public string Question { get; set; } = string.Empty;

        [MaxLength(1000)]
        public string? Answer { get; set; }

        [MaxLength(120)]
        public string? AnsweredBy { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime? AnsweredAt { get; set; }
    }
}
