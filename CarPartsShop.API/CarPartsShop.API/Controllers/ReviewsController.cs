using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Reviews;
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
    public class ReviewsController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly UserManager<AppUser> _userManager;

        public ReviewsController(AppDbContext db, UserManager<AppUser> userManager)
        {
            _db = db;
            _userManager = userManager;
        }

        [AllowAnonymous]
        [HttpGet("api/parts/{id:int}/reviews")]
        public async Task<ActionResult<PartReviewsResponseDto>> GetPartReviews(int id, CancellationToken ct)
        {
            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == id, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {id} not found." });

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);

            var rows = await _db.ProductReviews
                .AsNoTracking()
                .Where(r => r.PartId == id)
                .OrderByDescending(r => r.CreatedAt)
                .ToListAsync(ct);

            var summary = ReviewDomainRules.ComputeSummary(rows.Select(r => r.Rating));

            var items = rows.Select(r => new ReviewItemDto
            {
                Id = r.Id,
                PartId = r.PartId,
                AuthorName = r.AuthorName,
                Rating = r.Rating,
                Title = r.Title,
                Comment = r.Comment,
                VerifiedPurchase = r.VerifiedPurchase,
                CreatedAt = r.CreatedAt,
                IsOwner = !string.IsNullOrEmpty(currentUserId) &&
                          string.Equals(r.UserId, currentUserId, StringComparison.Ordinal)
            }).ToList();

            return Ok(new PartReviewsResponseDto
            {
                AverageRating = summary.AverageRating,
                ReviewCount = summary.ReviewCount,
                Distribution = summary.Distribution,
                Items = items
            });
        }

        [Authorize]
        [HttpPost("api/parts/{id:int}/reviews")]
        public async Task<IActionResult> CreateReview(int id, [FromBody] CreateReviewDto dto, CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId))
                return Unauthorized();

            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == id, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {id} not found." });

            var alreadyReviewed = await _db.ProductReviews
                .AsNoTracking()
                .AnyAsync(r => r.PartId == id && r.UserId == userId, ct);

            if (alreadyReviewed)
            {
                return Problem(
                    title: "Duplicate review",
                    detail: "You have already submitted a review for this part.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var user = await _userManager.FindByIdAsync(userId);
            var authorName = user != null
                ? string.Join(" ", new[] { user.FirstName, user.LastName }.Where(s => !string.IsNullOrWhiteSpace(s)))
                : string.Empty;
            if (string.IsNullOrWhiteSpace(authorName))
                authorName = user?.Email ?? User.Identity?.Name ?? "Customer";

            var verifiedPurchase = await _db.Orders
                .AsNoTracking()
                .AnyAsync(o =>
                    o.Customer != null &&
                    o.Customer.UserId == userId &&
                    o.Status != OrderStatus.Cancelled &&
                    o.Items.Any(i => i.PartId == id), ct);

            var review = new ProductReview
            {
                PartId = id,
                UserId = userId,
                AuthorName = authorName.Length > 120 ? authorName[..120] : authorName,
                Rating = dto.Rating,
                Title = dto.Title.Trim(),
                Comment = dto.Comment.Trim(),
                VerifiedPurchase = verifiedPurchase,
                CreatedAt = DateTime.UtcNow
            };

            _db.ProductReviews.Add(review);
            try
            {
                await _db.SaveChangesAsync(ct);
            }
            catch (DbUpdateException)
            {
                return Problem(
                    title: "Duplicate review",
                    detail: "You have already submitted a review for this part.",
                    statusCode: StatusCodes.Status409Conflict);
            }

            var result = new ReviewItemDto
            {
                Id = review.Id,
                PartId = review.PartId,
                AuthorName = review.AuthorName,
                Rating = review.Rating,
                Title = review.Title,
                Comment = review.Comment,
                VerifiedPurchase = review.VerifiedPurchase,
                CreatedAt = review.CreatedAt,
                IsOwner = true
            };

            return CreatedAtAction(nameof(GetPartReviews), new { id = review.PartId }, result);
        }

        [Authorize]
        [HttpDelete("api/parts/{id:int}/reviews/{reviewId:int}")]
        public async Task<IActionResult> DeleteReview(int id, int reviewId, CancellationToken ct)
        {
            var review = await _db.ProductReviews
                .FirstOrDefaultAsync(r => r.Id == reviewId && r.PartId == id, ct);

            if (review == null)
                return NotFound();

            var currentUserId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var isAdmin = User.IsInRole(Roles.Administrator);
            if (!ReviewDomainRules.CanDeleteReview(isAdmin, currentUserId, review.UserId))
                return Forbid();

            _db.ProductReviews.Remove(review);
            await _db.SaveChangesAsync(ct);
            return NoContent();
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/reviews")]
        public async Task<ActionResult<IEnumerable<AdminReviewItemDto>>> GetAdminReviews(
            [FromQuery] int take = 100,
            CancellationToken ct = default)
        {
            take = Math.Clamp(take, 1, 200);

            var items = await _db.ProductReviews
                .AsNoTracking()
                .OrderByDescending(r => r.CreatedAt)
                .Take(take)
                .Select(r => new AdminReviewItemDto
                {
                    Id = r.Id,
                    PartId = r.PartId,
                    PartName = r.Part != null ? r.Part.Name : $"Part #{r.PartId}",
                    PartSku = r.Part != null ? r.Part.Sku : string.Empty,
                    AuthorName = r.AuthorName,
                    Rating = r.Rating,
                    Title = r.Title,
                    Comment = r.Comment,
                    VerifiedPurchase = r.VerifiedPurchase,
                    CreatedAt = r.CreatedAt
                })
                .ToListAsync(ct);

            return Ok(items);
        }
    }
}
