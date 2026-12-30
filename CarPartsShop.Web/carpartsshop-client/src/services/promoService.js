import api from "./http";

/**
 * POST /api/promos/validate
 * Body: { code, subtotal }
 * Returns normalized { valid, code, discountPercent, discountAmount, newTotal, message }
 */
export async function validatePromoCode({ code, subtotal }) {
  const { data } = await api.post("/api/promos/validate", {
    code: String(code || "").trim().toUpperCase(),
    subtotal: Number(subtotal) || 0,
  });

  return {
    valid: Boolean(data?.valid ?? data?.Valid ?? true),
    code: String(data?.code ?? data?.Code ?? code ?? "").trim().toUpperCase(),
    discountPercent: Number(data?.discountPercent ?? data?.DiscountPercent ?? 0),
    discountAmount: Number(data?.discountAmount ?? data?.DiscountAmount ?? 0),
    newTotal:
      data?.newTotal != null || data?.NewTotal != null
        ? Number(data.newTotal ?? data.NewTotal)
        : Math.max(0, (Number(subtotal) || 0) - Number(data?.discountAmount ?? data?.DiscountAmount ?? 0)),
    message: data?.message ?? data?.Message ?? "",
  };
}
