import axios from "axios";

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://car-parts-shop-api.onrender.com";

export const ADMIN_BASE = (
  import.meta.env.BASE_URL || "/Car-Parts-Shop.github.io/admin/"
).replace(/\/$/, "");

export const TOKEN_KEY = "auth_token";
export const REFRESH_TOKEN_KEY = "auth_refresh_token";
export const REFRESH_EXPIRES_KEY = "auth_refresh_expires_at";
export const USER_KEY = "auth_user";

export function clearStoredAuth() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(REFRESH_EXPIRES_KEY);
  localStorage.removeItem(USER_KEY);
}

export function redirectToLogin() {
  const loginPath = `${ADMIN_BASE}/login`;
  if (
    window.location.pathname !== loginPath &&
    window.location.pathname !== `${ADMIN_BASE}/register`
  ) {
    window.location.href = loginPath;
  }
}

const http = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: false,
});

// Single-flight refresh promise shared across concurrent 401 responses
let refreshPromise = null;

function isAuthEndpoint(url = "") {
  return (
    url.includes("/api/auth/login") ||
    url.includes("/api/auth/register") ||
    url.includes("/api/auth/refresh") ||
    url.includes("/api/auth/logout")
  );
}

export async function performTokenRefresh() {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    return null;
  }

  refreshPromise = axios
    .post(
      `${API_BASE_URL}/api/auth/refresh`,
      { refreshToken },
      { headers: { "Content-Type": "application/json" } }
    )
    .then((res) => {
      const data = res?.data;
      const newToken = data?.token;
      if (!newToken) return null;

      localStorage.setItem(TOKEN_KEY, newToken);
      if (data.refreshToken) {
        localStorage.setItem(REFRESH_TOKEN_KEY, data.refreshToken);
      }
      if (data.refreshTokenExpiresAt) {
        localStorage.setItem(REFRESH_EXPIRES_KEY, data.refreshTokenExpiresAt);
      }

      window.dispatchEvent(
        new CustomEvent("adm:auth-refreshed", {
          detail: {
            token: newToken,
            refreshToken: data.refreshToken || refreshToken,
            refreshTokenExpiresAt: data.refreshTokenExpiresAt || null,
          },
        })
      );

      return newToken;
    })
    .catch(() => null)
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
}

// Attach access token on each request
http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && !config.skipAuth) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Single-flight 401 refresh + retry once
http.interceptors.response.use(
  (res) => res,
  async (err) => {
    const originalRequest = err?.config;
    const status = err?.response?.status;

    if (
      status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthEndpoint(originalRequest.url)
    ) {
      originalRequest._retry = true;

      const hasRefresh = !!localStorage.getItem(REFRESH_TOKEN_KEY);
      if (hasRefresh) {
        const freshToken = await performTokenRefresh();
        if (freshToken) {
          originalRequest.headers = originalRequest.headers || {};
          originalRequest.headers.Authorization = `Bearer ${freshToken}`;
          return http(originalRequest);
        }
      }

      clearStoredAuth();
      window.dispatchEvent(new CustomEvent("adm:auth-cleared"));
      redirectToLogin();
    }

    return Promise.reject(err);
  }
);

export default http;
