using System.ComponentModel.DataAnnotations;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Models
{
    public class PromoCode
    {
        public int Id { get; set; }

        [Required, MaxLength(40)]
        public string Code { get; set; } = string.Empty;

        [MaxLength(200)]
        public string Description { get; set; } = string.Empty;

        [Range(1, 90)]
        public int DiscountPercent { get; set; }

        [Precision(18, 2)]
        public decimal MinOrderAmount { get; set; }

        public int? MaxUses { get; set; }

        public int TimesUsed { get; set; }

        public DateTime? ExpiresAt { get; set; }

        public bool IsActive { get; set; } = true;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    }
}
