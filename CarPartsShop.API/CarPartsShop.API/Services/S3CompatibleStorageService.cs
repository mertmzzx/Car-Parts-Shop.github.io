using System.Security.Cryptography;
using System.Text;

namespace CarPartsShop.API.Services
{
    /// <summary>
    /// Lightweight S3-compatible object storage client (supports AWS S3, Neon Object Storage, Cloudflare R2, MinIO)
    /// using AWS Signature Version 4 without requiring a large SDK dependency.
    /// </summary>
    public class S3CompatibleStorageService : IFileStorageService
    {
        private readonly HttpClient _http;
        private readonly string? _endpoint;
        private readonly string? _bucket;
        private readonly string? _accessKey;
        private readonly string? _secretKey;
        private readonly string? _publicBaseUrl;
        private readonly string _region;

        public S3CompatibleStorageService(HttpClient http, IConfiguration config)
        {
            _http = http;
            _endpoint = config["Storage:Endpoint"]?.Trim().TrimEnd('/');
            _bucket = config["Storage:Bucket"]?.Trim().Trim('/');
            _accessKey = config["Storage:AccessKey"]?.Trim();
            _secretKey = config["Storage:SecretKey"]?.Trim();
            _publicBaseUrl = config["Storage:PublicBaseUrl"]?.Trim().TrimEnd('/');
            _region = string.IsNullOrWhiteSpace(config["Storage:Region"]) ? "us-east-1" : config["Storage:Region"]!.Trim();
        }

        public bool IsConfigured =>
            !string.IsNullOrWhiteSpace(_endpoint) &&
            !string.IsNullOrWhiteSpace(_bucket) &&
            !string.IsNullOrWhiteSpace(_accessKey) &&
            !string.IsNullOrWhiteSpace(_secretKey);

        public string ProviderName => IsConfigured ? "object-storage" : "none";

        public async Task<string> UploadAsync(Stream content, string objectKey, string contentType, CancellationToken ct = default)
        {
            if (!IsConfigured)
                throw new InvalidOperationException("Image upload storage is not configured.");

            using var ms = new MemoryStream();
            await content.CopyToAsync(ms, ct);
            var payload = ms.ToArray();

            var normalizedKey = objectKey.TrimStart('/');
            var encodedKey = string.Join('/', normalizedKey.Split('/').Select(Uri.EscapeDataString));
            var baseUri = new Uri(_endpoint!);
            var endpointPath = baseUri.AbsolutePath.TrimEnd('/');
            var canonicalUri = $"{endpointPath}/{Uri.EscapeDataString(_bucket!)}/{encodedKey}";
            var requestUri = new Uri($"{baseUri.Scheme}://{baseUri.Authority}{canonicalUri}");

            var utcNow = DateTime.UtcNow;
            var amzDate = utcNow.ToString("yyyyMMddTHHmmssZ");
            var dateStamp = utcNow.ToString("yyyyMMdd");
            var payloadHash = ToHexSha256(payload);
            var hostHeader = baseUri.IsDefaultPort ? baseUri.Host : $"{baseUri.Host}:{baseUri.Port}";

            var canonicalHeaders =
                $"content-type:{contentType}\n" +
                $"host:{hostHeader}\n" +
                $"x-amz-content-sha256:{payloadHash}\n" +
                $"x-amz-date:{amzDate}\n";

            const string signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

            var canonicalRequest =
                $"PUT\n{canonicalUri}\n\n{canonicalHeaders}\n{signedHeaders}\n{payloadHash}";

            var credentialScope = $"{dateStamp}/{_region}/s3/aws4_request";
            var stringToSign =
                $"AWS4-HMAC-SHA256\n{amzDate}\n{credentialScope}\n{ToHexSha256(Encoding.UTF8.GetBytes(canonicalRequest))}";

            var signingKey = DeriveSigningKey(_secretKey!, dateStamp, _region, "s3");
            var signature = Convert.ToHexString(HmacSha256(signingKey, stringToSign)).ToLowerInvariant();

            var authorization =
                $"AWS4-HMAC-SHA256 Credential={_accessKey}/{credentialScope}, SignedHeaders={signedHeaders}, Signature={signature}";

            using var request = new HttpRequestMessage(HttpMethod.Put, requestUri);
            request.Content = new ByteArrayContent(payload);
            request.Content.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(contentType);
            request.Headers.TryAddWithoutValidation("x-amz-date", amzDate);
            request.Headers.TryAddWithoutValidation("x-amz-content-sha256", payloadHash);
            request.Headers.TryAddWithoutValidation("Authorization", authorization);

            using var response = await _http.SendAsync(request, ct);
            if (!response.IsSuccessStatusCode)
            {
                var err = await response.Content.ReadAsStringAsync(ct);
                throw new InvalidOperationException($"Object storage upload failed ({(int)response.StatusCode}): {err}");
            }

            if (!string.IsNullOrWhiteSpace(_publicBaseUrl))
                return $"{_publicBaseUrl}/{encodedKey}";

            return requestUri.ToString();
        }

        private static string ToHexSha256(byte[] data) =>
            Convert.ToHexString(SHA256.HashData(data)).ToLowerInvariant();

        private static byte[] HmacSha256(byte[] key, string data)
        {
            using var hmac = new HMACSHA256(key);
            return hmac.ComputeHash(Encoding.UTF8.GetBytes(data));
        }

        private static byte[] DeriveSigningKey(string secretKey, string dateStamp, string region, string service)
        {
            var kDate = HmacSha256(Encoding.UTF8.GetBytes("AWS4" + secretKey), dateStamp);
            var kRegion = HmacSha256(kDate, region);
            var kService = HmacSha256(kRegion, service);
            return HmacSha256(kService, "aws4_request");
        }
    }
}
