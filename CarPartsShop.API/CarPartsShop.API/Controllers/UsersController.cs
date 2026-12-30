using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    [Authorize]
    public class UsersController : ControllerBase
    {
        private readonly UserManager<AppUser> _um;
        private readonly AppDbContext _db;

        public UsersController(UserManager<AppUser> um, AppDbContext db)
        {
            _um = um;
            _db = db;
        }

        private async Task<AppUser?> GetCurrentUserAsync()
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!string.IsNullOrEmpty(userId))
            {
                var byId = await _um.FindByIdAsync(userId);
                if (byId != null) return byId;
            }

            var email = User.Identity?.Name;
            return !string.IsNullOrEmpty(email) ? await _um.FindByEmailAsync(email) : null;
        }

        [HttpGet("me/rewards")]
        public async Task<IActionResult> GetMyRewards(CancellationToken ct)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return NotFound();

            var nonCancelledOrders = await OrderDomainRules.ExcludeCancelled(_db.Orders.AsNoTracking())
                .Where(o => o.Customer != null && o.Customer.UserId == user.Id)
                .Select(o => o.Total)
                .ToListAsync(ct);

            var summary = RewardsDomainRules.Compute(nonCancelledOrders.Sum(), nonCancelledOrders.Count);
            return Ok(summary);
        }

        [HttpGet("me")]
        public async Task<IActionResult> Me()
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return NotFound();

            var roles = await _um.GetRolesAsync(user);
            return Ok(new
            {
                Email = user.Email,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? "",
                Roles = roles
            });
        }

        public class UpdateMeDto
        {
            [MaxLength(50)]
            public string? FirstName { get; set; }

            [MaxLength(50)]
            public string? LastName { get; set; }
        }

        [HttpPut("me")]
        public async Task<IActionResult> UpdateMe([FromBody] UpdateMeDto dto, CancellationToken ct)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return NotFound();

            var firstName = string.IsNullOrWhiteSpace(dto.FirstName) ? user.FirstName : dto.FirstName.Trim();
            var lastName = string.IsNullOrWhiteSpace(dto.LastName) ? user.LastName : dto.LastName.Trim();

            user.FirstName = firstName;
            user.LastName = lastName;

            var result = await _um.UpdateAsync(user);
            if (!result.Succeeded) return BadRequest(result.Errors);

            // Keep Customer profile name in sync when present
            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.UserId == user.Id, ct);
            if (customer != null)
            {
                customer.FirstName = firstName ?? customer.FirstName;
                customer.LastName = lastName ?? customer.LastName;
                await _db.SaveChangesAsync(ct);
            }

            return NoContent();
        }

        public class ChangePasswordDto
        {
            [Required]
            public string CurrentPassword { get; set; } = "";

            [Required]
            [MinLength(8)]
            [MaxLength(128)]
            public string NewPassword { get; set; } = "";
        }

        [HttpPost("change-password")]
        public async Task<IActionResult> ChangePassword([FromBody] ChangePasswordDto dto)
        {
            var user = await GetCurrentUserAsync();
            if (user == null) return NotFound();

            var result = await _um.ChangePasswordAsync(user, dto.CurrentPassword, dto.NewPassword);
            if (!result.Succeeded) return BadRequest(result.Errors);

            return NoContent();
        }
    }
}
