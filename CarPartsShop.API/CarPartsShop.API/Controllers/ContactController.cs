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
    public class ContactController : ControllerBase
    {
        private readonly AppDbContext _db;

        public ContactController(AppDbContext db)
        {
            _db = db;
        }

        public sealed class CreateContactMessageDto
        {
            [Required, MaxLength(120)]
            public string Name { get; set; } = string.Empty;

            [Required, MaxLength(200), EmailAddress]
            public string Email { get; set; } = string.Empty;

            [MaxLength(160)]
            public string Subject { get; set; } = string.Empty;

            [Required, MaxLength(2000)]
            public string Message { get; set; } = string.Empty;
        }

        public sealed class UpdateContactStatusDto
        {
            [Required, MaxLength(20)]
            public string Status { get; set; } = string.Empty;
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("api/contact")]
        public async Task<IActionResult> Submit([FromBody] CreateContactMessageDto dto, CancellationToken ct)
        {
            var email = StockAlertDomainRules.NormalizeEmail(dto.Email);
            if (!StockAlertDomainRules.IsValidEmail(email))
                return BadRequest(new { message = "A valid email address is required." });

            var message = dto.Message?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(message))
                return BadRequest(new { message = "Message is required." });

            var name = dto.Name?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(name))
                return BadRequest(new { message = "Name is required." });

            var subject = string.IsNullOrWhiteSpace(dto.Subject) ? "General Inquiry" : dto.Subject.Trim();

            var entity = new ContactMessage
            {
                Name = name,
                Email = email,
                Subject = subject,
                Message = message,
                Status = ContactDomainRules.New,
                CreatedAt = DateTime.UtcNow
            };

            _db.ContactMessages.Add(entity);
            await _db.SaveChangesAsync(ct);

            return StatusCode(StatusCodes.Status201Created, new
            {
                id = entity.Id,
                status = entity.Status,
                message = "Message received."
            });
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/contact")]
        public async Task<IActionResult> GetAll(CancellationToken ct)
        {
            var items = await _db.ContactMessages
                .AsNoTracking()
                .OrderByDescending(c => c.CreatedAt)
                .Select(c => new
                {
                    id = c.Id,
                    name = c.Name,
                    email = c.Email,
                    subject = c.Subject,
                    message = c.Message,
                    status = c.Status,
                    createdAt = c.CreatedAt,
                    updatedAt = c.UpdatedAt
                })
                .ToListAsync(ct);

            var newCount = items.Count(i => string.Equals(i.status, ContactDomainRules.New, StringComparison.OrdinalIgnoreCase));
            return Ok(new { count = items.Count, newCount, items });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPatch("api/admin/contact/{id:int}")]
        public async Task<IActionResult> UpdateStatus(
            int id,
            [FromBody] UpdateContactStatusDto dto,
            CancellationToken ct)
        {
            if (!ContactDomainRules.TryNormalizeStatus(dto.Status, out var normalized))
                return BadRequest(new { message = "Status must be New, Replied, or Archived." });

            var entity = await _db.ContactMessages.FindAsync(new object[] { id }, ct);
            if (entity == null)
                return NotFound();

            entity.Status = normalized;
            entity.UpdatedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);

            return Ok(new { id = entity.Id, status = entity.Status, updatedAt = entity.UpdatedAt });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpDelete("api/admin/contact/{id:int}")]
        public async Task<IActionResult> Delete(int id, CancellationToken ct)
        {
            var entity = await _db.ContactMessages.FindAsync(new object[] { id }, ct);
            if (entity == null)
                return NotFound();

            _db.ContactMessages.Remove(entity);
            await _db.SaveChangesAsync(ct);
            return NoContent();
        }
    }
}
