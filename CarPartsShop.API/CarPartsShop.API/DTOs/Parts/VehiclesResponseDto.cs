namespace CarPartsShop.API.DTOs.Parts
{
    public class VehiclesResponseDto
    {
        public List<string> Makes { get; set; } = new();
        public Dictionary<string, List<string>> ModelsByMake { get; set; } = new();
        public int MinYear { get; set; }
        public int MaxYear { get; set; }
    }
}
