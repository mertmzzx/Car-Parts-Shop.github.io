using System.Net.Mail;

namespace CarPartsShop.API.Services
{
    public static class StockAlertDomainRules
    {
        public static bool IsRestockTransition(int previousStock, int newStock) =>
            previousStock <= 0 && newStock > 0;

        public static string NormalizeEmail(string? email) =>
            string.IsNullOrWhiteSpace(email) ? string.Empty : email.Trim().ToLowerInvariant();

        public static bool IsValidEmail(string? email)
        {
            var normalized = NormalizeEmail(email);
            if (string.IsNullOrEmpty(normalized) || normalized.Length > 200)
                return false;

            try
            {
                var addr = new MailAddress(normalized);
                return string.Equals(addr.Address, normalized, StringComparison.OrdinalIgnoreCase);
            }
            catch
            {
                return false;
            }
        }

        public static int ClampLogTake(int take) =>
            take <= 0 ? 10 : Math.Clamp(take, 1, 250);
    }
}
