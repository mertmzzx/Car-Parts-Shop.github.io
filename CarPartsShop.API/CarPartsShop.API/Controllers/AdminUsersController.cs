using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Admin;
using CarPartsShop.API.DTOs.Users;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Models.Identity;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/admin")]
    [Authorize(Roles = Roles.Administrator)]
    public class AdminUsersController : ControllerBase
    {
        private readonly UserManager<AppUser> _userManager;
        private readonly RoleManager<AppRole> _roleManager;
        private readonly AppDbContext _db;
        private readonly ILogger<AdminUsersController> _logger;

        public AdminUsersController(
            UserManager<AppUser> userManager,
            RoleManager<AppRole> roleManager,
            AppDbContext db,
            ILogger<AdminUsersController> logger)
        {
            _userManager = userManager;
            _roleManager = roleManager;
            _db = db;
            _logger = logger;
        }

        // Users

        [HttpGet("users")]
        public async Task<ActionResult<object>> GetUsers(
            [FromQuery] string? search,
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10,
            CancellationToken ct = default)
        {
            if (page < 1) page = 1;
            if (pageSize < 1 || pageSize > 100) pageSize = 10;

            var q = _userManager.Users.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(search))
            {
                var trimmed = search.Trim();
                var upper = trimmed.ToUpperInvariant();
                var lower = trimmed.ToLowerInvariant();
                q = q.Where(u =>
                    (u.NormalizedEmail != null && u.NormalizedEmail.Contains(upper)) ||
                    (u.NormalizedUserName != null && u.NormalizedUserName.Contains(upper)) ||
                    (u.FirstName != null && u.FirstName.ToLower().Contains(lower)) ||
                    (u.LastName != null && u.LastName.ToLower().Contains(lower)));
            }

            var total = await q.CountAsync(ct);
            var users = await q
                .OrderBy(u => u.Email)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .Select(u => new
                {
                    u.Id,
                    u.Email,
                    u.FirstName,
                    u.LastName,
                    u.LockoutEnd
                })
                .ToListAsync(ct);

            var userIds = users.Select(u => u.Id).ToList();

            // Batch-load roles in a single query to avoid N+1 round-trips
            var roleRows = await _db.UserRoles
                .AsNoTracking()
                .Where(ur => userIds.Contains(ur.UserId))
                .Join(
                    _db.Roles.AsNoTracking(),
                    ur => ur.RoleId,
                    r => r.Id,
                    (ur, r) => new { ur.UserId, RoleName = r.Name })
                .ToListAsync(ct);

            var rolesByUser = roleRows
                .Where(x => !string.IsNullOrEmpty(x.RoleName))
                .GroupBy(x => x.UserId)
                .ToDictionary(g => g.Key, g => g.Select(x => x.RoleName!).ToList());

            var now = DateTimeOffset.UtcNow;
            var list = users.Select(u => new UserListItemDto
            {
                Id = u.Id,
                Email = u.Email ?? string.Empty,
                FirstName = u.FirstName,
                LastName = u.LastName,
                Roles = rolesByUser.TryGetValue(u.Id, out var r) ? r : new List<string>(),
                LockedOut = u.LockoutEnd.HasValue && u.LockoutEnd.Value > now
            }).ToList();

            Response.Headers["X-Total-Count"] = total.ToString();
            return Ok(new { page, pageSize, total, items = list });
        }

        [HttpPatch("users/{id}/role")]
        public async Task<IActionResult> ChangeRole(string id, [FromBody] ChangeRoleDto dto, CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(dto.Role))
                return BadRequest("Role required.");

            var requestedRole = dto.Role.Trim();

            // Validate target role BEFORE removing existing roles
            if (!await _roleManager.RoleExistsAsync(requestedRole))
                return BadRequest("Role does not exist.");

            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (currentUserId == user.Id) return Forbid();

            var currentRoles = await _userManager.GetRolesAsync(user);
            if (currentRoles.Count == 1 && string.Equals(currentRoles[0], requestedRole, StringComparison.OrdinalIgnoreCase))
                return NoContent();

            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            try
            {
                if (currentRoles.Count > 0)
                {
                    var remove = await _userManager.RemoveFromRolesAsync(user, currentRoles);
                    if (!remove.Succeeded)
                    {
                        await tx.RollbackAsync(ct);
                        return BadRequest(remove.Errors);
                    }
                }

                var add = await _userManager.AddToRoleAsync(user, requestedRole);
                if (!add.Succeeded)
                {
                    await tx.RollbackAsync(ct);
                    return BadRequest(add.Errors);
                }

                await LogAdminAction($"Changed role of {user.Email} to {requestedRole}", ct);
                await tx.CommitAsync(ct);
                return NoContent();
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync(ct);
                _logger.LogError(ex, "Failed to change role for user {UserId}", id);
                throw;
            }
        }

        [HttpPatch("users/{id}/lock")]
        public async Task<IActionResult> LockUser(string id, [FromBody] LockDto dto, CancellationToken ct)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (currentUserId == id) return Forbid();

            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();

            if (dto.Locked)
            {
                user.LockoutEnabled = true;
                user.LockoutEnd = DateTimeOffset.UtcNow.AddYears(100);
            }
            else
            {
                user.LockoutEnd = null;
            }

            var res = await _userManager.UpdateAsync(user);
            if (!res.Succeeded) return BadRequest(res.Errors);

            await LogAdminAction($"{(dto.Locked ? "Locked" : "Unlocked")} user {user.Email}", ct);
            return NoContent();
        }

        [HttpDelete("users/{id}")]
        public async Task<IActionResult> DeleteUser(string id, CancellationToken ct)
        {
            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (currentUserId == id) return Forbid();

            var user = await _userManager.FindByIdAsync(id);
            if (user == null) return NotFound();

            var customer = await _db.Customers
                .FirstOrDefaultAsync(c => c.UserId == id, ct);

            if (customer != null)
            {
                bool hasOrders = await _db.Orders.AnyAsync(o => o.CustomerId == customer.Id, ct);
                if (hasOrders)
                {
                    return Problem(
                        title: "User has orders",
                        detail: "This user has existing orders and cannot be deleted. Consider blocking the user instead.",
                        statusCode: StatusCodes.Status409Conflict);
                }
            }

            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            try
            {
                if (customer != null)
                {
                    _db.Customers.Remove(customer);
                    await _db.SaveChangesAsync(ct);
                }

                var res = await _userManager.DeleteAsync(user);
                if (!res.Succeeded)
                {
                    await tx.RollbackAsync(ct);
                    return BadRequest(res.Errors);
                }

                await LogAdminAction($"Deleted user {user.Email}", ct);
                await tx.CommitAsync(ct);
                return NoContent();
            }
            catch (Exception ex)
            {
                await tx.RollbackAsync(ct);
                _logger.LogError(ex, "Failed to delete user {UserId}", id);
                return StatusCode(StatusCodes.Status500InternalServerError, "Failed to delete user due to a server error.");
            }
        }

        // Dashboard Stats

        [HttpGet("stats")]
        public async Task<ActionResult<AdminStatsDto>> GetStats(
            [FromQuery] int lowStockThreshold = 10,
            CancellationToken ct = default)
        {
            if (lowStockThreshold < 0) lowStockThreshold = 10;

            var totalOrders = await _db.Orders.AsNoTracking().CountAsync(ct);
            var cancelledOrders = await _db.Orders.AsNoTracking().CountAsync(o => o.Status == OrderStatus.Cancelled, ct);
            var totalUsers = await _userManager.Users.AsNoTracking().CountAsync(ct);
            var totalRevenue = await OrderDomainRules.ExcludeCancelled(_db.Orders.AsNoTracking())
                .SumAsync(o => (decimal?)o.Total, ct) ?? 0m;
            var lowStockCount = await _db.Parts.AsNoTracking().CountAsync(p => p.QuantityInStock <= lowStockThreshold, ct);

            return Ok(new AdminStatsDto
            {
                TotalOrders = totalOrders,
                TotalUsers = totalUsers,
                TotalRevenue = Math.Round(totalRevenue, 2),
                LowStockCount = lowStockCount,
                LowStockThreshold = lowStockThreshold,
                CancelledOrders = cancelledOrders
            });
        }

        [HttpGet("export-summary")]
        public async Task<IActionResult> GetExportSummary(
            [FromQuery] int lowStockThreshold = 10,
            CancellationToken ct = default)
        {
            if (lowStockThreshold < 0) lowStockThreshold = 10;

            var totalUsers = await _userManager.Users.AsNoTracking().CountAsync(ct);
            var totalParts = await _db.Parts.AsNoTracking().CountAsync(ct);
            var inStockParts = await _db.Parts.AsNoTracking().CountAsync(p => p.QuantityInStock > 0, ct);
            var totalOrders = await _db.Orders.AsNoTracking().CountAsync(ct);
            var cancelledOrders = await _db.Orders.AsNoTracking().CountAsync(o => o.Status == OrderStatus.Cancelled, ct);
            var totalRevenue = await OrderDomainRules.ExcludeCancelled(_db.Orders.AsNoTracking())
                .SumAsync(o => (decimal?)o.Total, ct) ?? 0m;
            var lowStockPartsCount = await _db.Parts.AsNoTracking().CountAsync(p => p.QuantityInStock <= lowStockThreshold, ct);

            var start30d = DateTime.UtcNow.Date.AddDays(-29);
            var topPartRows = await _db.OrderItems
                .AsNoTracking()
                .Where(oi => oi.Order != null &&
                             oi.Order.CreatedAt >= start30d &&
                             oi.Order.Status != OrderStatus.Cancelled)
                .Select(oi => new
                {
                    oi.PartId,
                    oi.Quantity,
                    LineRevenue = oi.UnitPrice * oi.Quantity,
                    Name = oi.Part != null ? oi.Part.Name : $"Part #{oi.PartId}",
                    Sku = oi.Part != null ? oi.Part.Sku : string.Empty
                })
                .ToListAsync(ct);

            var topParts30d = topPartRows
                .GroupBy(x => x.PartId)
                .Select(g =>
                {
                    var first = g.First();
                    return new
                    {
                        partId = g.Key,
                        name = first.Name,
                        sku = first.Sku,
                        quantitySold = g.Sum(x => x.Quantity),
                        revenue = Math.Round(g.Sum(x => x.LineRevenue), 2)
                    };
                })
                .OrderByDescending(p => p.quantitySold)
                .ThenByDescending(p => p.revenue)
                .Take(10)
                .ToList();

            var promoCount = await _db.PromoCodes.AsNoTracking().CountAsync(ct);
            var activePromoCount = await _db.PromoCodes.AsNoTracking().CountAsync(p => p.IsActive, ct);
            var bundleCount = await _db.PartBundles.AsNoTracking().CountAsync(ct);
            var reviewCount = await _db.ProductReviews.AsNoTracking().CountAsync(ct);
            var pendingStockAlerts = await _db.StockAlerts.AsNoTracking().CountAsync(s => s.NotifiedAt == null, ct);

            return Ok(new
            {
                generatedAt = DateTime.UtcNow,
                stats = new
                {
                    totalUsers,
                    totalParts,
                    inStockParts,
                    totalOrders,
                    cancelledOrders,
                    totalRevenue = Math.Round(totalRevenue, 2),
                    lowStockPartsCount
                },
                topParts30d,
                promoCount,
                activePromoCount,
                bundleCount,
                reviewCount,
                pendingStockAlerts
            });
        }

        // Admin Logs

        [HttpGet("logs")]
        public async Task<ActionResult<IEnumerable<AdminLogDto>>> GetLogs(
            [FromQuery] int take = 10,
            [FromQuery] string? q = null,
            [FromQuery] string? action = null,
            CancellationToken ct = default)
        {
            take = StockAlertDomainRules.ClampLogTake(take);

            var query = _db.AdminLogs.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(action))
            {
                var actionLower = action.Trim().ToLower();
                query = query.Where(l => l.Action.ToLower().StartsWith(actionLower) || l.Action.ToLower() == actionLower);
            }

            if (!string.IsNullOrWhiteSpace(q))
            {
                var term = q.Trim().ToLower();
                query = query.Where(l =>
                    l.Action.ToLower().Contains(term) ||
                    l.PerformedByEmail.ToLower().Contains(term));
            }

            var logs = await query
                .OrderByDescending(l => l.Timestamp)
                .Take(take)
                .Select(l => new AdminLogDto
                {
                    Id = l.Id,
                    Timestamp = l.Timestamp,
                    UserEmail = l.PerformedByEmail,
                    Action = l.Action
                })
                .ToListAsync(ct);

            return Ok(logs);
        }

        private async Task LogAdminAction(string action, CancellationToken ct = default)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown";
            var userEmail = User.Identity?.Name ?? "unknown";

            _db.AdminLogs.Add(new AdminLog
            {
                Timestamp = DateTime.UtcNow,
                PerformedById = userId,
                PerformedByEmail = userEmail,
                Action = action
            });

            await _db.SaveChangesAsync(ct);
        }
    }
}
