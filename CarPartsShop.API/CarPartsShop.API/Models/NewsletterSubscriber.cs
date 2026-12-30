using System.ComponentModel.DataAnnotations;

namespace CarPartsShop.API.Models
{
    public class NewsletterSubscriber
    {
        public int Id { get; set; }

        [Required, MaxLength(200), EmailAddress]
        public string Email { get; set; } = string.Empty;

        public DateTime SubscribedAt { get; set; } = DateTime.UtcNow;
    }
}
