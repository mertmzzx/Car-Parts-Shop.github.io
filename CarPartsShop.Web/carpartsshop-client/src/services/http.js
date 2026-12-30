import axios from "axios";

const APP_BASE = "/Car-Parts-Shop.github.io";
const base = (process.env.REACT_APP_API_BASE_URL || "").replace(/\/$/, ""); // strip trailing /
const baseURL = base || "https://car-parts-shop-api.onrender.com/api";

const api = axios.create({
  baseURL,
  withCredentials: true,
});

// Always attach token
api.interceptors.request.use((config) => {
  try {
    const raw = localStorage.getItem("cps_auth_client_v1");
    const parsed = raw ? JSON.parse(raw) : null;
    const token = parsed?.token;
    if (token) {
      config.headers = config.headers ?? {};
      config.headers.Authorization = `Bearer ${token}`;
    }
  } catch {}
  return config;
});

// Auto-logout on expired/invalid token (preserving GitHub Pages basename)
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const status = err?.response?.status;
    const www = err?.response?.headers?.["www-authenticate"] || "";
    if (
      status === 401 &&
      /invalid_token|expired/i.test(www || String(err?.response?.data || ""))
    ) {
      localStorage.removeItem("cps_auth_client_v1");
      const loginPath = `${APP_BASE}/login`;
      const current = window.location.pathname || "";
      if (!current.startsWith(loginPath) && !current.startsWith("/login")) {
        window.location.assign(`${loginPath}?reason=expired`);
      }
    }
    return Promise.reject(err);
  }
);

export default api;
