using System.Net.Http.Headers;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Payments;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class PaymentsController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IConfiguration _config;
        private readonly IHttpClientFactory _httpClientFactory;
        private readonly ILogger<PaymentsController> _logger;

        public PaymentsController(
            AppDbContext db,
            IConfiguration config,
            IHttpClientFactory httpClientFactory,
            ILogger<PaymentsController> logger)
        {
            _db = db;
            _config = config;
            _httpClientFactory = httpClientFactory;
            _logger = logger;
        }

        private string? SecretKey => _config["Stripe:SecretKey"]?.Trim();
        private string? PublishableKey => _config["Stripe:PublishableKey"]?.Trim();
        private string? WebhookSecret => _config["Stripe:WebhookSecret"]?.Trim();
        private bool IsStripeEnabled => !string.IsNullOrWhiteSpace(SecretKey);

        [AllowAnonymous]
        [HttpGet("config")]
        public IActionResult GetConfig()
        {
            return Ok(new
            {
                stripeEnabled = IsStripeEnabled,
                publishableKey = string.IsNullOrWhiteSpace(PublishableKey) ? null : PublishableKey
            });
        }

        [Authorize]
        [HttpPost("create-checkout-session")]
        public async Task<IActionResult> CreateCheckoutSession(
            [FromBody] CreateCheckoutSessionDto dto,
            CancellationToken ct)
        {
            if (!IsStripeEnabled)
            {
                return StatusCode(StatusCodes.Status503ServiceUnavailable,
                    new { message = "Stripe payments are not configured." });
            }

            var order = await _db.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .FirstOrDefaultAsync(o => o.Id == dto.OrderId, ct);

            if (order == null)
                return NotFound(new { message = $"Order #{dto.OrderId} not found." });

            var isStaff = User.IsInRole(Roles.Administrator) || User.IsInRole(Roles.SalesAssistant);
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!OrderDomainRules.CanAccessOrder(isStaff, userId, order.Customer?.UserId))
                return Forbid();

            var currency = string.IsNullOrWhiteSpace(_config["Stripe:Currency"])
                ? "eur"
                : _config["Stripe:Currency"]!.Trim().ToLowerInvariant();

            var fallbackBase = _config["Stripe:DefaultReturnBaseUrl"]?.Trim().TrimEnd('/')
                ?? $"{Request.Scheme}://{Request.Host}";

            var successUrl = IsValidAbsoluteHttpUrl(dto.SuccessUrl)
                ? dto.SuccessUrl!.Trim()
                : $"{fallbackBase}/orders/{order.Id}?payment=success";

            var cancelUrl = IsValidAbsoluteHttpUrl(dto.CancelUrl)
                ? dto.CancelUrl!.Trim()
                : $"{fallbackBase}/orders/{order.Id}?payment=cancelled";

            var unitAmountCents = (long)Math.Round(order.Total * 100m, MidpointRounding.AwayFromZero);
            if (unitAmountCents <= 0)
                return BadRequest(new { message = "Order total must be greater than zero." });

            var formFields = new Dictionary<string, string>
            {
                ["mode"] = "payment",
                ["success_url"] = successUrl,
                ["cancel_url"] = cancelUrl,
                ["client_reference_id"] = order.Id.ToString(),
                ["metadata[orderId]"] = order.Id.ToString(),
                ["line_items[0][price_data][currency]"] = currency,
                ["line_items[0][price_data][product_data][name]"] = $"CarPartsShop Order #{order.Id}",
                ["line_items[0][price_data][unit_amount]"] = unitAmountCents.ToString(),
                ["line_items[0][quantity]"] = "1"
            };

            if (!string.IsNullOrWhiteSpace(order.Customer?.Email))
                formFields["customer_email"] = order.Customer.Email;

            var client = _httpClientFactory.CreateClient("Stripe");
            using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.stripe.com/v1/checkout/sessions");
            req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", SecretKey);
            req.Content = new FormUrlEncodedContent(formFields);

            using var resp = await client.SendAsync(req, ct);
            var body = await resp.Content.ReadAsStringAsync(ct);

            if (!resp.IsSuccessStatusCode)
            {
                _logger.LogWarning("Stripe Checkout Session creation failed ({StatusCode}): {Body}",
                    (int)resp.StatusCode, body);
                return StatusCode(StatusCodes.Status502BadGateway,
                    new { message = "Failed to create Stripe checkout session." });
            }

            using var doc = JsonDocument.Parse(body);
            var root = doc.RootElement;
            var sessionId = root.TryGetProperty("id", out var idEl) ? idEl.GetString() : null;
            var url = root.TryGetProperty("url", out var urlEl) ? urlEl.GetString() : null;

            return Ok(new { sessionId, url });
        }

        [AllowAnonymous]
        [HttpPost("webhook")]
        public async Task<IActionResult> Webhook(CancellationToken ct)
        {
            string payload;
            using (var reader = new StreamReader(Request.Body, Encoding.UTF8))
            {
                payload = await reader.ReadToEndAsync(ct);
            }

            if (!string.IsNullOrWhiteSpace(WebhookSecret))
            {
                var sigHeader = Request.Headers["Stripe-Signature"].FirstOrDefault();
                if (!VerifyStripeSignature(payload, sigHeader, WebhookSecret!))
                {
                    _logger.LogWarning("Rejected Stripe webhook with invalid signature.");
                    return BadRequest(new { message = "Invalid Stripe signature." });
                }
            }

            JsonDocument doc;
            try
            {
                doc = JsonDocument.Parse(payload);
            }
            catch (JsonException)
            {
                return BadRequest(new { message = "Invalid JSON payload." });
            }

            using (doc)
            {
                var root = doc.RootElement;
                var eventType = root.TryGetProperty("type", out var typeEl) ? typeEl.GetString() : null;

                if (string.Equals(eventType, "checkout.session.completed", StringComparison.Ordinal))
                {
                    if (root.TryGetProperty("data", out var dataEl) &&
                        dataEl.TryGetProperty("object", out var objEl))
                    {
                        var sessionId = objEl.TryGetProperty("id", out var idEl) ? idEl.GetString() : "unknown";
                        var orderIdStr = objEl.TryGetProperty("metadata", out var metaEl) &&
                                         metaEl.TryGetProperty("orderId", out var metaOrderEl)
                            ? metaOrderEl.GetString()
                            : objEl.TryGetProperty("client_reference_id", out var refEl)
                                ? refEl.GetString()
                                : null;

                        if (int.TryParse(orderIdStr, out var orderId))
                        {
                            var order = await _db.Orders
                                .Include(o => o.StatusHistory)
                                .FirstOrDefaultAsync(o => o.Id == orderId, ct);

                            if (order != null)
                            {
                                order.StatusHistory.Add(new OrderStatusHistory
                                {
                                    Status = order.Status,
                                    ChangedAt = DateTime.UtcNow,
                                    Note = $"Stripe payment completed (session {sessionId})."
                                });
                                await _db.SaveChangesAsync(ct);
                                _logger.LogInformation(
                                    "Recorded Stripe checkout.session.completed for Order #{OrderId} (session {SessionId}).",
                                    orderId, sessionId);
                            }
                            else
                            {
                                _logger.LogWarning(
                                    "Stripe webhook referenced unknown Order #{OrderId} (session {SessionId}).",
                                    orderId, sessionId);
                            }
                        }
                    }
                }
            }

            return Ok(new { received = true });
        }

        public static bool VerifyStripeSignature(
            string payload,
            string? signatureHeader,
            string webhookSecret,
            int toleranceSeconds = 300,
            DateTimeOffset? now = null)
        {
            if (string.IsNullOrWhiteSpace(signatureHeader) || string.IsNullOrWhiteSpace(webhookSecret))
                return false;

            string? timestamp = null;
            var signatures = new List<string>();

            foreach (var part in signatureHeader.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            {
                var kv = part.Split('=', 2);
                if (kv.Length != 2) continue;

                if (kv[0] == "t")
                    timestamp = kv[1];
                else if (kv[0] == "v1")
                    signatures.Add(kv[1]);
            }

            if (string.IsNullOrWhiteSpace(timestamp) || signatures.Count == 0)
                return false;

            if (!long.TryParse(timestamp, out var unixSeconds))
                return false;

            var eventTime = DateTimeOffset.FromUnixTimeSeconds(unixSeconds);
            var currentTime = now ?? DateTimeOffset.UtcNow;
            if (Math.Abs((currentTime - eventTime).TotalSeconds) > toleranceSeconds)
                return false;

            var signedPayload = $"{timestamp}.{payload}";
            using var hmac = new HMACSHA256(Encoding.UTF8.GetBytes(webhookSecret));
            var expectedBytes = hmac.ComputeHash(Encoding.UTF8.GetBytes(signedPayload));
            var expectedHex = Convert.ToHexString(expectedBytes).ToLowerInvariant();
            var expectedUtf8 = Encoding.UTF8.GetBytes(expectedHex);

            foreach (var sig in signatures)
            {
                var candidateUtf8 = Encoding.UTF8.GetBytes(sig.ToLowerInvariant());
                if (candidateUtf8.Length == expectedUtf8.Length &&
                    CryptographicOperations.FixedTimeEquals(candidateUtf8, expectedUtf8))
                {
                    return true;
                }
            }

            return false;
        }

        private static bool IsValidAbsoluteHttpUrl(string? url)
        {
            if (string.IsNullOrWhiteSpace(url)) return false;
            return Uri.TryCreate(url.Trim(), UriKind.Absolute, out var uri) &&
                   (uri.Scheme == Uri.UriSchemeHttp || uri.Scheme == Uri.UriSchemeHttps);
        }
    }
}
