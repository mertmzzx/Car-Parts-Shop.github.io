using System.Security.Cryptography;
using System.Text;
using CarPartsShop.API.Data;
using CarPartsShop.API.Models;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Services
{
    public sealed record IssuedRefreshToken(string PlainToken, RefreshToken Entity);

    public sealed record RefreshRotationResult(
        bool Succeeded,
        string? UserId,
        string? NewPlainToken,
        DateTime? NewExpiresAt,
        string? Error);

    public class RefreshTokenService
    {
        private readonly AppDbContext _db;
        private readonly int _refreshTokenDays;

        public RefreshTokenService(AppDbContext db, IConfiguration config)
        {
            _db = db;
            var configuredDays = config.GetValue<int?>("Jwt:RefreshTokenDays") ?? 14;
            _refreshTokenDays = configuredDays < 1 ? 14 : configuredDays;
        }

        public static string GeneratePlainToken()
        {
            var bytes = RandomNumberGenerator.GetBytes(48);
            return Convert.ToBase64String(bytes)
                .Replace('+', '-')
                .Replace('/', '_')
                .TrimEnd('=');
        }

        public static string HashToken(string plainToken)
        {
            var hash = SHA256.HashData(Encoding.UTF8.GetBytes(plainToken));
            return Convert.ToHexString(hash).ToLowerInvariant();
        }

        public async Task<IssuedRefreshToken> IssueAsync(string userId, CancellationToken ct = default, DateTime? utcNow = null)
        {
            var now = utcNow ?? DateTime.UtcNow;
            var plain = GeneratePlainToken();
            var entity = new RefreshToken
            {
                UserId = userId,
                TokenHash = HashToken(plain),
                CreatedAt = now,
                ExpiresAt = now.AddDays(_refreshTokenDays)
            };

            _db.RefreshTokens.Add(entity);
            await _db.SaveChangesAsync(ct);

            return new IssuedRefreshToken(plain, entity);
        }

        public async Task<RefreshRotationResult> RotateAsync(
            string? plainRefreshToken,
            CancellationToken ct = default,
            DateTime? utcNow = null)
        {
            if (string.IsNullOrWhiteSpace(plainRefreshToken))
                return new RefreshRotationResult(false, null, null, null, "Refresh token is required.");

            var now = utcNow ?? DateTime.UtcNow;
            var incomingHash = HashToken(plainRefreshToken.Trim());

            var isRelational = _db.Database.IsRelational();
            await using var tx = isRelational ? await _db.Database.BeginTransactionAsync(ct) : null;

            var existing = await _db.RefreshTokens
                .FirstOrDefaultAsync(t => t.TokenHash == incomingHash, ct);

            if (existing == null)
                return new RefreshRotationResult(false, null, null, null, "Invalid refresh token.");

            if (existing.RevokedAt.HasValue)
                return new RefreshRotationResult(false, null, null, null, "Refresh token has been revoked.");

            if (existing.ExpiresAt <= now)
                return new RefreshRotationResult(false, null, null, null, "Refresh token has expired.");

            var newPlain = GeneratePlainToken();
            var newHash = HashToken(newPlain);
            var newExpires = now.AddDays(_refreshTokenDays);

            existing.RevokedAt = now;
            existing.ReplacedByTokenHash = newHash;

            var replacement = new RefreshToken
            {
                UserId = existing.UserId,
                TokenHash = newHash,
                CreatedAt = now,
                ExpiresAt = newExpires
            };

            _db.RefreshTokens.Add(replacement);
            await _db.SaveChangesAsync(ct);

            if (tx != null)
                await tx.CommitAsync(ct);

            return new RefreshRotationResult(true, existing.UserId, newPlain, newExpires, null);
        }

        public async Task<bool> RevokeAsync(string? plainRefreshToken, CancellationToken ct = default, DateTime? utcNow = null)
        {
            if (string.IsNullOrWhiteSpace(plainRefreshToken))
                return false;

            var hash = HashToken(plainRefreshToken.Trim());
            var existing = await _db.RefreshTokens
                .FirstOrDefaultAsync(t => t.TokenHash == hash, ct);

            if (existing == null || existing.RevokedAt.HasValue)
                return false;

            existing.RevokedAt = utcNow ?? DateTime.UtcNow;
            await _db.SaveChangesAsync(ct);
            return true;
        }

        public async Task<int> RevokeAllForUserAsync(string userId, CancellationToken ct = default, DateTime? utcNow = null)
        {
            var now = utcNow ?? DateTime.UtcNow;
            var activeTokens = await _db.RefreshTokens
                .Where(t => t.UserId == userId && t.RevokedAt == null)
                .ToListAsync(ct);

            foreach (var token in activeTokens)
            {
                token.RevokedAt = now;
            }

            if (activeTokens.Count > 0)
                await _db.SaveChangesAsync(ct);

            return activeTokens.Count;
        }
    }
}
