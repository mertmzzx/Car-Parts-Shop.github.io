namespace CarPartsShop.API.DTOs.Admin
{
    public class RevenuePointDto
    {
        public string Date { get; set; } = string.Empty;
        public decimal Revenue { get; set; }
        public int Orders { get; set; }
    }

    public class TopPartAnalyticsDto
    {
        public int PartId { get; set; }
        public string Name { get; set; } = string.Empty;
        public string Sku { get; set; } = string.Empty;
        public int QuantitySold { get; set; }
        public decimal Revenue { get; set; }
        public string? ImageUrl { get; set; }
    }

    public class AdminAnalyticsDto
    {
        public int Days { get; set; }
        public List<RevenuePointDto> RevenueSeries { get; set; } = new();
        public List<TopPartAnalyticsDto> TopParts { get; set; } = new();
    }
}
