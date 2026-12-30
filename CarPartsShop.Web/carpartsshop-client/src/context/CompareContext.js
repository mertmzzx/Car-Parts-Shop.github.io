import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

const LS_KEY = "ssp_compare_v1";
const MAX_COMPARE = 3;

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
    oemNumber: part.oemNumber ?? part.OemNumber ?? null,
    warrantyMonths: part.warrantyMonths ?? part.WarrantyMonths ?? null,
    averageRating: Number(part.averageRating ?? part.AverageRating ?? 0),
    reviewCount: Number(part.reviewCount ?? part.ReviewCount ?? 0),
    categoryId: part.categoryId ?? part.CategoryId ?? null,
    categoryName: part.categoryName ?? part.CategoryName ?? null,
    quantityInStock: part.quantityInStock ?? part.QuantityInStock,
    vehicleMake: part.vehicleMake ?? part.VehicleMake ?? null,
    vehicleModel: part.vehicleModel ?? part.VehicleModel ?? null,
    vehicleYearFrom: part.vehicleYearFrom ?? part.VehicleYearFrom ?? null,
    vehicleYearTo: part.vehicleYearTo ?? part.VehicleYearTo ?? null,
  };
}

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(toSnapshot).filter(Boolean).slice(0, MAX_COMPARE) : [];
  } catch {
    return [];
  }
}

const CompareCtx = createContext({
  items: [],
  count: 0,
  isOpen: false,
  isFull: false,
  has: () => false,
  toggle: () => {},
  remove: () => {},
  clear: () => {},
  openModal: () => {},
  closeModal: () => {},
});

export function useCompare() {
  return useContext(CompareCtx);
}

export function CompareProvider({ children }) {
  const [items, setItems] = useState(readLocal);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify(items));
    } catch {
      // ignore storage errors
    }
  }, [items]);

  const ids = useMemo(() => new Set(items.map((x) => String(x.id))), [items]);

  const has = useCallback((partId) => partId != null && ids.has(String(partId)), [ids]);

  const toggle = useCallback((part) => {
    const snap = toSnapshot(part);
    if (!snap) return;
    setItems((prev) => {
      if (prev.some((x) => String(x.id) === String(snap.id))) {
        return prev.filter((x) => String(x.id) !== String(snap.id));
      }
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, snap];
    });
  }, []);

  const remove = useCallback((partId) => {
    setItems((prev) => {
      const next = prev.filter((x) => String(x.id) !== String(partId));
      if (next.length === 0) setIsOpen(false);
      return next;
    });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    setIsOpen(false);
  }, []);

  const openModal = useCallback(() => setIsOpen(true), []);
  const closeModal = useCallback(() => setIsOpen(false), []);

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      max: MAX_COMPARE,
      isOpen,
      isFull: items.length >= MAX_COMPARE,
      has,
      toggle,
      remove,
      clear,
      openModal,
      closeModal,
    }),
    [items, isOpen, has, toggle, remove, clear, openModal, closeModal]
  );

  return <CompareCtx.Provider value={value}>{children}</CompareCtx.Provider>;
}
