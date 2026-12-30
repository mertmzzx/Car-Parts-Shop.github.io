using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Reviews
{
    public class CreateReviewDto
    {
        [Range(1, 5)]
        public int Rating { get; set; }

        [Required, MaxLength(120)]
        public string Title { get; set; } = string.Empty;

        [Required, MaxLength(1500)]
        public string Comment { get; set; } = string.Empty;
    }

    public class ReviewItemDto
    {
        public int Id { get; set; }
        public int PartId { get; set; }
        public string AuthorName { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Comment { get; set; } = string.Empty;
        public bool VerifiedPurchase { get; set; }
        public DateTime CreatedAt { get; set; }
        public bool IsOwner { get; set; }
    }

    public class PartReviewsResponseDto
    {
        public double AverageRating { get; set; }
        public int ReviewCount { get; set; }
        public Dictionary<string, int> Distribution { get; set; } = new();
        public List<ReviewItemDto> Items { get; set; } = new();
    }

    public class AdminReviewItemDto
    {
        public int Id { get; set; }
        public int PartId { get; set; }
        public string PartName { get; set; } = string.Empty;
        public string PartSku { get; set; } = string.Empty;
        public string AuthorName { get; set; } = string.Empty;
        public int Rating { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Comment { get; set; } = string.Empty;
        public bool VerifiedPurchase { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
