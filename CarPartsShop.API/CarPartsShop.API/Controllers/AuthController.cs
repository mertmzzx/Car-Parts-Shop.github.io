using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Auth;
using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class AuthController : ControllerBase
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly SignInManager<AppUser> _signInManager;
        private readonly JwtTokenService _tokenService;
        private readonly RefreshTokenService _refreshTokenService;
        private readonly IEmailService _emailService;
        private readonly IHostEnvironment _env;
        private readonly AppDbContext _db;

        public AuthController(
            UserManager<AppUser> userManager,
            SignInManager<AppUser> signInManager,
            JwtTokenService tokenService,
            RefreshTokenService refreshTokenService,
            IEmailService emailService,
            IHostEnvironment env,
            AppDbContext db)
        {
            _userManager = userManager;
            _signInManager = signInManager;
            _tokenService = tokenService;
            _refreshTokenService = refreshTokenService;
            _emailService = emailService;
            _env = env;
            _db = db;
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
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

            // Issue access + refresh tokens
            var token = await _tokenService.CreateTokenAsync(user);
            var refresh = await _refreshTokenService.IssueAsync(user.Id, ct);
            var role = (await _userManager.GetRolesAsync(user)).FirstOrDefault() ?? Roles.Customer;

            return Ok(new AuthResponseDto
            {
                Token = token,
                Role = role,
                UserName = user.UserName!,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? "",
                RefreshToken = refresh.PlainToken,
                RefreshTokenExpiresAt = refresh.Entity.ExpiresAt
            });
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("login")]
        public async Task<IActionResult> Login([FromBody] LoginDto dto, CancellationToken ct)
        {
            var email = dto.Email.Trim();
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
                return Unauthorized("Invalid email or password.");

            var result = await _signInManager.CheckPasswordSignInAsync(user, dto.Password, false);
            if (!result.Succeeded)
                return Unauthorized("Invalid email or password.");

            var token = await _tokenService.CreateTokenAsync(user);
            var refresh = await _refreshTokenService.IssueAsync(user.Id, ct);
            var role = (await _userManager.GetRolesAsync(user)).FirstOrDefault() ?? Roles.Customer;

            return Ok(new AuthResponseDto
            {
                Token = token,
                Role = role,
                UserName = user.UserName!,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? "",
                RefreshToken = refresh.PlainToken,
                RefreshTokenExpiresAt = refresh.Entity.ExpiresAt
            });
        }

        [AllowAnonymous]
        [HttpPost("refresh")]
        public async Task<IActionResult> Refresh([FromBody] RefreshTokenRequestDto dto, CancellationToken ct)
        {
            var rotation = await _refreshTokenService.RotateAsync(dto.RefreshToken, ct);
            if (!rotation.Succeeded || string.IsNullOrEmpty(rotation.UserId))
                return Unauthorized(new { message = rotation.Error ?? "Invalid refresh token." });

            var user = await _userManager.FindByIdAsync(rotation.UserId);
            if (user == null)
                return Unauthorized(new { message = "User not found." });

            if (user.LockoutEnd.HasValue && user.LockoutEnd.Value > DateTimeOffset.UtcNow)
                return Unauthorized(new { message = "User account is locked." });

            var token = await _tokenService.CreateTokenAsync(user);
            var role = (await _userManager.GetRolesAsync(user)).FirstOrDefault() ?? Roles.Customer;

            return Ok(new AuthResponseDto
            {
                Token = token,
                Role = role,
                UserName = user.UserName!,
                FirstName = user.FirstName ?? "",
                LastName = user.LastName ?? "",
                RefreshToken = rotation.NewPlainToken!,
                RefreshTokenExpiresAt = rotation.NewExpiresAt!.Value
            });
        }

        [AllowAnonymous]
        [HttpPost("logout")]
        public async Task<IActionResult> Logout([FromBody] LogoutRequestDto? dto, CancellationToken ct)
        {
            if (!string.IsNullOrWhiteSpace(dto?.RefreshToken))
            {
                await _refreshTokenService.RevokeAsync(dto.RefreshToken, ct);
            }

            return Ok(new { message = "Logged out." });
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("forgot-password")]
        public async Task<IActionResult> ForgotPassword([FromBody] ForgotPasswordDto dto, CancellationToken ct)
        {
            const string genericMessage = "If an account with that email exists, a password reset link has been sent.";

            var email = dto.Email.Trim();
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
                return Ok(new { message = genericMessage });

            var resetToken = await _userManager.GeneratePasswordResetTokenAsync(user);
            await _emailService.SendPasswordResetEmailAsync(
                user.Email ?? email,
                user.FirstName ?? string.Empty,
                resetToken,
                ct);

            if (_env.IsDevelopment())
                return Ok(new { message = genericMessage, devResetToken = resetToken });

            return Ok(new { message = genericMessage });
        }

        [AllowAnonymous]
        [HttpPost("reset-password")]
        public async Task<IActionResult> ResetPassword([FromBody] ResetPasswordDto dto, CancellationToken ct)
        {
            var email = dto.Email.Trim();
            var user = await _userManager.FindByEmailAsync(email);
            if (user == null)
                return BadRequest(new { message = "Invalid password reset request." });

            var result = await _userManager.ResetPasswordAsync(user, dto.Token, dto.NewPassword);
            if (!result.Succeeded)
                return BadRequest(result.Errors);

            await _refreshTokenService.RevokeAllForUserAsync(user.Id, ct);
            return Ok(new { message = "Password has been reset successfully." });
        }
    }
}
