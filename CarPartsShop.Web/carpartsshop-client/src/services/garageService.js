import api from "./http";

function normalizeVehicle(v) {
  if (!v) return null;
  return {
    id: v.id ?? v.Id,
    nickname: v.nickname ?? v.Nickname ?? "",
    make: v.make ?? v.Make ?? "",
    model: v.model ?? v.Model ?? "",
    year: v.year ?? v.Year ?? null,
    engine: v.engine ?? v.Engine ?? "",
    vin: v.vin ?? v.Vin ?? "",
    isDefault: Boolean(v.isDefault ?? v.IsDefault),
    createdAt: v.createdAt ?? v.CreatedAt ?? null,
  };
}

export async function getGarageVehicles() {
  const { data } = await api.get("/api/garage");
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list.map(normalizeVehicle).filter(Boolean);
}

export async function addGarageVehicle(payload) {
  const { data } = await api.post("/api/garage", payload);
  return normalizeVehicle(data);
}

export async function updateGarageVehicle(id, payload) {
  const { data } = await api.put(`/api/garage/${id}`, payload);
  return normalizeVehicle(data);
}

export async function deleteGarageVehicle(id) {
  const { data } = await api.delete(`/api/garage/${id}`);
  return data;
}

export async function setDefaultGarageVehicle(id) {
  const { data } = await api.patch(`/api/garage/${id}/default`);
  return normalizeVehicle(data);
}

/** Public simulated VIN decoder: GET /api/garage/decode-vin?vin=... */
export async function decodeVin(vin) {
  const { data } = await api.get("/api/garage/decode-vin", {
    params: { vin: String(vin || "").trim().toUpperCase() },
  });
  return {
    valid: Boolean(data?.valid ?? data?.Valid),
    vin: String(data?.vin ?? data?.Vin ?? vin ?? "").toUpperCase(),
    wmi: data?.wmi ?? data?.Wmi ?? "",
    make: data?.make ?? data?.Make ?? "",
    model: data?.model ?? data?.Model ?? "",
    year: data?.year ?? data?.Year ?? null,
    engine: data?.engine ?? data?.Engine ?? "",
    simulated: Boolean(data?.simulated ?? data?.Simulated ?? true),
    message: data?.message ?? data?.Message ?? "",
  };
}

/** Public simulated maintenance schedule: GET /api/garage/maintenance-schedule?mileageKm=...&make=... */
export async function getMaintenanceSchedule({ mileageKm = 60000, make = "" } = {}) {
  const params = { mileageKm: Math.max(0, Math.min(300000, Number(mileageKm) || 0)) };
  if (make && make.trim()) params.make = make.trim();

  const { data } = await api.get("/api/garage/maintenance-schedule", { params });
  const rawItems = Array.isArray(data?.items ?? data?.Items) ? (data.items ?? data.Items) : [];

  return {
    mileageKm: Number(data?.mileageKm ?? data?.MileageKm ?? params.mileageKm),
    make: data?.make ?? data?.Make ?? make ?? "",
    simulated: Boolean(data?.simulated ?? data?.Simulated ?? true),
    totalDueCostEur: Number(data?.totalDueCostEur ?? data?.TotalDueCostEur ?? 0),
    items: rawItems.map((it) => ({
      key: it.key ?? it.Key ?? it.name ?? it.Name,
      name: it.name ?? it.Name ?? "",
      intervalKm: Number(it.intervalKm ?? it.IntervalKm ?? 15000),
      nextDueKm: Number(it.nextDueKm ?? it.NextDueKm ?? 0),
      kmRemaining: Number(it.kmRemaining ?? it.KmRemaining ?? 0),
      status: String(it.status ?? it.Status ?? "OK").trim(),
      category: String(it.category ?? it.Category ?? "").trim(),
      estimatedCostEur: Number(it.estimatedCostEur ?? it.EstimatedCostEur ?? 0),
    })),
  };
}

/** GET /api/garage/{vehicleId}/service-logs -> { totalCostEur, totalRecords, items: [...] } */
export async function getServiceLogs(vehicleId) {
  const { data } = await api.get(`/api/garage/${vehicleId}/service-logs`);
  const rawItems = Array.isArray(data?.items ?? data?.Items) ? (data.items ?? data.Items) : [];
  return {
    totalCostEur: Number(data?.totalCostEur ?? data?.TotalCostEur ?? 0),
    totalRecords: Number(data?.totalRecords ?? data?.TotalRecords ?? rawItems.length),
    items: rawItems.map((it) => ({
      id: it.id ?? it.Id,
      vehicleId: it.vehicleId ?? it.VehicleId ?? vehicleId,
      serviceDate: it.serviceDate ?? it.ServiceDate ?? "",
      mileageKm: Number(it.mileageKm ?? it.MileageKm ?? 0),
      title: String(it.title ?? it.Title ?? "").trim(),
      category: String(it.category ?? it.Category ?? "").trim(),
      costEur: Number(it.costEur ?? it.CostEur ?? 0),
      notes: String(it.notes ?? it.Notes ?? "").trim(),
      createdAt: it.createdAt ?? it.CreatedAt ?? null,
    })),
  };
}

/** POST /api/garage/{vehicleId}/service-logs -> 201 */
export async function addServiceLog(vehicleId, payload) {
  const { data } = await api.post(`/api/garage/${vehicleId}/service-logs`, {
    serviceDate: payload.serviceDate,
    mileageKm: Number(payload.mileageKm) || 0,
    title: String(payload.title || "").trim(),
    category: String(payload.category || "Maintenance").trim(),
    costEur: Number(payload.costEur) || 0,
    notes: String(payload.notes || "").trim(),
  });
  return data;
}

/** DELETE /api/garage/{vehicleId}/service-logs/{logId} -> 200 */
export async function deleteServiceLog(vehicleId, logId) {
  const { data } = await api.delete(`/api/garage/${vehicleId}/service-logs/${logId}`);
  return data;
}
