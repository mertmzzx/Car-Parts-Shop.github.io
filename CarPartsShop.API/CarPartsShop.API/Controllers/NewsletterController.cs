using System.ComponentModel.DataAnnotations;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class NewsletterController : ControllerBase
    {
        private readonly AppDbContext _db;

        public NewsletterController(AppDbContext db)
        {
            _db = db;
        }

        public sealed class SubscribeNewsletterDto
        {
            [Required, MaxLength(200), EmailAddress]
            public string Email { get; set; } = string.Empty;
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("api/newsletter/subscribe")]
        public async Task<IActionResult> Subscribe([FromBody] SubscribeNewsletterDto dto, CancellationToken ct)
        {
            var normalized = StockAlertDomainRules.NormalizeEmail(dto.Email);
            if (!StockAlertDomainRules.IsValidEmail(normalized))
                return BadRequest(new { message = "A valid email address is required." });

            var existing = await _db.NewsletterSubscribers
                .AsNoTracking()
                .AnyAsync(s => s.Email == normalized, ct);

            if (existing)
                return Ok(new { email = normalized, subscribed = true });

            _db.NewsletterSubscribers.Add(new NewsletterSubscriber
            {
                Email = normalized,
                SubscribedAt = DateTime.UtcNow
            });

            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                return Ok(new { email = normalized, subscribed = true });
            }

            return StatusCode(StatusCodes.Status201Created, new { email = normalized, subscribed = true });
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/newsletter")]
        public async Task<IActionResult> GetSubscribers(CancellationToken ct)
        {
            var items = await _db.NewsletterSubscribers
                .AsNoTracking()
                .OrderByDescending(s => s.SubscribedAt)
                .Select(s => new
                {
                    id = s.Id,
                    email = s.Email,
                    subscribedAt = s.SubscribedAt
                })
                .ToListAsync(ct);

            return Ok(new { count = items.Count, items });
        }
    }
}
