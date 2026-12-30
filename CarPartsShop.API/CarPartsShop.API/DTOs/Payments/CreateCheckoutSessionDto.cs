using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Payments
{
    public class CreateCheckoutSessionDto
    {
        [Range(1, int.MaxValue)]
        public int OrderId { get; set; }

        [MaxLength(1024)]
        public string? SuccessUrl { get; set; }

        [MaxLength(1024)]
        public string? CancelUrl { get; set; }
    }
}
