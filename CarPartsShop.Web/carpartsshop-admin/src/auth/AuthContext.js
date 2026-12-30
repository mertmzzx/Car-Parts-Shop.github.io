import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import http, {
  API_BASE_URL,
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  REFRESH_EXPIRES_KEY,
  USER_KEY,
  clearStoredAuth,
  performTokenRefresh,
} from "../api/http";

const AuthContext = createContext(null);

function parseRolesFromToken(jwt) {
  try {
    const payload = jwtDecode(jwt);
    const roleCandidates = [
      "role",
      "roles",
      "http://schemas.microsoft.com/ws/2008/06/identity/claims/role",
      "http://schemas.microsoft.com/ws/2008/06/identity/claims/roles",
    ];
    for (const k of roleCandidates) {
      if (payload[k]) return Array.isArray(payload[k]) ? payload[k] : [payload[k]];
    }
    return [];
  } catch {
    return [];
  }
}

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

function isTokenExpired(jwt) {
  try {
    const payload = jwtDecode(jwt);
    const now = Math.floor(Date.now() / 1000);
    return Boolean(payload.exp && payload.exp <= now);
  } catch {
    return true;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem(REFRESH_TOKEN_KEY));
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(false);

  // Sync token changes into localStorage
  useEffect(() => {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  }, [token]);

  useEffect(() => {
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    else localStorage.removeItem(REFRESH_TOKEN_KEY);
  }, [refreshToken]);

  // Listen to interceptor refresh/clear events
  useEffect(() => {
    const onRefreshed = (evt) => {
      const detail = evt?.detail;
      if (!detail?.token) return;
      setToken(detail.token);
      if (detail.refreshToken) {
        setRefreshToken(detail.refreshToken);
      }
      setUser((prev) => {
        const roles = parseRolesFromToken(detail.token).filter(Boolean);
        if (prev) {
          const updated = roles.length ? { ...prev, roles } : prev;
          localStorage.setItem(USER_KEY, JSON.stringify(updated));
          return updated;
        }
        try {
          const payload = jwtDecode(detail.token);
          const u = { email: payload.email || payload.sub || "user", roles };
          localStorage.setItem(USER_KEY, JSON.stringify(u));
          return u;
        } catch {
          return null;
        }
      });
    };

    const onCleared = () => {
      setToken(null);
      setRefreshToken(null);
      setUser(null);
    };

    window.addEventListener("adm:auth-refreshed", onRefreshed);
    window.addEventListener("adm:auth-cleared", onCleared);
    return () => {
      window.removeEventListener("adm:auth-refreshed", onRefreshed);
      window.removeEventListener("adm:auth-cleared", onCleared);
    };
  }, []);

  // Validate token on mount or when token changes
  useEffect(() => {
    let cancelled = false;

    if (!token) {
      if (refreshToken) {
        performTokenRefresh().then((fresh) => {
          if (!cancelled && !fresh) {
            clearStoredAuth();
            setRefreshToken(null);
            setUser(null);
          }
        });
      } else {
        setUser(null);
        localStorage.removeItem(USER_KEY);
      }
      return () => {
        cancelled = true;
      };
    }

    if (isTokenExpired(token)) {
      if (refreshToken) {
        performTokenRefresh().then((fresh) => {
          if (!cancelled && !fresh) {
            clearStoredAuth();
            setToken(null);
            setRefreshToken(null);
            setUser(null);
          }
        });
      } else {
        clearStoredAuth();
        setToken(null);
        setUser(null);
      }
      return () => {
        cancelled = true;
      };
    }

    try {
      const payload = jwtDecode(token);
      setUser((prev) => {
        if (prev) return prev;
        const rolesArr = parseRolesFromToken(token).filter(Boolean);
        const u = { email: payload.email || payload.sub || "user", roles: rolesArr };
        localStorage.setItem(USER_KEY, JSON.stringify(u));
        return u;
      });
    } catch {
      clearStoredAuth();
      setToken(null);
      setRefreshToken(null);
      setUser(null);
    }

    return () => {
      cancelled = true;
    };
  }, [token, refreshToken]);

  const login = useCallback(async (email, password) => {
    setLoading(true);
    try {
      const { data } = await http.post("/api/auth/login", { email, password });
      const jwt = data?.token;
      if (!jwt) throw new Error("No token in response");

      const decodedRoles = parseRolesFromToken(jwt);
      const roles = decodedRoles?.length
        ? decodedRoles
        : data.role
        ? [data.role]
        : [];

      const userObj = data.user
        ? { ...data.user, roles }
        : { email: data.email ?? email, roles };

      const nextRefresh = data.refreshToken || null;
      const nextRefreshExp = data.refreshTokenExpiresAt || null;

      localStorage.setItem(TOKEN_KEY, jwt);
      if (nextRefresh) localStorage.setItem(REFRESH_TOKEN_KEY, nextRefresh);
      else localStorage.removeItem(REFRESH_TOKEN_KEY);
      if (nextRefreshExp) localStorage.setItem(REFRESH_EXPIRES_KEY, nextRefreshExp);
      else localStorage.removeItem(REFRESH_EXPIRES_KEY);
      localStorage.setItem(USER_KEY, JSON.stringify(userObj));

      setToken(jwt);
      setRefreshToken(nextRefresh);
      setUser(userObj);

      return { ok: true, user: userObj };
    } catch (err) {
      const status = err?.response?.status;
      const serverMsg =
        err?.response?.data?.message ||
        (typeof err?.response?.data === "string" ? err.response.data : null) ||
        err?.message ||
        "";
      return { ok: false, status, error: serverMsg };
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    const rt = localStorage.getItem(REFRESH_TOKEN_KEY);
    const jwt = localStorage.getItem(TOKEN_KEY);

    // Best-effort server logout (never blocks local sign-out)
    axios
      .post(
        `${API_BASE_URL}/api/auth/logout`,
        { refreshToken: rt || undefined },
        {
          headers: jwt ? { Authorization: `Bearer ${jwt}` } : undefined,
        }
      )
      .catch(() => {
        // ignore logout network errors
      });

    clearStoredAuth();
    setToken(null);
    setRefreshToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, token, refreshToken, loading, login, logout }),
    [user, token, refreshToken, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
