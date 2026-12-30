import api from "./http";

/** POST /api/auth/login -> { token, role, userName, firstName?, lastName?, refreshToken?, refreshTokenExpiresAt? } */
export async function login({ email, password }) {
  const { data } = await api.post("/api/auth/login", { email, password });
  return data;
}

/** POST /api/auth/register -> { token, role, userName, firstName?, lastName?, refreshToken?, refreshTokenExpiresAt? } */
export async function register(payload) {
  const { data } = await api.post("/api/auth/register", payload);
  return data;
}

/** POST /api/auth/refresh -> { token, refreshToken, refreshTokenExpiresAt } */
export async function refreshSession(refreshToken) {
  const { data } = await api.post("/api/auth/refresh", { refreshToken });
  return data;
}

/** POST /api/auth/logout -> 200 */
export async function logoutSession(refreshToken) {
  const { data } = await api.post("/api/auth/logout", refreshToken ? { refreshToken } : {});
  return data;
}

/** POST /api/auth/forgot-password -> { message, devResetToken? } */
export async function forgotPassword(email) {
  const { data } = await api.post("/api/auth/forgot-password", { email });
  return data;
}

/** POST /api/auth/reset-password -> { message } */
export async function resetPassword({ email, token, newPassword }) {
  const { data } = await api.post("/api/auth/reset-password", {
    email,
    token,
    newPassword,
  });
  return data;
}
