using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Garage
{
    public class GarageVehicleDto
    {
        public int Id { get; set; }
        public string Nickname { get; set; } = string.Empty;
        public string Make { get; set; } = string.Empty;
        public string Model { get; set; } = string.Empty;
        public int Year { get; set; }
        public string? Engine { get; set; }
        public string? Vin { get; set; }
        public bool IsDefault { get; set; }
        public DateTime CreatedAt { get; set; }
    }

    public class UpsertGarageVehicleDto
    {
        [Required, MaxLength(80)]
        public string Nickname { get; set; } = string.Empty;

        [Required, MaxLength(80)]
        public string Make { get; set; } = string.Empty;

        [Required, MaxLength(100)]
        public string Model { get; set; } = string.Empty;

        [Range(1950, 2030)]
        public int Year { get; set; }

        [MaxLength(80)]
        public string? Engine { get; set; }

        [MaxLength(17)]
        public string? Vin { get; set; }

        public bool IsDefault { get; set; }
    }

    public class CreateVehicleServiceLogDto
    {
        public DateTime? ServiceDate { get; set; }

        [Range(0, 2_000_000)]
        public int MileageKm { get; set; }

        [Required, MaxLength(120)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(60)]
        public string? Category { get; set; }

        [Range(0, 999999.99)]
        public decimal CostEur { get; set; }

        [MaxLength(600)]
        public string? Notes { get; set; }
    }

    public class VehicleServiceLogDto
    {
        public int Id { get; set; }
        public int VehicleId { get; set; }
        public DateTime ServiceDate { get; set; }
        public int MileageKm { get; set; }
        public string Title { get; set; } = string.Empty;
        public string? Category { get; set; }
        public decimal CostEur { get; set; }
        public string? Notes { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
