import api from "./http";

/** GET /api/wishlist -> PartDto[] */
export async function getWishlist() {
  const { data } = await api.get("/api/wishlist");
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/** POST /api/wishlist/{partId} -> 200/201 */
export async function addToWishlist(partId) {
  const { data } = await api.post(`/api/wishlist/${partId}`);
  return data;
}

/** DELETE /api/wishlist/{partId} -> 200 */
export async function removeFromWishlist(partId) {
  const { data } = await api.delete(`/api/wishlist/${partId}`);
  return data;
}
