/** Shared formatting helpers (consistent EUR currency & safe dates) */

export function formatMoney(value, lang = "en") {
  const num = Number(value);
  const locale = lang === "bg" ? "bg-BG" : undefined;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export function formatDate(iso, lang = "en") {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const locale = lang === "bg" ? "bg-BG" : undefined;
    return d.toLocaleString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return String(iso);
  }
}

export function formatDateShort(iso, lang = "en") {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    const locale = lang === "bg" ? "bg-BG" : undefined;
    return d.toLocaleDateString(locale, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(iso);
  }
}

export const ORDER_STEPS = [
  { key: "pending", label: "Placed", i18nKey: "orderStatus.placed" },
  { key: "processing", label: "Processing", i18nKey: "orderStatus.processing" },
  { key: "shipped", label: "Shipped", i18nKey: "orderStatus.shipped" },
  { key: "delivered", label: "Delivered", i18nKey: "orderStatus.delivered" },
];

export function getStatusMeta(status, t) {
  const raw = String(status || "").trim();
  const v = raw.toLowerCase();
  const tr = (key, fallback) => (typeof t === "function" ? t(key) : fallback);

  if (v.includes("cancel")) {
    return {
      label: tr("orderStatus.cancelled", raw || "Cancelled"),
      tone: "danger",
      stepIndex: -1,
      cancelled: true,
    };
  }
  if (v.includes("deliver") || v.includes("complet")) {
    return {
      label: tr("orderStatus.delivered", raw || "Delivered"),
      tone: "success",
      stepIndex: 3,
      cancelled: false,
    };
  }
  if (v.includes("ship") || v.includes("dispatch")) {
    return {
      label: tr("orderStatus.shipped", raw || "Shipped"),
      tone: "primary",
      stepIndex: 2,
      cancelled: false,
    };
  }
  if (v.includes("process") || v.includes("confirm") || v.includes("pack")) {
    return {
      label: tr("orderStatus.processing", raw || "Processing"),
      tone: "info",
      stepIndex: 1,
      cancelled: false,
    };
  }
  if (v.includes("pend") || v.includes("new") || v.includes("placed")) {
    return {
      label: tr("orderStatus.pending", raw || "Pending"),
      tone: "warning",
      stepIndex: 0,
      cancelled: false,
    };
  }

  return {
    label: raw || tr("orderStatus.pending", "Pending"),
    tone: "secondary",
    stepIndex: 0,
    cancelled: false,
  };
}

/** Build a crisp vehicle fitment label from a part object */
export function formatVehicleFitment(part) {
  if (!part) return null;
  const make = (part.vehicleMake ?? part.VehicleMake ?? "").trim();
  const model = (part.vehicleModel ?? part.VehicleModel ?? "").trim();
  const yearFrom = part.vehicleYearFrom ?? part.VehicleYearFrom;
  const yearTo = part.vehicleYearTo ?? part.VehicleYearTo;

  if (!make && !model && !yearFrom && !yearTo) {
    return null;
  }

  const parts = [];
  if (make) parts.push(make);
  if (model) parts.push(model);

  let yearLabel = "";
  if (yearFrom && yearTo) {
    yearLabel = yearFrom === yearTo ? `${yearFrom}` : `${yearFrom}–${yearTo}`;
  } else if (yearFrom) {
    yearLabel = `${yearFrom}+`;
  } else if (yearTo) {
    yearLabel = `≤${yearTo}`;
  }

  if (yearLabel) parts.push(`(${yearLabel})`);
  return parts.join(" ");
}
