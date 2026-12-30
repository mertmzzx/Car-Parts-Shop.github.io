const RV_KEY = "ssp_recently_viewed_v1";
const MAX_ITEMS = 8;

function toSnapshot(part) {
  if (!part) return null;
  const id = part.id ?? part.Id;
  if (id == null) return null;
  return {
    id,
    name: part.name ?? part.Name ?? "Auto Part",
    price: Number(part.price ?? part.Price ?? 0),
    imageUrl: part.imageUrl ?? part.ImageUrl ?? null,
    sku: part.sku ?? part.Sku ?? null,
    brand: part.brand ?? part.Brand ?? null,
    averageRating: Number(part.averageRating ?? part.AverageRating ?? 0),
    reviewCount: Number(part.reviewCount ?? part.ReviewCount ?? 0),
    categoryId: part.categoryId ?? part.CategoryId ?? null,
    categoryName: part.categoryName ?? part.CategoryName ?? null,
    quantityInStock: part.quantityInStock ?? part.QuantityInStock,
    vehicleMake: part.vehicleMake ?? part.VehicleMake ?? null,
    vehicleModel: part.vehicleModel ?? part.VehicleModel ?? null,
    vehicleYearFrom: part.vehicleYearFrom ?? part.VehicleYearFrom ?? null,
    vehicleYearTo: part.vehicleYearTo ?? part.VehicleYearTo ?? null,
    viewedAt: Date.now(),
  };
}

export function getRecentlyViewed(excludeId = null) {
  try {
    const raw = localStorage.getItem(RV_KEY);
    const list = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(list)) return [];
    return excludeId != null
      ? list.filter((p) => String(p?.id) !== String(excludeId))
      : list;
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(part) {
  const snap = toSnapshot(part);
  if (!snap) return;
  try {
    const existing = getRecentlyViewed(snap.id);
    const next = [snap, ...existing].slice(0, MAX_ITEMS);
    localStorage.setItem(RV_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("ssp:recently-viewed"));
  } catch {
    // ignore storage errors
  }
}

export function clearRecentlyViewed() {
  try {
    localStorage.removeItem(RV_KEY);
    window.dispatchEvent(new CustomEvent("ssp:recently-viewed"));
  } catch {
    // ignore
  }
}
