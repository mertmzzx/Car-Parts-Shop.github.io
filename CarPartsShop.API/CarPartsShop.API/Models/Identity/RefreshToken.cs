using System.ComponentModel.DataAnnotations;
using CarPartsShop.API.Models.Identity;

namespace CarPartsShop.API.Models
{
    public class RefreshToken
    {
        public int Id { get; set; }

        [Required]
        public string UserId { get; set; } = default!;
        public AppUser? User { get; set; }

        /// <summary>
        /// SHA-256 hex digest of the opaque refresh token. Plaintext tokens are never stored.
        /// </summary>
        [Required, MaxLength(64)]
        public string TokenHash { get; set; } = default!;

        public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

        public DateTime ExpiresAt { get; set; }

        public DateTime? RevokedAt { get; set; }

        [MaxLength(64)]
        public string? ReplacedByTokenHash { get; set; }
    }
}
