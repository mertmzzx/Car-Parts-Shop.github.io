import api from "./http";

// GET /api/Users/me  → { email, firstName, lastName, roles:[] }
export async function getMe() {
  const { data } = await api.get("/api/Users/me");
  // normalize casing just in case
  return {
    email: data.Email ?? data.email ?? "",
    firstName: data.FirstName ?? data.firstName ?? "",
    lastName: data.LastName ?? data.lastName ?? "",
    roles: data.Roles ?? data.roles ?? [],
  };
}

// PUT /api/Users/me  → body { firstName, lastName }
export async function updateProfile({ firstName, lastName }) {
  const { data } = await api.put("/api/Users/me", { firstName, lastName });
  return data;
}

// POST /api/Users/change-password → body { currentPassword, newPassword }
export async function changePassword({ currentPassword, newPassword }) {
  const { data } = await api.post("/api/Users/change-password", { currentPassword, newPassword });
  return data;
}

/** GET /api/users/me/rewards -> { points, totalSpent, orderCount, tier, nextTier, pointsToNextTier, progressPercent } */
export async function getMyRewards() {
  const { data } = await api.get("/api/users/me/rewards");
  return {
    points: Number(data?.points ?? data?.Points ?? 0),
    totalSpent: Number(data?.totalSpent ?? data?.TotalSpent ?? 0),
    orderCount: Number(data?.orderCount ?? data?.OrderCount ?? 0),
    tier: String(data?.tier ?? data?.Tier ?? "Bronze").trim(),
    nextTier: data?.nextTier ?? data?.NextTier ?? null,
    pointsToNextTier: Number(data?.pointsToNextTier ?? data?.PointsToNextTier ?? 0),
    progressPercent: Math.max(
      0,
      Math.min(100, Number(data?.progressPercent ?? data?.ProgressPercent ?? 0))
    ),
  };
}
