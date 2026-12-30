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
