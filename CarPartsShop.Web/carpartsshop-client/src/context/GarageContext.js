import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import {
  getGarageVehicles,
  addGarageVehicle,
  updateGarageVehicle,
  deleteGarageVehicle,
  setDefaultGarageVehicle,
} from "../services/garageService";

const LS_KEY = "ssp_garage_v1";

function readLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocal(list) {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

const GarageCtx = createContext({
  vehicles: [],
  activeVehicle: null,
  loading: false,
  addVehicle: async () => {},
  updateVehicle: async () => {},
  removeVehicle: async () => {},
  setDefaultVehicle: async () => {},
  checkFitment: () => null,
});

export function useGarage() {
  return useContext(GarageCtx);
}

/**
 * Compute smart fitment status of a part relative to the user's active garage vehicle:
 * - null if no active vehicle
 * - "universal" if part has no make/model restrictions
 * - "fits" if make (+ optional model + optional year range) match active vehicle
 * - "mismatch" otherwise
 */
export function evaluatePartFitment(part, vehicle) {
  if (!part || !vehicle) return null;

  const pMake = String(part.vehicleMake ?? part.VehicleMake ?? "").trim().toLowerCase();
  const pModel = String(part.vehicleModel ?? part.VehicleModel ?? "").trim().toLowerCase();
  const pYearFrom = Number(part.vehicleYearFrom ?? part.VehicleYearFrom) || null;
  const pYearTo = Number(part.vehicleYearTo ?? part.VehicleYearTo) || null;

  if (!pMake && !pModel) return "universal";

  const vMake = String(vehicle.make || "").trim().toLowerCase();
  const vModel = String(vehicle.model || "").trim().toLowerCase();
  const vYear = Number(vehicle.year) || null;

  if (pMake && vMake && pMake !== vMake) return "mismatch";
  if (pModel && vModel && pModel !== vModel) return "mismatch";
  if (vYear && pYearFrom && vYear < pYearFrom) return "mismatch";
  if (vYear && pYearTo && vYear > pYearTo) return "mismatch";

  return "fits";
}

export function GarageProvider({ children }) {
  const { isAuthenticated, token } = useAuth() ?? {};
  const [vehicles, setVehicles] = useState(readLocal);
  const [loading, setLoading] = useState(false);
  const prevAuthRef = useRef(false);

  // Persist guest garage in localStorage
  useEffect(() => {
    if (!isAuthenticated) {
      writeLocal(vehicles);
    }
  }, [vehicles, isAuthenticated]);

  // Sync with server when authenticated (merge guest vehicles once on login)
  useEffect(() => {
    const wasAuth = prevAuthRef.current;
    prevAuthRef.current = !!isAuthenticated;
    if (!isAuthenticated || !token) return;

    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const guestList = !wasAuth ? readLocal() : [];
        const serverList = await getGarageVehicles();
        if (guestList.length > 0 && serverList.length === 0) {
          for (const g of guestList) {
            await addGarageVehicle({
              nickname: g.nickname || "",
              make: g.make,
              model: g.model,
              year: g.year ? Number(g.year) : null,
              engine: g.engine || "",
              vin: g.vin || "",
              isDefault: !!g.isDefault,
            }).catch(() => {});
          }
          const merged = await getGarageVehicles();
          if (alive) {
            setVehicles(merged);
            writeLocal([]);
          }
        } else if (alive) {
          setVehicles(serverList);
          if (!wasAuth) writeLocal([]);
        }
      } catch {
        // leave current state on transient failure
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => {
      alive = false;
    };
  }, [isAuthenticated, token]);

  const activeVehicle = useMemo(() => {
    if (!vehicles.length) return null;
    return vehicles.find((v) => v.isDefault) || vehicles[0];
  }, [vehicles]);

  const addVehicle = useCallback(
    async (payload) => {
      if (!isAuthenticated) {
        const created = {
          id: `local_${Date.now()}`,
          nickname: (payload.nickname || "").trim(),
          make: (payload.make || "").trim(),
          model: (payload.model || "").trim(),
          year: payload.year ? Number(payload.year) : null,
          engine: (payload.engine || "").trim(),
          vin: (payload.vin || "").trim(),
          isDefault: !!payload.isDefault || vehicles.length === 0,
          createdAt: new Date().toISOString(),
        };
        setVehicles((prev) => {
          const base = created.isDefault ? prev.map((v) => ({ ...v, isDefault: false })) : prev;
          return [created, ...base];
        });
        return created;
      }

      const created = await addGarageVehicle(payload);
      const refreshed = await getGarageVehicles();
      setVehicles(refreshed);
      return created;
    },
    [isAuthenticated, vehicles.length]
  );

  const updateVehicle = useCallback(
    async (id, payload) => {
      if (!isAuthenticated) {
        setVehicles((prev) =>
          prev.map((v) => {
            if (String(v.id) === String(id)) {
              return { ...v, ...payload, year: payload.year ? Number(payload.year) : null };
            }
            return payload.isDefault ? { ...v, isDefault: false } : v;
          })
        );
        return;
      }
      await updateGarageVehicle(id, payload);
      const refreshed = await getGarageVehicles();
      setVehicles(refreshed);
    },
    [isAuthenticated]
  );

  const removeVehicle = useCallback(
    async (id) => {
      if (!isAuthenticated) {
        setVehicles((prev) => {
          const next = prev.filter((v) => String(v.id) !== String(id));
          if (next.length > 0 && !next.some((v) => v.isDefault)) {
            next[0] = { ...next[0], isDefault: true };
          }
          return next;
        });
        return;
      }
      await deleteGarageVehicle(id);
      const refreshed = await getGarageVehicles();
      setVehicles(refreshed);
    },
    [isAuthenticated]
  );

  const setDefaultVehicle = useCallback(
    async (id) => {
      if (!isAuthenticated) {
        setVehicles((prev) =>
          prev.map((v) => ({ ...v, isDefault: String(v.id) === String(id) }))
        );
        return;
      }
      await setDefaultGarageVehicle(id);
      const refreshed = await getGarageVehicles();
      setVehicles(refreshed);
    },
    [isAuthenticated]
  );

  const checkFitment = useCallback(
    (part) => evaluatePartFitment(part, activeVehicle),
    [activeVehicle]
  );

  const value = useMemo(
    () => ({
      vehicles,
      activeVehicle,
      loading,
      addVehicle,
      updateVehicle,
      removeVehicle,
      setDefaultVehicle,
      checkFitment,
    }),
    [vehicles, activeVehicle, loading, addVehicle, updateVehicle, removeVehicle, setDefaultVehicle, checkFitment]
  );

  return <GarageCtx.Provider value={value}>{children}</GarageCtx.Provider>;
}
