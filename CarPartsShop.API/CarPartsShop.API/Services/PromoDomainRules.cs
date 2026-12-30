using CarPartsShop.API.DTOs.Promos;
using CarPartsShop.API.Models;

namespace CarPartsShop.API.Services
{
    public static class PromoDomainRules
    {
        public static string NormalizeCode(string? code) =>
            string.IsNullOrWhiteSpace(code) ? string.Empty : code.Trim().ToUpperInvariant();

        public static ValidatePromoResponseDto Validate(PromoCode? promo, decimal subtotal, DateTime? utcNow = null)
        {
            var now = utcNow ?? DateTime.UtcNow;

            if (promo == null)
            {
                return new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = string.Empty,
                    Message = "Promo code not found."
                };
            }

            if (!promo.IsActive)
            {
                return new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = promo.Code,
                    DiscountPercent = promo.DiscountPercent,
                    MinOrderAmount = promo.MinOrderAmount,
                    Message = "This promo code is inactive."
                };
            }

            if (promo.ExpiresAt.HasValue && promo.ExpiresAt.Value <= now)
            {
                return new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = promo.Code,
                    DiscountPercent = promo.DiscountPercent,
                    MinOrderAmount = promo.MinOrderAmount,
                    Message = "This promo code has expired."
                };
            }

            if (promo.MaxUses.HasValue && promo.TimesUsed >= promo.MaxUses.Value)
            {
                return new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = promo.Code,
                    DiscountPercent = promo.DiscountPercent,
                    MinOrderAmount = promo.MinOrderAmount,
                    Message = "This promo code has reached its usage limit."
                };
            }

            if (subtotal < promo.MinOrderAmount)
            {
                return new ValidatePromoResponseDto
                {
                    Valid = false,
                    Code = promo.Code,
                    DiscountPercent = promo.DiscountPercent,
                    MinOrderAmount = promo.MinOrderAmount,
                    Message = $"Minimum order amount of ${promo.MinOrderAmount:0.00} is required."
                };
            }

            var safeSubtotal = Math.Max(0m, subtotal);
            var discount = Math.Round(safeSubtotal * promo.DiscountPercent / 100m, 2, MidpointRounding.AwayFromZero);
            discount = Math.Min(discount, safeSubtotal);

            return new ValidatePromoResponseDto
            {
                Valid = true,
                Code = promo.Code,
                DiscountPercent = promo.DiscountPercent,
                DiscountAmount = discount,
                MinOrderAmount = promo.MinOrderAmount,
                Message = $"{promo.DiscountPercent}% discount applied."
            };
        }
    }
}
