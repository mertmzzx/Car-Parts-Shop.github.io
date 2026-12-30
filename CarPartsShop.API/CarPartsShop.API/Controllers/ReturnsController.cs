using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class ReturnsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public ReturnsController(AppDbContext db)
        {
            _db = db;
        }

        public sealed class CreateReturnRequestDto
        {
            [Required, MaxLength(100)]
            public string Reason { get; set; } = string.Empty;

            [MaxLength(1000)]
            public string Details { get; set; } = string.Empty;
        }

        public sealed class UpdateReturnStatusDto
        {
            [Required, MaxLength(30)]
            public string Status { get; set; } = string.Empty;

            [MaxLength(500)]
            public string? AdminNote { get; set; }
        }

        [Authorize]
        [HttpPost("api/orders/{id:int}/return-request")]
        public async Task<IActionResult> CreateReturnRequest(
            int id,
            [FromBody] CreateReturnRequestDto dto,
            CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var order = await _db.Orders
                .Include(o => o.Customer)
                .Include(o => o.StatusHistory)
                .FirstOrDefaultAsync(o => o.Id == id, ct);

            if (order == null)
                return NotFound(new { message = $"Order #{id} not found." });

            if (!string.Equals(order.Customer?.UserId, userId, StringComparison.Ordinal))
                return Forbid();

            if (!ReturnDomainRules.IsOrderEligibleForReturn(order.Status))
            {
                return BadRequest(new
                {
                    message = "Only Shipped or Delivered orders are eligible for return requests."
                });
            }

            var existingStatuses = await _db.ReturnRequests
                .AsNoTracking()
                .Where(r => r.OrderId == id)
                .Select(r => r.Status)
                .ToListAsync(ct);

            if (ReturnDomainRules.HasActiveReturn(existingStatuses))
            {
                return Problem(
                    title: "Active return exists",
                    detail: "A Pending or Approved return request already exists for this order.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var reason = dto.Reason.Trim();
            var details = dto.Details?.Trim() ?? string.Empty;
            var now = DateTime.UtcNow;

            var req = new ReturnRequest
            {
                OrderId = id,
                UserId = userId,
                Reason = reason,
                Details = details,
                Status = ReturnDomainRules.Pending,
                CreatedAt = now
            };

            _db.ReturnRequests.Add(req);
            order.StatusHistory.Add(new OrderStatusHistory
            {
                Status = order.Status,
                ChangedAt = now,
                Note = $"Simulated return/RMA request submitted (reason: {reason})."
            });

            await _db.SaveChangesAsync(ct);

            return StatusCode(StatusCodes.Status201Created, new
            {
                id = req.Id,
                orderId = req.OrderId,
                reason = req.Reason,
                details = req.Details,
                status = req.Status,
                adminNote = req.AdminNote,
                createdAt = req.CreatedAt,
                resolvedAt = req.ResolvedAt
            });
        }

        [Authorize]
        [HttpGet("api/orders/my-returns")]
        public async Task<IActionResult> GetMyReturns(CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var items = await _db.ReturnRequests
                .AsNoTracking()
                .Where(r => r.UserId == userId)
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new
                {
                    id = r.Id,
                    orderId = r.OrderId,
                    orderTotal = r.Order != null ? r.Order.Total : 0m,
                    reason = r.Reason,
                    details = r.Details,
                    status = r.Status,
                    adminNote = r.AdminNote,
                    createdAt = r.CreatedAt,
                    resolvedAt = r.ResolvedAt
                })
                .ToListAsync(ct);

            return Ok(items);
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/returns")]
        public async Task<IActionResult> GetAdminReturns(CancellationToken ct)
        {
            var items = await _db.ReturnRequests
                .AsNoTracking()
                .OrderByDescending(r => r.CreatedAt)
                .Select(r => new
                {
                    id = r.Id,
                    orderId = r.OrderId,
                    orderTotal = r.Order != null ? r.Order.Total : 0m,
                    orderStatus = r.Order != null ? r.Order.Status.ToString() : string.Empty,
                    customerEmail = r.Order != null && r.Order.Customer != null ? r.Order.Customer.Email : string.Empty,
                    reason = r.Reason,
                    details = r.Details,
                    status = r.Status,
                    adminNote = r.AdminNote,
                    createdAt = r.CreatedAt,
                    resolvedAt = r.ResolvedAt
                })
                .ToListAsync(ct);

            return Ok(items);
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpPatch("api/admin/returns/{id:int}")]
        public async Task<IActionResult> ResolveReturn(
            int id,
            [FromBody] UpdateReturnStatusDto dto,
            CancellationToken ct)
        {
            if (!ReturnDomainRules.TryNormalizeAdminStatus(dto.Status, out var targetStatus))
                return BadRequest(new { message = "Status must be Approved, Rejected, or Refunded." });

            var req = await _db.ReturnRequests
                .Include(r => r.Order)
                    .ThenInclude(o => o!.StatusHistory)
                .FirstOrDefaultAsync(r => r.Id == id, ct);

            if (req == null)
                return NotFound();

            if (!ReturnDomainRules.CanTransition(req.Status, targetStatus))
            {
                return BadRequest(new
                {
                    message = $"Cannot transition return request from {req.Status} to {targetStatus}."
                });
            }

            var now = DateTime.UtcNow;
            req.Status = targetStatus;
            req.AdminNote = string.IsNullOrWhiteSpace(dto.AdminNote) ? req.AdminNote : dto.AdminNote.Trim();
            req.ResolvedAt = now;

            if (req.Order != null)
            {
                var noteSuffix = string.IsNullOrWhiteSpace(req.AdminNote) ? string.Empty : $" Note: {req.AdminNote}";
                req.Order.StatusHistory.Add(new OrderStatusHistory
                {
                    Status = req.Order.Status,
                    ChangedAt = now,
                    Note = $"Return/RMA #{req.Id} marked {targetStatus} (simulated).{noteSuffix}"
                });
            }

            await _db.SaveChangesAsync(ct);

            return Ok(new
            {
                id = req.Id,
                orderId = req.OrderId,
                status = req.Status,
                adminNote = req.AdminNote,
                resolvedAt = req.ResolvedAt
            });
        }
    }
}
