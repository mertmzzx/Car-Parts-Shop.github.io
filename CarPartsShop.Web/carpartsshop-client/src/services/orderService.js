import api from "./http";

function toOrderItems(items = []) {
  return items
    .map((i) => {
      const partId = i.partId ?? i.id;
      const rawQty = i.quantity ?? i.qty;
      const qtyNum = Number(rawQty);

      return {
        partId,
        quantity: Number.isFinite(qtyNum) && qtyNum > 0 ? qtyNum : 1,
      };
    })
    .filter((x) => Number.isFinite(x.partId));
}

export async function placeOrder({
  items,
  useSavedAddress,
  addressOverride,
  shippingMethod,
  paymentMethod,
  promoCode,
}) {
  const orderItems = toOrderItems(items);
  if (!orderItems.length) {
    throw new Error("Your cart is empty or invalid.");
  }

  const payload = {
    items: orderItems,
    useSavedAddress: !!useSavedAddress,
    shippingMethod: shippingMethod || "Standard",
    shippingAddressOverride: useSavedAddress ? null : addressOverride || null,
    paymentMethod: paymentMethod || "Cash",
    promoCode: promoCode ? String(promoCode).trim().toUpperCase() : null,
  };

  const { data } = await api.post("/api/orders", payload);
  return normalizeOrder(data);
}

/** Normalize an order coming from the API into a camelCased object */
function normalizeOrder(o) {
  if (!o) return null;
  return {
    id: o.Id ?? o.id,
    customerId: o.CustomerId ?? o.customerId,
    createdAt: o.CreatedAt ?? o.createdAt,
    subtotal: Number(o.Subtotal ?? o.subtotal ?? 0),
    tax: Number(o.Tax ?? o.tax ?? 0),
    total: Number(o.Total ?? o.total ?? 0),
    status: String(o.Status ?? o.status ?? "").trim(),
    paymentMethod: String(o.PaymentMethod ?? o.paymentMethod ?? "").trim(),
    shippingMethod: String(o.ShippingMethod ?? o.shippingMethod ?? "").trim(),
    items: (o.Items ?? o.items ?? []).map((it) => ({
      partId: it.PartId ?? it.partId,
      partName: it.PartName ?? it.partName,
      sku: it.Sku ?? it.sku,
      unitPrice: Number(it.UnitPrice ?? it.unitPrice ?? 0),
      quantity: Number(it.Quantity ?? it.quantity ?? 0),
      lineTotal: Number(it.LineTotal ?? it.lineTotal ?? 0),
    })),
    customerName: o.CustomerName ?? o.customerName ?? "",
    customerEmail: o.CustomerEmail ?? o.customerEmail ?? "",
    customerPhone: o.CustomerPhone ?? o.customerPhone ?? "",
    deliveryAddress: o.DeliveryAddress ?? o.deliveryAddress ?? "",
  };
}

export async function getMyOrders() {
  try {
    const { data } = await api.get("/api/orders/my");
    const list = Array.isArray(data) ? data : (data?.items ?? []);
    return list.map(normalizeOrder);
  } catch (err) {
    if (err?.response?.status === 404) {
      return [];
    }
    throw err;
  }
}

export async function getOrderById(id) {
  const { data } = await api.get(`/api/orders/${id}`);
  return normalizeOrder(data);
}

/** Public order tracking: GET /api/orders/track?orderId={id}&email={email} */
export async function trackOrder({ orderId, email }) {
  const { data } = await api.get("/api/orders/track", {
    params: {
      orderId: String(orderId || "").trim(),
      email: String(email || "").trim(),
    },
  });
  return {
    orderId: data?.orderId ?? data?.OrderId ?? orderId,
    status: String(data?.status ?? data?.Status ?? "").trim(),
    createdAt: data?.createdAt ?? data?.CreatedAt ?? null,
    estimatedDelivery: data?.estimatedDelivery ?? data?.EstimatedDelivery ?? null,
    itemCount: Number(data?.itemCount ?? data?.ItemCount ?? 0),
    subtotal: Number(data?.subtotal ?? data?.Subtotal ?? 0),
    discountAmount: Number(data?.discountAmount ?? data?.DiscountAmount ?? 0),
    total: Number(data?.total ?? data?.Total ?? 0),
    paymentMethod: String(data?.paymentMethod ?? data?.PaymentMethod ?? "").trim(),
    shippingCity: String(data?.shippingCity ?? data?.ShippingCity ?? "").trim(),
    history: (Array.isArray(data?.history ?? data?.History) ? (data.history ?? data.History) : []).map(
      (h) => ({
        status: String(h?.status ?? h?.Status ?? "").trim(),
        note: String(h?.note ?? h?.Note ?? "").trim(),
        createdAt: h?.createdAt ?? h?.CreatedAt ?? null,
      })
    ),
  };
}

/**
 * POST /api/orders/estimate
 * body: { items: [{ partId, quantity }], promoCode? }
 */
export async function estimateOrder({ items, promoCode }) {
  const orderItems = toOrderItems(items);
  const { data } = await api.post("/api/orders/estimate", {
    items: orderItems,
    promoCode: promoCode ? String(promoCode).trim().toUpperCase() : null,
  });
  return {
    subtotal: Number(data?.subtotal ?? data?.Subtotal ?? 0),
    discountAmount: Number(data?.discountAmount ?? data?.DiscountAmount ?? 0),
    promoCode: data?.promoCode ?? data?.PromoCode ?? null,
    promoValid: Boolean(data?.promoValid ?? data?.PromoValid),
    promoMessage: data?.promoMessage ?? data?.PromoMessage ?? "",
    shippingCost: Number(data?.shippingCost ?? data?.ShippingCost ?? 0),
    taxAmount: Number(data?.taxAmount ?? data?.TaxAmount ?? 0),
    total: Number(data?.total ?? data?.Total ?? 0),
    freeShippingThreshold: Number(
      data?.freeShippingThreshold ?? data?.FreeShippingThreshold ?? 150
    ),
    remainingForFreeShipping: Number(
      data?.remainingForFreeShipping ?? data?.RemainingForFreeShipping ?? 0
    ),
  };
}

/** POST /api/orders/{id}/return-request body { reason, details } -> 201 */
export async function createReturnRequest(orderId, { reason, details }) {
  const { data } = await api.post(`/api/orders/${orderId}/return-request`, {
    reason: String(reason || "").trim(),
    details: String(details || "").trim(),
  });
  return data;
}

/** GET /api/orders/my-returns -> ReturnRequest[] */
export async function getMyReturns() {
  const { data } = await api.get("/api/orders/my-returns");
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list.map((r) => ({
    id: r.id ?? r.Id,
    orderId: r.orderId ?? r.OrderId,
    reason: String(r.reason ?? r.Reason ?? "").trim(),
    details: String(r.details ?? r.Details ?? "").trim(),
    status: String(r.status ?? r.Status ?? "Pending").trim(),
    adminNote: String(r.adminNote ?? r.AdminNote ?? "").trim(),
    createdAt: r.createdAt ?? r.CreatedAt ?? null,
    resolvedAt: r.resolvedAt ?? r.ResolvedAt ?? null,
  }));
}
