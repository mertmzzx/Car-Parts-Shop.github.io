using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Parts
{
    public class CreateStockAlertDto
    {
        [Required, MaxLength(200), EmailAddress]
        public string Email { get; set; } = string.Empty;
    }

    public class StockAlertItemDto
    {
        public int Id { get; set; }
        public int PartId { get; set; }
        public string PartName { get; set; } = string.Empty;
        public string PartSku { get; set; } = string.Empty;
        public int QuantityInStock { get; set; }
        public string Email { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
        public DateTime? NotifiedAt { get; set; }
    }

    public class CatalogStatsDto
    {
        public int TotalParts { get; set; }
        public int InStockParts { get; set; }
        public int TotalCategories { get; set; }
        public int TotalBrands { get; set; }
        public int TotalBundles { get; set; }
        public int TotalReviews { get; set; }
    }
}
