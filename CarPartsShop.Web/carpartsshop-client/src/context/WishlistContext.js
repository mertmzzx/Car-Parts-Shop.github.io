import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import {
  getWishlist as apiGetWishlist,
  addToWishlist as apiAddToWishlist,
  removeFromWishlist as apiRemoveFromWishlist,
} from "../services/wishlistService";

const LS_KEY = "ssp_wishlist_v1";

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
    if (!Array.isArray(parsed)) return [];
    return parsed.map(toSnapshot).filter(Boolean);
  } catch {
    return [];
  }
}

function writeLocal(items) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors
  }
}

const WishlistCtx = createContext({
  items: [],
  ids: new Set(),
  count: 0,
  loading: false,
  has: () => false,
  toggle: () => {},
  add: () => {},
  remove: () => {},
  clear: () => {},
  refresh: () => {},
});

export function useWishlist() {
  return useContext(WishlistCtx);
}

export function WishlistProvider({ children }) {
  const { isAuthenticated, token } = useAuth() ?? {};
  const [items, setItems] = useState(readLocal);
  const [loading, setLoading] = useState(false);
  const prevAuthRef = useRef(false);

  // Persist guest wishlist in localStorage
  useEffect(() => {
    if (!isAuthenticated) {
      writeLocal(items);
    }
  }, [items, isAuthenticated]);

  const refresh = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const serverItems = await apiGetWishlist();
      const normalized = serverItems.map(toSnapshot).filter(Boolean);
      setItems(normalized);
    } catch {
      // keep existing items on transient failure
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  // Merge guest wishlist items on login and sync with server
  useEffect(() => {
    const wasAuth = prevAuthRef.current;
    prevAuthRef.current = !!isAuthenticated;

    if (!isAuthenticated || !token) return;

    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const guestItems = !wasAuth ? readLocal() : [];
        const serverItems = await apiGetWishlist();
        const serverNormalized = serverItems.map(toSnapshot).filter(Boolean);
        const serverIds = new Set(serverNormalized.map((x) => String(x.id)));

        const toMerge = guestItems.filter((g) => !serverIds.has(String(g.id)));
        if (toMerge.length > 0) {
          await Promise.allSettled(toMerge.map((g) => apiAddToWishlist(g.id)));
          const mergedServer = await apiGetWishlist();
          if (alive) {
            setItems(mergedServer.map(toSnapshot).filter(Boolean));
            writeLocal([]);
          }
        } else if (alive) {
          setItems(serverNormalized);
          if (!wasAuth) writeLocal([]);
        }
      } catch {
        // leave current list intact if API fails
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [isAuthenticated, token]);

  const ids = useMemo(() => new Set(items.map((x) => String(x.id))), [items]);

  const has = useCallback(
    (partId) => partId != null && ids.has(String(partId)),
    [ids]
  );

  const add = useCallback(
    async (part) => {
      const snap = toSnapshot(part);
      if (!snap) return;

      setItems((prev) => {
        if (prev.some((x) => String(x.id) === String(snap.id))) return prev;
        return [snap, ...prev];
      });

      if (isAuthenticated) {
        try {
          await apiAddToWishlist(snap.id);
        } catch {
          // revert on failure
          setItems((prev) => prev.filter((x) => String(x.id) !== String(snap.id)));
        }
      }
    },
    [isAuthenticated]
  );

  const remove = useCallback(
    async (partId) => {
      if (partId == null) return;
      let removed = null;
      setItems((prev) => {
        removed = prev.find((x) => String(x.id) === String(partId)) || null;
        return prev.filter((x) => String(x.id) !== String(partId));
      });

      if (isAuthenticated) {
        try {
          await apiRemoveFromWishlist(partId);
        } catch {
          if (removed) {
            setItems((prev) => [removed, ...prev]);
          }
        }
      }
    },
    [isAuthenticated]
  );

  const toggle = useCallback(
    (part) => {
      const id = part?.id ?? part?.Id;
      if (id == null) return false;
      if (ids.has(String(id))) {
        remove(id);
        return false;
      }
      add(part);
      return true;
    },
    [ids, add, remove]
  );

  const clear = useCallback(async () => {
    const prevItems = items;
    setItems([]);
    if (!isAuthenticated) {
      writeLocal([]);
      return;
    }
    try {
      await Promise.allSettled(prevItems.map((it) => apiRemoveFromWishlist(it.id)));
    } catch {
      // ignore
    }
  }, [isAuthenticated, items]);

  const value = useMemo(
    () => ({
      items,
      ids,
      count: items.length,
      loading,
      has,
      toggle,
      add,
      remove,
      clear,
      refresh,
    }),
    [items, ids, loading, has, toggle, add, remove, clear, refresh]
  );

  return <WishlistCtx.Provider value={value}>{children}</WishlistCtx.Provider>;
}
