using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Promos
{
    public class ValidatePromoRequestDto
    {
        [Required, MaxLength(40)]
        public string Code { get; set; } = string.Empty;

        [Range(0, 999999999.99)]
        public decimal Subtotal { get; set; }
    }

    public class ValidatePromoResponseDto
    {
        public bool Valid { get; set; }
        public string Code { get; set; } = string.Empty;
        public int DiscountPercent { get; set; }
        public decimal DiscountAmount { get; set; }
        public decimal MinOrderAmount { get; set; }
        public string Message { get; set; } = string.Empty;
    }

    public class CreatePromoCodeDto
    {
        [Required, MaxLength(40)]
        public string Code { get; set; } = string.Empty;

        [MaxLength(200)]
        public string Description { get; set; } = string.Empty;

        [Range(1, 90)]
        public int DiscountPercent { get; set; }

        [Range(0, 999999999.99)]
        public decimal MinOrderAmount { get; set; }

        [Range(1, int.MaxValue)]
        public int? MaxUses { get; set; }

        public DateTime? ExpiresAt { get; set; }

        public bool IsActive { get; set; } = true;
    }

    public class PromoCodeDto
    {
        public int Id { get; set; }
        public string Code { get; set; } = string.Empty;
        public string Description { get; set; } = string.Empty;
        public int DiscountPercent { get; set; }
        public decimal MinOrderAmount { get; set; }
        public int? MaxUses { get; set; }
        public int TimesUsed { get; set; }
        public DateTime? ExpiresAt { get; set; }
        public bool IsActive { get; set; }
        public DateTime CreatedAt { get; set; }
    }
}
