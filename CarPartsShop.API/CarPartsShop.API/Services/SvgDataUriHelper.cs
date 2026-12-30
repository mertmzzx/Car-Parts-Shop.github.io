using System.Net;

namespace CarPartsShop.API.Services
{
    public static class SvgDataUriHelper
    {
        public static string BuildPlaceholderDataUri(string text)
        {
            var svg =
$@"<svg xmlns='http://www.w3.org/2000/svg' width='400' height='300'>
  <rect width='100%' height='100%' fill='#e9ecef'/>
  <text x='50%' y='50%' dominant-baseline='middle' text-anchor='middle'
        font-family='Arial, Helvetica, sans-serif' font-size='20' fill='#6c757d'>{WebUtility.HtmlEncode(text)}</text>
</svg>";
            return "data:image/svg+xml;utf8," + Uri.EscapeDataString(svg);
        }

        public static string? EncodeHashIfSvgDataUri(string? url)
        {
            if (string.IsNullOrEmpty(url))
                return url;

            if (url.StartsWith("data:image/svg+xml", StringComparison.OrdinalIgnoreCase) && url.Contains('#'))
                return url.Replace("#", "%23", StringComparison.Ordinal);

            return url;
        }
    }
}
