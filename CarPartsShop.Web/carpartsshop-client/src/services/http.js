import axios from "axios";

export const AUTH_STORAGE_KEY = "cps_auth_client_v1";
const APP_BASE = "/Car-Parts-Shop.github.io";
const FALLBACK_API_BASE = "https://car-parts-shop-api.onrender.com";

const rawBase = (import.meta.env.VITE_API_BASE_URL || FALLBACK_API_BASE)
  .trim()
  .replace(/\/+$/, "");

// Normalize so endpoints like `/api/...` always hit `<origin>/api/...`
export const API_BASE_URL = rawBase.replace(/\/api$/i, "") || FALLBACK_API_BASE;

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

function readStoredAuth() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStoredAuth(auth) {
  try {
    if (auth) {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
      window.dispatchEvent(new CustomEvent("ssp:auth-updated", { detail: auth }));
    } else {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent("ssp:auth-cleared"));
    }
  } catch {
    // ignore storage errors
  }
}

function isAuthBypassUrl(url = "") {
  return /\/api\/auth\/(login|register|refresh|logout|forgot-password|reset-password)/i.test(url);
}

// Always attach access token
api.interceptors.request.use((config) => {
  const stored = readStoredAuth();
  const token = stored?.token;
  if (token) {
    config.headers = config.headers ?? {};
    if (!config.headers.Authorization) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Single-flight refresh token queue
let refreshPromise = null;

async function performRefresh() {
  const stored = readStoredAuth();
  const refreshToken = stored?.refreshToken;
  if (!refreshToken) {
    throw new Error("No refresh token available");
  }

  const { data } = await axios.post(
    `${API_BASE_URL}/api/auth/refresh`,
    { refreshToken },
    { withCredentials: true }
  );

  const nextToken = data?.token ?? data?.Token;
  const nextRefresh = data?.refreshToken ?? data?.RefreshToken ?? refreshToken;
  const nextRefreshExp =
    data?.refreshTokenExpiresAt ?? data?.RefreshTokenExpiresAt ?? stored?.refreshTokenExpiresAt ?? null;

  if (!nextToken) {
    throw new Error("Invalid refresh response");
  }

  const updated = {
    ...stored,
    token: nextToken,
    refreshToken: nextRefresh,
    refreshTokenExpiresAt: nextRefreshExp,
  };
  api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
  writeStoredAuth(updated);
  return nextToken;
}

function redirectToLoginExpired() {
  const loginPath = `${APP_BASE}/login`;
  const current = window.location.pathname || "";
  if (!current.startsWith(loginPath) && !current.startsWith("/login")) {
    window.location.assign(`${loginPath}?reason=expired`);
  }
}

// Single-flight refresh interceptor on 401
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const status = err?.response?.status;
    const originalRequest = err?.config;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      isAuthBypassUrl(originalRequest.url)
    ) {
      return Promise.reject(err);
    }

    const stored = readStoredAuth();
    if (!stored?.refreshToken) {
      // Fall back to clearing expired session if token header indicates expiry
      const www = err?.response?.headers?.["www-authenticate"] || "";
      const bodyStr = typeof err?.response?.data === "string" ? err.response.data : "";
      if (/invalid[_\s-]?token|expired|jwt/i.test(`${www} ${bodyStr}`)) {
        delete api.defaults.headers.common.Authorization;
        writeStoredAuth(null);
        redirectToLoginExpired();
      }
      return Promise.reject(err);
    }

    originalRequest._retry = true;

    try {
      if (!refreshPromise) {
        refreshPromise = performRefresh().finally(() => {
          refreshPromise = null;
        });
      }
      const newToken = await refreshPromise;
      originalRequest.headers = originalRequest.headers ?? {};
      originalRequest.headers.Authorization = `Bearer ${newToken}`;
      return api(originalRequest);
    } catch (refreshErr) {
      delete api.defaults.headers.common.Authorization;
      writeStoredAuth(null);
      redirectToLoginExpired();
      return Promise.reject(refreshErr);
    }
  }
);

export default api;
