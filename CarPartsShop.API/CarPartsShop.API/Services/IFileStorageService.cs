namespace CarPartsShop.API.Services
{
    public interface IFileStorageService
    {
        bool IsConfigured { get; }
        string ProviderName { get; }
        Task<string> UploadAsync(Stream content, string objectKey, string contentType, CancellationToken ct = default);
    }
}
