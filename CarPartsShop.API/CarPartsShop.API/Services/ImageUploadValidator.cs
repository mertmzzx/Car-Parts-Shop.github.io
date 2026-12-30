namespace CarPartsShop.API.Services
{
    public sealed record ImageValidationResult(bool IsValid, string? Error, string? NormalizedExtension, string? ContentType);

    public static class ImageUploadValidator
    {
        public const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB

        private static readonly Dictionary<string, string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            [".jpg"] = "image/jpeg",
            [".jpeg"] = "image/jpeg",
            [".png"] = "image/png",
            [".webp"] = "image/webp",
            [".gif"] = "image/gif"
        };

        public static ImageValidationResult Validate(string? fileName, string? contentType, long length, ReadOnlySpan<byte> headerBytes)
        {
            if (length <= 0)
                return new ImageValidationResult(false, "File is empty.", null, null);

            if (length > MaxFileSizeBytes)
                return new ImageValidationResult(false, "File exceeds the maximum allowed size of 5 MB.", null, null);

            if (string.IsNullOrWhiteSpace(fileName))
                return new ImageValidationResult(false, "Filename is required.", null, null);

            var ext = Path.GetExtension(fileName).ToLowerInvariant();
            if (!AllowedContentTypes.TryGetValue(ext, out var expectedMime))
                return new ImageValidationResult(false, "Unsupported file extension. Allowed: .jpg, .jpeg, .png, .webp, .gif.", null, null);

            if (string.IsNullOrWhiteSpace(contentType) || !string.Equals(contentType.Trim(), expectedMime, StringComparison.OrdinalIgnoreCase))
            {
                // Allow image/jpg alias only for .jpg/.jpeg
                var isJpgAlias = expectedMime == "image/jpeg" &&
                    string.Equals(contentType?.Trim(), "image/jpg", StringComparison.OrdinalIgnoreCase);
                if (!isJpgAlias)
                    return new ImageValidationResult(false, $"Content type '{contentType}' does not match extension '{ext}'.", null, null);
            }

            if (!MatchesMagicBytes(expectedMime, headerBytes))
                return new ImageValidationResult(false, "File content does not match a valid image signature.", null, null);

            return new ImageValidationResult(true, null, ext == ".jpeg" ? ".jpg" : ext, expectedMime);
        }

        public static bool MatchesMagicBytes(string contentType, ReadOnlySpan<byte> header)
        {
            return contentType switch
            {
                "image/jpeg" => header.Length >= 3 && header[0] == 0xFF && header[1] == 0xD8 && header[2] == 0xFF,
                "image/png" => header.Length >= 8 &&
                               header[0] == 0x89 && header[1] == 0x50 && header[2] == 0x4E && header[3] == 0x47 &&
                               header[4] == 0x0D && header[5] == 0x0A && header[6] == 0x1A && header[7] == 0x0A,
                "image/gif" => header.Length >= 6 &&
                               header[0] == 0x47 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x38 &&
                               (header[4] == 0x37 || header[4] == 0x39) && header[5] == 0x61,
                "image/webp" => header.Length >= 12 &&
                                header[0] == 0x52 && header[1] == 0x49 && header[2] == 0x46 && header[3] == 0x46 &&
                                header[8] == 0x57 && header[9] == 0x45 && header[10] == 0x42 && header[11] == 0x50,
                _ => false
            };
        }
    }
}
