using System.Security.Claims;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Users;
using CarPartsShop.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [Authorize]
    [ApiController]
    [Route("api/customers/me/address")]
    public class CustomerAddressController : ControllerBase
    {
        private readonly AppDbContext _db;

        public CustomerAddressController(AppDbContext db)
        {
            _db = db;
        }

        private Task<Customer?> GetCurrentCustomerAsync(bool asNoTracking, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Task.FromResult<Customer?>(null);

            var query = asNoTracking ? _db.Customers.AsNoTracking() : _db.Customers.AsQueryable();
            return query.FirstOrDefaultAsync(c => c.UserId == userId, ct);
        }

        [HttpGet]
        public async Task<ActionResult<AddressDto>> Get(CancellationToken ct)
        {
            if (string.IsNullOrEmpty(User.FindFirstValue(ClaimTypes.NameIdentifier)))
                return Unauthorized();

            var customer = await GetCurrentCustomerAsync(asNoTracking: true, ct);
            if (customer == null) return NotFound();

            return Ok(new AddressDto
            {
                AddressLine1 = customer.AddressLine1,
                AddressLine2 = customer.AddressLine2,
                City = customer.City,
                State = customer.State,
                PostalCode = customer.PostalCode,
                Country = customer.Country,
                Phone = customer.Phone
            });
        }

        [HttpPut]
        public async Task<IActionResult> Update([FromBody] AddressDto dto, CancellationToken ct)
        {
            if (string.IsNullOrEmpty(User.FindFirstValue(ClaimTypes.NameIdentifier)))
                return Unauthorized();

            var customer = await GetCurrentCustomerAsync(asNoTracking: false, ct);
            if (customer == null) return NotFound();

            customer.AddressLine1 = dto.AddressLine1?.Trim();
            customer.AddressLine2 = dto.AddressLine2?.Trim();
            customer.City = dto.City?.Trim();
            customer.State = dto.State?.Trim();
            customer.PostalCode = dto.PostalCode?.Trim();
            customer.Country = dto.Country?.Trim();
            customer.Phone = dto.Phone?.Trim();

            await _db.SaveChangesAsync(ct);
            return NoContent();
        }
    }
}
