using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Users
{
    public class AddressDto
    {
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
}
