import api from "./http";

function normalizeBundle(b) {
  if (!b) return null;
  const items = Array.isArray(b.items ?? b.Items) ? (b.items ?? b.Items) : [];
  return {
    id: b.id ?? b.Id,
    name: b.name ?? b.Name ?? "",
    slug: b.slug ?? b.Slug ?? "",
    description: b.description ?? b.Description ?? "",
    discountPercent: Number(b.discountPercent ?? b.DiscountPercent ?? 0),
    vehicleMake: b.vehicleMake ?? b.VehicleMake ?? null,
    vehicleModel: b.vehicleModel ?? b.VehicleModel ?? null,
    vehicleYearFrom: b.vehicleYearFrom ?? b.VehicleYearFrom ?? null,
    vehicleYearTo: b.vehicleYearTo ?? b.VehicleYearTo ?? null,
    originalTotal: Number(b.originalTotal ?? b.OriginalTotal ?? 0),
    discountAmount: Number(b.discountAmount ?? b.DiscountAmount ?? 0),
    bundlePrice: Number(b.bundlePrice ?? b.BundlePrice ?? 0),
    totalItems: Number(b.totalItems ?? b.TotalItems ?? items.length),
    items: items.map((it) => ({
      partId: it.partId ?? it.PartId,
      name: it.name ?? it.Name ?? "",
      sku: it.sku ?? it.Sku ?? "",
      brand: it.brand ?? it.Brand ?? "",
      categoryName: it.categoryName ?? it.CategoryName ?? "",
      price: Number(it.price ?? it.Price ?? 0),
      quantityInStock: it.quantityInStock ?? it.QuantityInStock,
      imageUrl: it.imageUrl ?? it.ImageUrl ?? null,
      quantity: Math.max(1, Number(it.quantity ?? it.Quantity ?? 1)),
    })),
  };
}

export async function getBundles() {
  const { data } = await api.get("/api/bundles");
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list.map(normalizeBundle).filter(Boolean);
}

export async function getBundleById(id) {
  const { data } = await api.get(`/api/bundles/${id}`);
  return normalizeBundle(data);
}
