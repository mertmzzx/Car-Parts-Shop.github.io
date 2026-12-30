using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Admin
{
    public class ChangeRoleDto
    {
        [Required]
        [MaxLength(64)]
        public string Role { get; set; } = default!;
    }
}
