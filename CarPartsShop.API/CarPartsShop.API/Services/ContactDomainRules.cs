namespace CarPartsShop.API.Services
{
    public static class ContactDomainRules
    {
        public const string New = "New";
        public const string Replied = "Replied";
        public const string Archived = "Archived";

        public static bool TryNormalizeStatus(string? rawStatus, out string normalized)
        {
            normalized = string.Empty;
            if (string.IsNullOrWhiteSpace(rawStatus)) return false;

            switch (rawStatus.Trim().ToLowerInvariant())
            {
                case "new":
                    normalized = New;
                    return true;
                case "replied":
                    normalized = Replied;
                    return true;
                case "archived":
                    normalized = Archived;
                    return true;
                default:
                    return false;
            }
        }
    }
}
