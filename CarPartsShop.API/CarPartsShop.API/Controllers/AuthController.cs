using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Auth;
using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly SignInManager<AppUser> _signInManager;
        private readonly JwtTokenService _tokenService;
        private readonly AppDbContext _db;

        public AuthController(
            UserManager<AppUser> userManager,
            SignInManager<AppUser> signInManager,
            JwtTokenService tokenService,
            AppDbContext db)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _tokenService = tokenService;
            _db = db;
        }

        [AllowAnonymous]
        [HttpPost("register")]
        public async Task<IActionResult> Register([FromBody] RegisterDto dto, CancellationToken ct)
        {
            if (!ModelState.IsValid)
                return ValidationProblem(ModelState);

            var email = dto.Email.Trim();
            var firstName = dto.FirstName.Trim();
            var lastName = dto.LastName.Trim();

            if (!string.IsNullOrWhiteSpace(dto.ConfirmPassword) &&
                !string.Equals(dto.Password, dto.ConfirmPassword))
            {
                ModelState.AddModelError(nameof(dto.ConfirmPassword), "Passwords do not match.");
                return ValidationProblem(ModelState);
            }

            var existingUser = await _userManager.FindByEmailAsync(email);
            if (existingUser != null)
                return BadRequest("Email is already in use.");

            var user = new AppUser
            {
                UserName = email,
                Email = email,
                FirstName = firstName,
                LastName = lastName
            };

            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            try
            {
                var result = await _userManager.CreateAsync(user, dto.Password);
                if (!result.Succeeded)
                {
                    await tx.RollbackAsync(ct);
                    return BadRequest(result.Errors);
                }

                var roleResult = await _userManager.AddToRoleAsync(user, Roles.Customer);
                if (!roleResult.Succeeded)
                {
                    await tx.RollbackAsync(ct);
                    return BadRequest(roleResult.Errors);
                }

                var customer = new Customer
                {
                    UserId = user.Id,
                    Email = user.Email!,
                    FirstName = firstName,
                    LastName = lastName
                };
                _db.Customers.Add(customer);
                await _db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            }
            catch
            {
                await tx.RollbackAsync(ct);
                throw;
            }

            // Issue token
            var token = await _tokenService.CreateTokenAsync(user);
            var role = (await _userManager.GetRolesAsync(user)).FirstOrDefault() ?? Roles.Customer;

            return Ok(new AuthResponseDto
            {
                Token = token,
                Role = role,
                UserName = user.UserName!,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? ""
            });
        }

        [AllowAnonymous]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto)
        {
            var email = dto.Email.Trim();
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
                return Unauthorized("Invalid email or password.");

            var result = await _signInManager.CheckPasswordSignInAsync(user, dto.Password, false);
            if (!result.Succeeded)
                return Unauthorized("Invalid email or password.");

            var token = await _tokenService.CreateTokenAsync(user);
            var role = (await _userManager.GetRolesAsync(user)).FirstOrDefault() ?? Roles.Customer;

            return Ok(new AuthResponseDto
            {
                Token = token,
                Role = role,
                UserName = user.UserName!,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? ""
            });
        }
    }
}
