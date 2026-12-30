using System.Security.Claims;
using CarPartsShop.API.Auth;
using CarPartsShop.API.Data;
using CarPartsShop.API.DTOs.Orders;
using CarPartsShop.API.Enums;
using CarPartsShop.API.Models;
using CarPartsShop.API.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace CarPartsShop.API.Controllers
{
    [ApiController]
    [Route("api/[controller]")]
    public class OrdersController : ControllerBase
    {
        private readonly AppDbContext _db;
        private readonly IEmailService _emailService;
        private readonly ILogger<OrdersController> _logger;
        private const decimal TAX_RATE = 0.20m;

        public OrdersController(
            AppDbContext db,
            IEmailService emailService,
            ILogger<OrdersController> logger)
        {
            _db = db;
            _emailService = emailService;
            _logger = logger;
        }

        // --- helpers ---

        private bool IsStaff() =>
            User.IsInRole(Roles.Administrator) || User.IsInRole(Roles.SalesAssistant);

        private async Task<IActionResult> CancelOrderCore(Order order, CancellationToken ct)
        {
            if (order.Status == OrderStatus.Shipped || order.Status == OrderStatus.Delivered)
                return BadRequest("This order has already been shipped/delivered and cannot be cancelled.");

            if (order.Status == OrderStatus.Cancelled)
                return NoContent();

            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            try
            {
                // Restock items
                var partIds = order.Items.Select(i => i.PartId).Distinct().ToList();
                var parts = await _db.Parts
                    .Where(p => partIds.Contains(p.Id))
                    .ToDictionaryAsync(p => p.Id, ct);

                foreach (var item in order.Items)
                {
                    if (parts.TryGetValue(item.PartId, out var part))
                        part.QuantityInStock += item.Quantity;
                }

                // Update status + history
                order.Status = OrderStatus.Cancelled;
                order.StatusHistory.Add(new OrderStatusHistory
                {
                    Status = OrderStatus.Cancelled,
                    ChangedAt = DateTime.UtcNow
                });

                await _db.SaveChangesAsync(ct);
                await LogAdminAction($"Cancelled order #{order.Id}", ct);
                await tx.CommitAsync(ct);
                return NoContent();
            }
            catch (DbUpdateConcurrencyException)
            {
                await tx.RollbackAsync(ct);
                return Problem(
                    title: "Concurrency conflict",
                    detail: "The order or its stock was modified by another request. Please refresh and try again.",
                    statusCode: StatusCodes.Status409Conflict);
            }
            catch
            {
                await tx.RollbackAsync(ct);
                throw;
            }
        }

        private static bool IsValidTransition(OrderStatus current, OrderStatus next) =>
            OrderDomainRules.IsValidTransition(current, next);

        private static (string name, string email, string phone, string address) MapCustomer(Customer? c)
        {
            if (c == null) return ("-", "-", "-", "-");

            var name = string.Join(" ", new[] { c.FirstName, c.LastName }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

            var address = string.Join(" • ", new[]
            {
                c.AddressLine1,
                c.AddressLine2,
                string.Join(", ", new[] { c.City, c.State }.Where(s => !string.IsNullOrWhiteSpace(s))),
                c.PostalCode,
                c.Country
            }.Where(s => !string.IsNullOrWhiteSpace(s)));

            return (
                string.IsNullOrWhiteSpace(name) ? "-" : name,
                string.IsNullOrWhiteSpace(c.Email) ? "-" : c.Email,
                string.IsNullOrWhiteSpace(c.Phone) ? "-" : c.Phone!,
                string.IsNullOrWhiteSpace(address) ? "-" : address
            );
        }

        private static string FormatShippingSnapshot(Order order)
        {
            var segments = new[]
            {
                $"{order.ShipFirstName} {order.ShipLastName}".Trim(),
                order.ShipAddressLine1,
                order.ShipAddressLine2,
                string.Join(", ", new[] { order.ShipCity, order.ShipState }.Where(s => !string.IsNullOrWhiteSpace(s))),
                order.ShipPostalCode,
                order.ShipCountry
            }.Where(s => !string.IsNullOrWhiteSpace(s));

            return string.Join(" • ", segments);
        }

        private static bool HasShippingSnapshot(Order order) =>
            !string.IsNullOrWhiteSpace(order.ShipAddressLine1) ||
            !string.IsNullOrWhiteSpace(order.ShipCity) ||
            !string.IsNullOrWhiteSpace(order.ShipPostalCode) ||
            !string.IsNullOrWhiteSpace(order.ShipCountry);

        private sealed record PartSummary(int Id, string Name, string Sku);

        private async Task<Dictionary<int, PartSummary>> LoadPartSummariesAsync(
            IEnumerable<int> partIds,
            CancellationToken ct)
        {
            var ids = partIds.Distinct().ToList();
            if (ids.Count == 0)
                return new Dictionary<int, PartSummary>();

            return await _db.Parts
                .AsNoTracking()
                .Where(p => ids.Contains(p.Id))
                .Select(p => new PartSummary(p.Id, p.Name, p.Sku))
                .ToDictionaryAsync(p => p.Id, ct);
        }

        private static OrderResponseDto MapOrder(
            Order order,
            IReadOnlyDictionary<int, PartSummary> parts,
            bool includeHistory = false)
        {
            var (custName, custEmail, custPhone, custAddr) = MapCustomer(order.Customer);

            var hasSnapshot = HasShippingSnapshot(order);
            var snapshotName = string.Join(" ", new[] { order.ShipFirstName, order.ShipLastName }
                .Where(s => !string.IsNullOrWhiteSpace(s)));

            return new OrderResponseDto
            {
                Id = order.Id,
                CustomerId = order.CustomerId,
                CreatedAt = order.CreatedAt,
                Subtotal = order.Subtotal,
                Tax = order.Tax,
                Total = order.Total,
                PromoCode = order.PromoCode,
                DiscountAmount = order.DiscountAmount,
                Status = order.Status.ToString(),
                Items = order.Items.Select(oi =>
                {
                    parts.TryGetValue(oi.PartId, out var part);
                    return new OrderItemResponseDto
                    {
                        PartId = oi.PartId,
                        PartName = part?.Name ?? $"Part #{oi.PartId}",
                        Sku = part?.Sku ?? string.Empty,
                        UnitPrice = oi.UnitPrice,
                        Quantity = oi.Quantity,
                        LineTotal = oi.UnitPrice * oi.Quantity
                    };
                }).ToList(),
                StatusHistory = includeHistory
                    ? order.StatusHistory
                        .OrderBy(h => h.ChangedAt)
                        .Select(h => new OrderStatusHistoryDto
                        {
                            Status = h.Status.ToString(),
                            ChangedAt = h.ChangedAt
                        })
                        .ToList()
                    : null,
                CustomerName = hasSnapshot && !string.IsNullOrWhiteSpace(snapshotName) ? snapshotName : custName,
                CustomerEmail = custEmail,
                CustomerPhone = !string.IsNullOrWhiteSpace(order.ShipPhone) ? order.ShipPhone! : custPhone,
                DeliveryAddress = hasSnapshot ? FormatShippingSnapshot(order) : custAddr,
                PaymentMethod = order.PaymentMethod ?? string.Empty
            };
        }

        // --- endpoints ---

        public sealed class OrderEstimateRequestDto
        {
            public List<CreateOrderItemDto> Items { get; set; } = new();
            public string? PromoCode { get; set; }
        }

        [AllowAnonymous]
        [HttpPost("estimate")]
        public async Task<IActionResult> EstimateOrder(
            [FromBody] OrderEstimateRequestDto dto,
            CancellationToken ct = default)
        {
            var validItems = (dto.Items ?? new List<CreateOrderItemDto>())
                .Where(i => i.PartId > 0 && i.Quantity > 0)
                .ToList();

            var grouped = OrderDomainRules.AggregateItems(validItems);
            var partIds = grouped.Select(g => g.PartId).ToList();

            decimal subtotal = 0m;
            if (partIds.Count > 0)
            {
                var prices = await _db.Parts
                    .AsNoTracking()
                    .Where(p => partIds.Contains(p.Id))
                    .Select(p => new { p.Id, p.Price })
                    .ToDictionaryAsync(p => p.Id, p => p.Price, ct);

                foreach (var item in grouped)
                {
                    if (prices.TryGetValue(item.PartId, out var price))
                        subtotal += price * item.Quantity;
                }
            }

            PromoCode? promo = null;
            if (!string.IsNullOrWhiteSpace(dto.PromoCode))
            {
                var normalized = PromoDomainRules.NormalizeCode(dto.PromoCode);
                promo = await _db.PromoCodes
                    .AsNoTracking()
                    .FirstOrDefaultAsync(p => p.Code == normalized, ct);
            }

            var estimate = OrderDomainRules.CalculateEstimate(subtotal, dto.PromoCode, promo);
            return Ok(estimate);
        }

        [AllowAnonymous]
        [HttpGet("track")]
        public async Task<IActionResult> TrackOrder(
            [FromQuery] int orderId,
            [FromQuery] string? email,
            CancellationToken ct = default)
        {
            if (orderId <= 0 || string.IsNullOrWhiteSpace(email))
                return NotFound(new { message = "Order not found." });

            var order = await _db.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.Items)
                .Include(o => o.StatusHistory)
                .FirstOrDefaultAsync(o => o.Id == orderId, ct);

            if (order == null || !OrderDomainRules.MatchesTrackingEmail(email, order.Customer?.Email))
                return NotFound(new { message = "Order not found." });

            var deliveredAt = order.StatusHistory
                .Where(h => h.Status == OrderStatus.Delivered)
                .OrderByDescending(h => h.ChangedAt)
                .Select(h => (DateTime?)h.ChangedAt)
                .FirstOrDefault();

            var estimatedDelivery = OrderDomainRules.EstimateDeliveryUtc(order.CreatedAt, order.Status, deliveredAt);

            var history = order.StatusHistory
                .OrderBy(h => h.ChangedAt)
                .Select(h => new
                {
                    status = h.Status.ToString(),
                    note = h.Note,
                    createdAt = h.ChangedAt
                })
                .ToList();

            var shippingCity = !string.IsNullOrWhiteSpace(order.ShipCity)
                ? order.ShipCity
                : order.Customer?.City;

            return Ok(new
            {
                orderId = order.Id,
                status = order.Status.ToString(),
                createdAt = order.CreatedAt,
                estimatedDelivery,
                itemCount = order.Items.Sum(i => i.Quantity),
                subtotal = order.Subtotal,
                discountAmount = order.DiscountAmount,
                total = order.Total,
                paymentMethod = order.PaymentMethod,
                shippingCity = shippingCity ?? string.Empty,
                history
            });
        }

        [HttpGet("my")]
        [Authorize(Roles = Roles.Customer)]
        [ProducesResponseType(typeof(IEnumerable<OrderResponseDto>), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<IEnumerable<OrderResponseDto>>> GetMyOrders(CancellationToken ct)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var customer = await _db.Customers
                .AsNoTracking()
                .FirstOrDefaultAsync(c => c.UserId == userId, ct);

            if (customer == null)
                return NotFound("Customer profile not found.");

            var orders = await _db.Orders
                .AsNoTracking()
                .Where(o => o.CustomerId == customer.Id)
                .Include(o => o.Customer)
                .Include(o => o.Items)
                .OrderByDescending(o => o.CreatedAt)
                .ToListAsync(ct);

            var parts = await LoadPartSummariesAsync(
                orders.SelectMany(o => o.Items.Select(i => i.PartId)),
                ct);

            return Ok(orders.Select(o => MapOrder(o, parts)).ToList());
        }

        [HttpGet("recent")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [ProducesResponseType(typeof(IEnumerable<OrderResponseDto>), StatusCodes.Status200OK)]
        public async Task<ActionResult<IEnumerable<OrderResponseDto>>> GetRecentOrders(
            [FromQuery] int limit = 10,
            CancellationToken ct = default)
        {
            if (limit <= 0 || limit > 100) limit = 10;

            var orders = await _db.Orders
                .AsNoTracking()
                .Include(o => o.Items)
                .Include(o => o.Customer)
                .OrderByDescending(o => o.CreatedAt)
                .Take(limit)
                .ToListAsync(ct);

            var parts = await LoadPartSummariesAsync(
                orders.SelectMany(o => o.Items.Select(i => i.PartId)),
                ct);

            return Ok(orders.Select(o => MapOrder(o, parts)).ToList());
        }

        [HttpPost]
        [Authorize(Roles = Roles.Customer)]
        [ProducesResponseType(typeof(OrderResponseDto), StatusCodes.Status201Created)]
        [ProducesResponseType(StatusCodes.Status400BadRequest)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<OrderResponseDto>> CreateOrder(
            [FromBody] CreateOrderDto dto,
            CancellationToken ct)
        {
            if (dto.Items == null || dto.Items.Count == 0)
                return BadRequest("Order must contain at least one item.");

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (string.IsNullOrEmpty(userId)) return Unauthorized();

            var customer = await _db.Customers.FirstOrDefaultAsync(c => c.UserId == userId, ct);
            if (customer == null) return NotFound("Customer profile not found.");

            // Validate item quantities and aggregate duplicate PartIds to prevent stock bypass
            foreach (var item in dto.Items)
            {
                if (item.PartId <= 0)
                    return BadRequest("Invalid PartId.");
                if (item.Quantity <= 0)
                    return BadRequest("Quantity must be positive.");
            }

            var groupedItems = OrderDomainRules.AggregateItems(dto.Items);

            var pm = (dto.PaymentMethod ?? "Cash").Trim();
            if (!OrderDomainRules.IsSupportedPaymentMethod(pm))
                return BadRequest("Unsupported payment method.");

            var shippingMethod = string.IsNullOrWhiteSpace(dto.ShippingMethod)
                ? "Standard"
                : dto.ShippingMethod.Trim();

            // Shipping snapshot
            string? shipFirst, shipLast, shipLine1, shipLine2,
                    shipCity, shipState, shipPostal, shipCountry, shipPhone;

            if (dto.UseSavedAddress)
            {
                var hasSaved =
                    !string.IsNullOrWhiteSpace(customer.AddressLine1) ||
                    !string.IsNullOrWhiteSpace(customer.City) ||
                    !string.IsNullOrWhiteSpace(customer.PostalCode) ||
                    !string.IsNullOrWhiteSpace(customer.Country);

                if (!hasSaved)
                    return BadRequest("No saved address on file.");

                shipFirst = customer.FirstName;
                shipLast = customer.LastName;
                shipLine1 = customer.AddressLine1;
                shipLine2 = customer.AddressLine2;
                shipCity = customer.City;
                shipState = customer.State;
                shipPostal = customer.PostalCode;
                shipCountry = customer.Country;
                shipPhone = customer.Phone;
            }
            else
            {
                var a = dto.ShippingAddressOverride;
                if (a is null)
                    return BadRequest("Shipping address is required.");

                if (string.IsNullOrWhiteSpace(a.AddressLine1) ||
                    string.IsNullOrWhiteSpace(a.City) ||
                    string.IsNullOrWhiteSpace(a.PostalCode) ||
                    string.IsNullOrWhiteSpace(a.Country))
                    return BadRequest("AddressLine1, City, PostalCode and Country are required.");

                shipFirst = string.IsNullOrWhiteSpace(a.FirstName) ? customer.FirstName : a.FirstName.Trim();
                shipLast = string.IsNullOrWhiteSpace(a.LastName) ? customer.LastName : a.LastName.Trim();
                shipLine1 = a.AddressLine1.Trim();
                shipLine2 = a.AddressLine2?.Trim();
                shipCity = a.City.Trim();
                shipState = a.State?.Trim();
                shipPostal = a.PostalCode.Trim();
                shipCountry = a.Country.Trim();
                shipPhone = string.IsNullOrWhiteSpace(a.Phone) ? customer.Phone : a.Phone.Trim();
            }

            var partIds = groupedItems.Select(i => i.PartId).ToList();
            var parts = await _db.Parts
                .Where(p => partIds.Contains(p.Id))
                .ToDictionaryAsync(p => p.Id, ct);

            decimal subtotal = 0m;
            var orderItems = new List<OrderItem>(groupedItems.Count);

            foreach (var item in groupedItems)
            {
                if (!parts.TryGetValue(item.PartId, out var part))
                    return NotFound($"Part {item.PartId} not found.");
                if (part.QuantityInStock < item.Quantity)
                    return BadRequest($"Not enough stock for PartId {item.PartId}. Requested {item.Quantity}, available {part.QuantityInStock}.");

                subtotal += part.Price * item.Quantity;

                orderItems.Add(new OrderItem
                {
                    PartId = part.Id,
                    Quantity = item.Quantity,
                    UnitPrice = part.Price
                });

                part.QuantityInStock -= item.Quantity;
            }

            PromoCode? appliedPromo = null;
            decimal discountAmount = 0m;
            if (!string.IsNullOrWhiteSpace(dto.PromoCode))
            {
                var normalizedPromo = PromoDomainRules.NormalizeCode(dto.PromoCode);
                appliedPromo = await _db.PromoCodes.FirstOrDefaultAsync(p => p.Code == normalizedPromo, ct);
                var promoCheck = PromoDomainRules.Validate(appliedPromo, subtotal);
                if (!promoCheck.Valid)
                    return BadRequest(promoCheck.Message);

                discountAmount = promoCheck.DiscountAmount;
                appliedPromo!.TimesUsed += 1;
            }

            var discountedSubtotal = Math.Max(0m, subtotal - discountAmount);
            var tax = Math.Round(discountedSubtotal * TAX_RATE, 2, MidpointRounding.AwayFromZero);
            var total = Math.Max(0m, discountedSubtotal + tax);

            var historyNotes = new List<string>();
            if (OrderDomainRules.IsDemoCardPayment(pm))
                historyNotes.Add(OrderDomainRules.BuildDemoCardHistoryNote());
            if (appliedPromo != null)
                historyNotes.Add($"Promo code {appliedPromo.Code} applied (-${discountAmount:0.00}, {appliedPromo.DiscountPercent}% off).");

            var order = new Order
            {
                CustomerId = customer.Id,
                Customer = customer,
                CreatedAt = DateTime.UtcNow,
                Subtotal = subtotal,
                Tax = tax,
                Total = total,
                PromoCode = appliedPromo?.Code,
                DiscountAmount = discountAmount,
                Status = OrderStatus.Pending,
                Items = orderItems,
                StatusHistory = new List<OrderStatusHistory>
                {
                    new OrderStatusHistory
                    {
                        Status = OrderStatus.Pending,
                        ChangedAt = DateTime.UtcNow,
                        Note = historyNotes.Count > 0 ? string.Join(" ", historyNotes) : null
                    }
                },
                ShipFirstName = shipFirst,
                ShipLastName = shipLast,
                ShipAddressLine1 = shipLine1,
                ShipAddressLine2 = shipLine2,
                ShipCity = shipCity,
                ShipState = shipState,
                ShipPostalCode = shipPostal,
                ShipCountry = shipCountry,
                ShipPhone = shipPhone,
                ShippingMethod = shippingMethod,
                PaymentMethod = pm
            };

            await using var tx = await _db.Database.BeginTransactionAsync(ct);
            try
            {
                _db.Orders.Add(order);
                await _db.SaveChangesAsync(ct);
                await tx.CommitAsync(ct);
            }
            catch (DbUpdateConcurrencyException)
            {
                await tx.RollbackAsync(ct);
                return Problem(
                    title: "Stock changed",
                    detail: "Stock for one or more items changed while placing your order. Please try again.",
                    statusCode: StatusCodes.Status409Conflict);
            }
            catch
            {
                await tx.RollbackAsync(ct);
                throw;
            }

            var partSummaries = parts.ToDictionary(
                kv => kv.Key,
                kv => new PartSummary(kv.Value.Id, kv.Value.Name, kv.Value.Sku));

            // Best-effort order confirmation email; never fail order creation on email error
            if (!string.IsNullOrWhiteSpace(customer.Email))
            {
                var emailItems = order.Items
                    .Select(i =>
                    {
                        var name = partSummaries.TryGetValue(i.PartId, out var ps) ? ps.Name : $"Part #{i.PartId}";
                        return new OrderEmailLineItem(name, i.Quantity, i.UnitPrice);
                    })
                    .ToList();

                var customerName = string.Join(" ", new[] { shipFirst, shipLast }.Where(s => !string.IsNullOrWhiteSpace(s)));
                try
                {
                    await _emailService.SendOrderConfirmationEmailAsync(
                        customer.Email,
                        customerName,
                        order.Id,
                        order.Subtotal,
                        order.Tax,
                        order.Total,
                        emailItems,
                        CancellationToken.None);
                }
                catch (Exception ex)
                {
                    _logger.LogWarning(ex, "Order confirmation email failed for Order #{OrderId}.", order.Id);
                }
            }

            var response = MapOrder(order, partSummaries);
            return CreatedAtAction(nameof(GetOrderById), new { id = order.Id }, response);
        }

        [HttpDelete("{id:int}")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant},{Roles.Customer}")]
        public async Task<IActionResult> CancelOrder(int id, CancellationToken ct)
        {
            var order = await _db.Orders
                .Include(o => o.Items)
                .Include(o => o.Customer)
                .FirstOrDefaultAsync(o => o.Id == id, ct);

            if (order == null) return NotFound();

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!OrderDomainRules.CanAccessOrder(IsStaff(), userId, order.Customer?.UserId))
                return Forbid();

            return await CancelOrderCore(order, ct);
        }

        [HttpGet("{id:int}")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant},{Roles.Customer}")]
        [ProducesResponseType(typeof(OrderResponseDto), StatusCodes.Status200OK)]
        [ProducesResponseType(StatusCodes.Status404NotFound)]
        public async Task<ActionResult<OrderResponseDto>> GetOrderById(
            int id,
            [FromQuery] bool includeHistory = false,
            CancellationToken ct = default)
        {
            IQueryable<Order> query = _db.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.Items);

            if (includeHistory)
                query = query.Include(o => o.StatusHistory);

            var order = await query.FirstOrDefaultAsync(o => o.Id == id, ct);
            if (order == null) return NotFound();

            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);
            if (!OrderDomainRules.CanAccessOrder(IsStaff(), userId, order.Customer?.UserId))
                return Forbid();

            var parts = await LoadPartSummariesAsync(order.Items.Select(i => i.PartId), ct);
            return Ok(MapOrder(order, parts, includeHistory));
        }

        [HttpGet("/api/customers/{customerId:int}/orders")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [ProducesResponseType(typeof(IEnumerable<OrderResponseDto>), StatusCodes.Status200OK)]
        public async Task<ActionResult<IEnumerable<OrderResponseDto>>> GetOrdersForCustomer(
            int customerId,
            CancellationToken ct)
        {
            var orders = await _db.Orders
                .AsNoTracking()
                .Where(o => o.CustomerId == customerId)
                .Include(o => o.Customer)
                .Include(o => o.Items)
                .OrderByDescending(o => o.CreatedAt)
                .ToListAsync(ct);

            var parts = await LoadPartSummariesAsync(
                orders.SelectMany(o => o.Items.Select(i => i.PartId)),
                ct);

            return Ok(orders.Select(o => MapOrder(o, parts)).ToList());
        }

        [HttpGet]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        [ProducesResponseType(typeof(IEnumerable<OrderResponseDto>), StatusCodes.Status200OK)]
        public async Task<ActionResult<IEnumerable<OrderResponseDto>>> GetAllOrders(
            [FromQuery] int page = 1,
            [FromQuery] int pageSize = 10,
            [FromQuery] string? customerName = null,
            [FromQuery] int? customerId = null,
            [FromQuery] DateTime? from = null,
            [FromQuery] DateTime? to = null,
            CancellationToken ct = default)
        {
            if (page < 1) page = 1;
            if (pageSize < 1 || pageSize > 100) pageSize = 10;

            var query = _db.Orders
                .AsNoTracking()
                .Include(o => o.Customer)
                .Include(o => o.Items)
                .AsQueryable();

            if (!string.IsNullOrWhiteSpace(customerName))
            {
                var term = customerName.Trim().ToLower();
                query = query.Where(o =>
                    o.Customer != null &&
                    (o.Customer.FirstName.ToLower().Contains(term) ||
                     o.Customer.LastName.ToLower().Contains(term)));
            }

            if (customerId.HasValue)
                query = query.Where(o => o.CustomerId == customerId.Value);

            if (from.HasValue)
            {
                var fromUtc = from.Value.Kind == DateTimeKind.Unspecified
                    ? DateTime.SpecifyKind(from.Value, DateTimeKind.Utc)
                    : from.Value.ToUniversalTime();
                query = query.Where(o => o.CreatedAt >= fromUtc);
            }

            if (to.HasValue)
            {
                var toUtc = to.Value.Kind == DateTimeKind.Unspecified
                    ? DateTime.SpecifyKind(to.Value, DateTimeKind.Utc)
                    : to.Value.ToUniversalTime();
                query = query.Where(o => o.CreatedAt <= toUtc);
            }

            var total = await query.CountAsync(ct);

            var orders = await query
                .OrderByDescending(o => o.CreatedAt)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync(ct);

            var parts = await LoadPartSummariesAsync(
                orders.SelectMany(o => o.Items.Select(i => i.PartId)),
                ct);

            Response.Headers["X-Total-Count"] = total.ToString();
            return Ok(orders.Select(o => MapOrder(o, parts)).ToList());
        }

        [HttpPatch("{id:int}/status")]
        [Authorize(Roles = $"{Roles.Administrator},{Roles.SalesAssistant}")]
        public async Task<IActionResult> UpdateOrderStatus(
            int id,
            [FromBody] UpdateOrderStatusDto dto,
            CancellationToken ct)
        {
            if (string.IsNullOrWhiteSpace(dto.Status) ||
                !Enum.TryParse<OrderStatus>(dto.Status.Trim(), true, out var newStatus) ||
                !Enum.IsDefined(newStatus))
                return BadRequest("Invalid status value.");

            var order = await _db.Orders
                .Include(o => o.Items)
                .FirstOrDefaultAsync(o => o.Id == id, ct);

            if (order == null) return NotFound();

            if (order.Status == newStatus) return NoContent();

            if (newStatus == OrderStatus.Cancelled)
                return await CancelOrderCore(order, ct);

            if (order.Status == OrderStatus.Cancelled)
                return BadRequest("A cancelled order cannot change status.");

            if (order.Status == OrderStatus.Delivered)
                return BadRequest("Delivered orders cannot change status.");

            if (!IsValidTransition(order.Status, newStatus))
                return BadRequest($"Cannot transition order status from {order.Status} to {newStatus}.");

            order.Status = newStatus;
            order.StatusHistory.Add(new OrderStatusHistory
            {
                Status = newStatus,
                ChangedAt = DateTime.UtcNow
            });

            await _db.SaveChangesAsync(ct);
            await LogAdminAction($"Changed order #{order.Id} status to {newStatus}", ct);

            return NoContent();
        }

        private async Task LogAdminAction(string action, CancellationToken ct = default)
        {
            var userId = User.FindFirstValue(ClaimTypes.NameIdentifier) ?? "unknown";
            var userEmail = User.Identity?.Name ?? "unknown";

            _db.AdminLogs.Add(new AdminLog
            {
                Timestamp = DateTime.UtcNow,
                PerformedById = userId,
                PerformedByEmail = userEmail,
                Action = action
            });

            await _db.SaveChangesAsync(ct);
        }
    }
}
