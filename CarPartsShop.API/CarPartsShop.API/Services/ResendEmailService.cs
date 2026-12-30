using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;

namespace CarPartsShop.API.Services
{
    public class ResendEmailService : IEmailService
    {
        private readonly HttpClient _http;
        private readonly string? _apiKey;
        private readonly string? _fromAddress;
        private readonly string? _resetUrlBase;
        private readonly ILogger<ResendEmailService> _logger;

        public ResendEmailService(
            HttpClient http,
            IConfiguration config,
            ILogger<ResendEmailService> logger)
        {
            _http = http;
            _logger = logger;
            _apiKey = config["Email:ResendApiKey"]?.Trim();
            _fromAddress = config["Email:FromAddress"]?.Trim();
            _resetUrlBase = config["Email:PasswordResetUrlBase"]?.Trim();
        }

        public bool IsConfigured =>
            !string.IsNullOrWhiteSpace(_apiKey) &&
            !string.IsNullOrWhiteSpace(_fromAddress);

        public async Task SendPasswordResetEmailAsync(
            string toEmail,
            string firstName,
            string resetToken,
            CancellationToken ct = default)
        {
            var safeName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(firstName) ? "Customer" : firstName);
            var safeToken = WebUtility.HtmlEncode(resetToken);

            var actionHtml = !string.IsNullOrWhiteSpace(_resetUrlBase)
                ? $"<p><a href=\"{WebUtility.HtmlEncode(_resetUrlBase)}?email={Uri.EscapeDataString(toEmail)}&amp;token={Uri.EscapeDataString(resetToken)}\">Reset your password</a></p>"
                : string.Empty;

            var html =
                $"<p>Hello {safeName},</p>" +
                "<p>We received a request to reset your CarPartsShop password.</p>" +
                actionHtml +
                $"<p>Your reset token is:</p><pre style=\"padding:8px;background:#f4f4f4;\">{safeToken}</pre>" +
                "<p>If you did not request this, you can safely ignore this email.</p>";

            await SendAsync(toEmail, "Reset your CarPartsShop password", html, "password-reset", ct);
        }

        public async Task SendOrderConfirmationEmailAsync(
            string toEmail,
            string customerName,
            int orderId,
            decimal subtotal,
            decimal tax,
            decimal total,
            IReadOnlyList<OrderEmailLineItem> items,
            CancellationToken ct = default)
        {
            var safeName = WebUtility.HtmlEncode(string.IsNullOrWhiteSpace(customerName) ? "Customer" : customerName);
            var rows = new StringBuilder();
            foreach (var item in items)
            {
                var lineTotal = item.Quantity * item.UnitPrice;
                rows.Append("<tr>")
                    .Append($"<td style=\"padding:4px 8px;border-bottom:1px solid #eee;\">{WebUtility.HtmlEncode(item.Name)}</td>")
                    .Append($"<td style=\"padding:4px 8px;border-bottom:1px solid #eee;text-align:right;\">{item.Quantity}</td>")
                    .Append($"<td style=\"padding:4px 8px;border-bottom:1px solid #eee;text-align:right;\">${lineTotal:0.00}</td>")
                    .Append("</tr>");
            }

            var html =
                $"<h2>Order Confirmation #{orderId}</h2>" +
                $"<p>Hi {safeName}, thank you for shopping with CarPartsShop!</p>" +
                "<table style=\"width:100%;border-collapse:collapse;margin:16px 0;\">" +
                "<thead><tr><th style=\"text-align:left;padding:4px 8px;border-bottom:2px solid #ddd;\">Part</th>" +
                "<th style=\"text-align:right;padding:4px 8px;border-bottom:2px solid #ddd;\">Qty</th>" +
                "<th style=\"text-align:right;padding:4px 8px;border-bottom:2px solid #ddd;\">Line Total</th></tr></thead>" +
                $"<tbody>{rows}</tbody></table>" +
                $"<p><strong>Subtotal:</strong> ${subtotal:0.00}<br/>" +
                $"<strong>Tax:</strong> ${tax:0.00}<br/>" +
                $"<strong>Total:</strong> ${total:0.00}</p>";

            await SendAsync(toEmail, $"CarPartsShop Order Confirmation #{orderId}", html, $"order-{orderId}", ct);
        }

        public async Task SendBackInStockEmailAsync(
            string toEmail,
            int partId,
            string partName,
            string partSku,
            CancellationToken ct = default)
        {
            var safeName = WebUtility.HtmlEncode(partName);
            var safeSku = WebUtility.HtmlEncode(partSku);
            var html =
                $"<h2>Back in Stock: {safeName}</h2>" +
                $"<p>Good news! <strong>{safeName}</strong> (SKU: {safeSku}) is back in stock at CarPartsShop.</p>" +
                "<p>Visit our store to reserve yours while supplies last.</p>";

            await SendAsync(toEmail, $"Back in stock: {partName}", html, $"stock-alert-{partId}", ct);
        }

        private async Task SendAsync(
            string toEmail,
            string subject,
            string htmlBody,
            string tag,
            CancellationToken ct)
        {
            if (!IsConfigured)
            {
                _logger.LogInformation(
                    "Email service not configured; skipped outbound email ({Tag}) to {Recipient} with subject '{Subject}'.",
                    tag, toEmail, subject);
                return;
            }

            try
            {
                using var req = new HttpRequestMessage(HttpMethod.Post, "https://api.resend.com/emails");
                req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _apiKey);
                req.Content = JsonContent.Create(new
                {
                    from = _fromAddress,
                    to = new[] { toEmail },
                    subject,
                    html = htmlBody
                });

                using var resp = await _http.SendAsync(req, ct);
                if (!resp.IsSuccessStatusCode)
                {
                    var body = await resp.Content.ReadAsStringAsync(ct);
                    _logger.LogWarning(
                        "Resend email API returned {StatusCode} for {Tag} to {Recipient}: {Body}",
                        (int)resp.StatusCode, tag, toEmail, body);
                }
                else
                {
                    _logger.LogInformation("Sent email ({Tag}) to {Recipient}.", tag, toEmail);
                }
            }
            catch (Exception ex)
            {
                _logger.LogWarning(ex, "Failed to send email ({Tag}) to {Recipient}.", tag, toEmail);
            }
        }
    }
}
