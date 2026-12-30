using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.DTOs.Auth
{
    public sealed class RegisterDto
    {
        [Required]
        [MaxLength(50)]
        public string FirstName { get; set; } = default!;

        [Required]
        [MaxLength(50)]
        public string LastName { get; set; } = default!;

        [Required]
        [EmailAddress]
        [MaxLength(255)]
        public string Email { get; set; } = default!;

        [Required]
        [MinLength(8)]
        [MaxLength(128)]
        public string Password { get; set; } = default!;

        [MaxLength(128)]
        public string? ConfirmPassword { get; set; }
    }
}
