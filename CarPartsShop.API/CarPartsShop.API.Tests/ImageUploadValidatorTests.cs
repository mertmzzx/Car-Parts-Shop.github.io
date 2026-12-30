using CarPartsShop.API.Services;
using Xunit;

namespace CarPartsShop.API.Tests;

public class ImageUploadValidatorTests
{
    private static readonly byte[] PngHeader = { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 0 };
    private static readonly byte[] JpegHeader = { 0xFF, 0xD8, 0xFF, 0xE0, 0, 0, 0, 0, 0, 0, 0, 0 };
    private static readonly byte[] Gif89aHeader = { 0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0, 0, 0 };
    private static readonly byte[] WebpHeader = { 0x52, 0x49, 0x46, 0x46, 0x10, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50 };

    [Fact]
    public void Validate_AcceptsValidPng()
    {
        var result = ImageUploadValidator.Validate("photo.png", "image/png", 1024, PngHeader);
        Assert.True(result.IsValid);
        Assert.Equal(".png", result.NormalizedExtension);
        Assert.Equal("image/png", result.ContentType);
    }

    [Fact]
    public void Validate_AcceptsValidJpegAndNormalizesExtension()
    {
        var result = ImageUploadValidator.Validate("photo.JPEG", "image/jpeg", 2048, JpegHeader);
        Assert.True(result.IsValid);
        Assert.Equal(".jpg", result.NormalizedExtension);
        Assert.Equal("image/jpeg", result.ContentType);
    }

    [Fact]
    public void Validate_AcceptsValidGifAndWebp()
    {
        Assert.True(ImageUploadValidator.Validate("anim.gif", "image/gif", 512, Gif89aHeader).IsValid);
        Assert.True(ImageUploadValidator.Validate("part.webp", "image/webp", 512, WebpHeader).IsValid);
    }

    [Fact]
    public void Validate_RejectsEmptyAndOversizedFiles()
    {
        Assert.False(ImageUploadValidator.Validate("a.png", "image/png", 0, PngHeader).IsValid);
        Assert.False(ImageUploadValidator.Validate("a.png", "image/png", ImageUploadValidator.MaxFileSizeBytes + 1, PngHeader).IsValid);
    }

    [Fact]
    public void Validate_RejectsDisallowedExtensionAndSvg()
    {
        Assert.False(ImageUploadValidator.Validate("evil.svg", "image/svg+xml", 100, "<svg></svg>"u8.ToArray()).IsValid);
        Assert.False(ImageUploadValidator.Validate("run.exe", "application/octet-stream", 100, PngHeader).IsValid);
    }

    [Fact]
    public void Validate_RejectsMimeMismatchAndSpoofedMagicBytes()
    {
        Assert.False(ImageUploadValidator.Validate("photo.png", "image/jpeg", 100, PngHeader).IsValid);
        Assert.False(ImageUploadValidator.Validate("photo.png", "image/png", 100, JpegHeader).IsValid);
        Assert.False(ImageUploadValidator.Validate("fake.jpg", "image/jpeg", 100, "not a jpeg"u8.ToArray()).IsValid);
    }
}
