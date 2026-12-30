namespace CarPartsShop.API.DTOs.Parts
{
    /// <summary>
    /// Strictly anonymized storefront social-proof item. Never contains PII.
    /// </summary>
    public sealed class RecentActivityItemDto
    {
        public string City { get; set; } = "Bulgaria";
        public int PartId { get; set; }
        public string PartName { get; set; } = string.Empty;
        public string CategoryName { get; set; } = string.Empty;
        public string PartSku { get; set; } = string.Empty;
        public DateTime CreatedAt { get; set; }
    }
}
