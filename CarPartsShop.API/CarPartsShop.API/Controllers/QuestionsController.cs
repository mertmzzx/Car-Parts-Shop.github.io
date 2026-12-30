using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    public class QuestionsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public QuestionsController(AppDbContext db)
        {
            _db = db;
        }

        public sealed class CreatePartQuestionDto
        {
            [Required, MaxLength(100)]
            public string AuthorName { get; set; } = string.Empty;

            [Required, MaxLength(600)]
            public string Question { get; set; } = string.Empty;
        }

        public sealed class AnswerPartQuestionDto
        {
            [Required, MaxLength(1000)]
            public string Answer { get; set; } = string.Empty;
        }

        [AllowAnonymous]
        [HttpGet("api/parts/{id:int}/questions")]
        public async Task<IActionResult> GetPartQuestions(int id, CancellationToken ct)
        {
            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == id, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {id} not found." });

            var items = await _db.PartQuestions
                .AsNoTracking()
                .Where(q => q.PartId == id)
                .OrderByDescending(q => q.CreatedAt)
                .ThenByDescending(q => q.Id)
                .Select(q => new
                {
                    id = q.Id,
                    partId = q.PartId,
                    authorName = q.AuthorName,
                    question = q.Question,
                    answer = q.Answer,
                    answeredBy = q.AnsweredBy,
                    createdAt = q.CreatedAt,
                    answeredAt = q.AnsweredAt
                })
                .ToListAsync(ct);

            return Ok(new { count = items.Count, items });
        }

        [AllowAnonymous]
        [EnableRateLimiting("auth")]
        [HttpPost("api/parts/{id:int}/questions")]
        public async Task<IActionResult> AskQuestion(
            int id,
            [FromBody] CreatePartQuestionDto dto,
            CancellationToken ct)
        {
            var author = dto.AuthorName?.Trim() ?? string.Empty;
            var question = dto.Question?.Trim() ?? string.Empty;

            if (string.IsNullOrWhiteSpace(author) || author.Length > 100)
                return BadRequest(new { message = "AuthorName is required (max 100 characters)." });

            if (string.IsNullOrWhiteSpace(question) || question.Length > 600)
                return BadRequest(new { message = "Question is required (max 600 characters)." });

            var partExists = await _db.Parts.AsNoTracking().AnyAsync(p => p.Id == id, ct);
            if (!partExists)
                return NotFound(new { message = $"Part {id} not found." });

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            var entity = new PartQuestion
            {
                PartId = id,
                UserId = string.IsNullOrEmpty(userId) ? null : userId,
                AuthorName = author,
                Question = question,
                CreatedAt = DateTime.UtcNow
            };

            _db.PartQuestions.Add(entity);
            await _db.SaveChangesAsync(ct);

            return StatusCode(StatusCodes.Status201Created, new
            {
                id = entity.Id,
                partId = entity.PartId,
                authorName = entity.AuthorName,
                question = entity.Question,
                answer = entity.Answer,
                answeredBy = entity.AnsweredBy,
                createdAt = entity.CreatedAt,
                answeredAt = entity.AnsweredAt
            });
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpGet("api/admin/questions")]
        public async Task<IActionResult> GetAdminQuestions(CancellationToken ct)
        {
            var items = await _db.PartQuestions
                .AsNoTracking()
                .OrderBy(q => q.AnsweredAt.HasValue)
                .ThenByDescending(q => q.CreatedAt)
                .ThenByDescending(q => q.Id)
                .Select(q => new
                {
                    id = q.Id,
                    partId = q.PartId,
                    partName = q.Part != null ? q.Part.Name : $"Part #{q.PartId}",
                    partSku = q.Part != null ? q.Part.Sku : string.Empty,
                    authorName = q.AuthorName,
                    question = q.Question,
                    answer = q.Answer,
                    answeredBy = q.AnsweredBy,
                    createdAt = q.CreatedAt,
                    answeredAt = q.AnsweredAt
                })
                .ToListAsync(ct);

            var unansweredCount = items.Count(i => i.answeredAt == null);
            return Ok(new { count = items.Count, unansweredCount, items });
        }

        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [HttpPatch("api/admin/questions/{id:int}/answer")]
        public async Task<IActionResult> AnswerQuestion(
            int id,
            [FromBody] AnswerPartQuestionDto dto,
            CancellationToken ct)
        {
            var answer = dto.Answer?.Trim() ?? string.Empty;
            if (string.IsNullOrWhiteSpace(answer) || answer.Length > 1000)
                return BadRequest(new { message = "Answer is required (max 1000 characters)." });

            var entity = await _db.PartQuestions.FindAsync(new object[] { id }, ct);
            if (entity == null)
                return NotFound();

            var answeredBy = User.FindFirstValue(ClaimTypes.Email)
                ?? User.Identity?.Name
                ?? "Support Team";

            entity.Answer = answer;
            entity.AnsweredBy = answeredBy.Length > 120 ? answeredBy[..120] : answeredBy;
            entity.AnsweredAt = DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);

            return Ok(new
            {
                id = entity.Id,
                partId = entity.PartId,
                answer = entity.Answer,
                answeredBy = entity.AnsweredBy,
                answeredAt = entity.AnsweredAt
            });
        }

        [Authorize(Roles = Roles.Administrator)]
        [HttpDelete("api/admin/questions/{id:int}")]
        public async Task<IActionResult> DeleteQuestion(int id, CancellationToken ct)
        {
            var entity = await _db.PartQuestions.FindAsync(new object[] { id }, ct);
            if (entity == null)
                return NotFound();

            _db.PartQuestions.Remove(entity);
            await _db.SaveChangesAsync(ct);
            return NoContent();
        }
    }
}
