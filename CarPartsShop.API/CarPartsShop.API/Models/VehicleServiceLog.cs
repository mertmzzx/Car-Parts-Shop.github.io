using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Models
{
    public class VehicleServiceLog
    {
        public int Id { get; set; }

        [Required]
        public int VehicleId { get; set; }
        public GarageVehicle? Vehicle { get; set; }

        [Required]
        public string UserId { get; set; } = string.Empty;

        public DateTime ServiceDate { get; set; } = DateTime.UtcNow;

        [Range(0, 2_000_000)]
        public int MileageKm { get; set; }

        [Required, MaxLength(120)]
        public string Title { get; set; } = string.Empty;

        [MaxLength(60)]
        public string? Category { get; set; }

        [Precision(18, 2)]
        public decimal CostEur { get; set; }

        [MaxLength(600)]
        public string? Notes { get; set; }

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
