using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Admin;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/admin")]
    [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
    public class AdminAnalyticsController : ControllerBase
    {
        private readonly AppDbContext _db;

        public AdminAnalyticsController(AppDbContext db)
        {
            _db = db;
        }

        [HttpGet("analytics")]
        public async Task<ActionResult<AdminAnalyticsDto>> GetAnalytics(
            [FromQuery] int days = 30,
            CancellationToken ct = default)
        {
            days = Math.Clamp(days, 7, 365);

            var todayUtc = DateTime.UtcNow.Date;
            var startDateUtc = todayUtc.AddDays(-(days - 1));

            var orderRows = await OrderDomainRules.ExcludeCancelled(_db.Orders.AsNoTracking())
                .Where(o => o.CreatedAt >= startDateUtc)
                .Select(o => new
                {
                    o.CreatedAt,
                    o.Total
                })
                .ToListAsync(ct);

            var byDay = orderRows
                .GroupBy(o => o.CreatedAt.Date)
                .ToDictionary(
                    g => g.Key,
                    g => (Revenue: Math.Round(g.Sum(x => x.Total), 2), Orders: g.Count()));

            var revenueSeries = new List<RevenuePointDto>(days);
            for (var i = 0; i < days; i++)
            {
                var date = startDateUtc.AddDays(i);
                byDay.TryGetValue(date, out var bucket);
                revenueSeries.Add(new RevenuePointDto
                {
                    Date = date.ToString("yyyy-MM-dd"),
                    Revenue = bucket.Revenue,
                    Orders = bucket.Orders
                });
            }

            var topPartRows = await _db.OrderItems
                .AsNoTracking()
                .Where(oi => oi.Order != null &&
                             oi.Order.CreatedAt >= startDateUtc &&
                             oi.Order.Status != CarPartsShop.API.Enums.OrderStatus.Cancelled)
                .Select(oi => new
                {
                    oi.PartId,
                    oi.Quantity,
                    LineRevenue = oi.UnitPrice * oi.Quantity,
                    Name = oi.Part != null ? oi.Part.Name : $"Part #{oi.PartId}",
                    Sku = oi.Part != null ? oi.Part.Sku : string.Empty,
                    ImageUrl = oi.Part != null ? oi.Part.ImageUrl : null
                })
                .ToListAsync(ct);

            var topParts = topPartRows
                .GroupBy(x => x.PartId)
                .Select(g =>
                {
                    var first = g.First();
                    return new TopPartAnalyticsDto
                    {
                        PartId = g.Key,
                        Name = first.Name,
                        Sku = first.Sku,
                        QuantitySold = g.Sum(x => x.Quantity),
                        Revenue = Math.Round(g.Sum(x => x.LineRevenue), 2),
                        ImageUrl = first.ImageUrl
                    };
                })
                .OrderByDescending(p => p.QuantitySold)
                .ThenByDescending(p => p.Revenue)
                .Take(10)
                .ToList();

            return Ok(new AdminAnalyticsDto
            {
                Days = days,
                RevenueSeries = revenueSeries,
                TopParts = topParts
            });
        }
    }
}
