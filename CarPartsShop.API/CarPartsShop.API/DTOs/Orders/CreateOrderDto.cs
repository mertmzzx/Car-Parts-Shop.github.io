using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Orders
{
    public class CreateOrderItemDto
    {
        [Range(1, int.MaxValue)]
        public int PartId { get; set; }

        [Range(1, int.MaxValue)]
        public int Quantity { get; set; }
    }

    // Address override ONLY when UseSavedAddress == false
    public class CreateOrderAddressOverrideDto
    {
        [MaxLength(100)]
        public string? FirstName { get; set; }

        [MaxLength(100)]
        public string? LastName { get; set; }

        [MaxLength(255)]
        public string? AddressLine1 { get; set; }

        [MaxLength(255)]
        public string? AddressLine2 { get; set; }

        [MaxLength(100)]
        public string? City { get; set; }

        [MaxLength(100)]
        public string? State { get; set; }

        [MaxLength(20)]
        public string? PostalCode { get; set; }

        [MaxLength(100)]
        public string? Country { get; set; }

        [MaxLength(30)]
        public string? Phone { get; set; }
    }

    public class CreateOrderDto
    {
        public List<CreateOrderItemDto> Items { get; set; } = new();

        public bool UseSavedAddress { get; set; } = true;

        // required when UseSavedAddress == false
        public CreateOrderAddressOverrideDto? ShippingAddressOverride { get; set; }

        [MaxLength(50)]
        public string ShippingMethod { get; set; } = "Standard";

        [MaxLength(50)]
        public string PaymentMethod { get; set; } = "Cash";

        [MaxLength(40)]
        public string? PromoCode { get; set; }
    }
}
