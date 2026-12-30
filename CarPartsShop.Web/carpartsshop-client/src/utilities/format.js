/** Shared formatting helpers (consistent EUR currency & safe dates) */

const moneyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMoney(value) {
  const num = Number(value);
  return moneyFormatter.format(Number.isFinite(num) ? num : 0);
}

export function formatDate(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString(undefined, {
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

export function formatDateShort(iso) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return String(iso);
  }
}

export const ORDER_STEPS = [
  { key: "pending", label: "Placed" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
];

export function getStatusMeta(status) {
  const raw = String(status || "").trim();
  const v = raw.toLowerCase();

  if (v.includes("cancel")) {
    return {
      label: raw || "Cancelled",
      tone: "danger",
      stepIndex: -1,
      cancelled: true,
    };
  }
  if (v.includes("deliver") || v.includes("complet")) {
    return {
      label: raw || "Delivered",
      tone: "success",
      stepIndex: 3,
      cancelled: false,
    };
  }
  if (v.includes("ship") || v.includes("dispatch")) {
    return {
      label: raw || "Shipped",
      tone: "primary",
      stepIndex: 2,
      cancelled: false,
    };
  }
  if (v.includes("process") || v.includes("confirm") || v.includes("pack")) {
    return {
      label: raw || "Processing",
      tone: "info",
      stepIndex: 1,
      cancelled: false,
    };
  }
  if (v.includes("pend") || v.includes("new") || v.includes("placed")) {
    return {
      label: raw || "Pending",
      tone: "warning",
      stepIndex: 0,
      cancelled: false,
    };
  }

  return {
    label: raw || "Pending",
    tone: "secondary",
    stepIndex: 0,
    cancelled: false,
  };
}
