namespace CarPartsShop.API.Services
{
    public sealed record OrderEmailLineItem(string Name, int Quantity, decimal UnitPrice);

    public interface IEmailService
    {
        bool IsConfigured { get; }

        Task SendPasswordResetEmailAsync(
            string toEmail,
            string firstName,
            string resetToken,
            CancellationToken ct = default);

        Task SendOrderConfirmationEmailAsync(
            string toEmail,
            string customerName,
            int orderId,
            decimal subtotal,
            decimal tax,
            decimal total,
            IReadOnlyList<OrderEmailLineItem> items,
            CancellationToken ct = default);

        Task SendBackInStockEmailAsync(
            string toEmail,
            int partId,
            string partName,
            string partSku,
            CancellationToken ct = default);
    }
}
