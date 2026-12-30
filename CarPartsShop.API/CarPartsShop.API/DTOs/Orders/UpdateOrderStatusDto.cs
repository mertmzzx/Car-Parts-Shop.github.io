using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Orders
{
    public class UpdateOrderStatusDto
    {
        [Required]
        [MaxLength(32)]
        public string Status { get; set; } = default!;
    }
}
