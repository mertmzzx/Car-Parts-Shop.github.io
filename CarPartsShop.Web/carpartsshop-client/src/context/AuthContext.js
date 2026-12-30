import { createContext, useContext, useEffect, useMemo, useState, useCallback } from "react";
import api, { AUTH_STORAGE_KEY } from "../services/http";
import {
  login as apiLogin,
  register as apiRegister,
  logoutSession,
} from "../services/authService";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

function decodeJwt(token) {
  try {
    const [, payload] = token.split(".");
    if (!payload) return null;
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(decodeURIComponent(escape(json)));
  } catch {
    return null;
  }
}

function getJwtExpMillis(token) {
  const payload = decodeJwt(token);
  const expSec = payload?.exp;
  return typeof expSec === "number" ? expSec * 1000 : null;
}

function normalizeAuth(payload) {
  if (!payload) return null;
  const token = payload.Token ?? payload.token;
  const role = payload.Role ?? payload.role;
  const userName = payload.UserName ?? payload.userName;
  const firstName = payload.FirstName ?? payload.firstName;
  const lastName = payload.LastName ?? payload.lastName;
  const refreshToken = payload.RefreshToken ?? payload.refreshToken ?? null;
  const refreshTokenExpiresAt =
    payload.RefreshTokenExpiresAt ?? payload.refreshTokenExpiresAt ?? null;

  if (!token || !userName) return null;

  return {
    token,
    refreshToken,
    refreshTokenExpiresAt,
    user: {
      email: userName,
      roles: role ? [role] : [],
      firstName,
      lastName,
    },
  };
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return parsed?.token ? parsed : null;
    } catch {
      return null;
    }
  });

  // Attach/remove Authorization header
  useEffect(() => {
    if (auth?.token) {
      api.defaults.headers.common.Authorization = `Bearer ${auth.token}`;
    } else {
      delete api.defaults.headers.common.Authorization;
    }
  }, [auth?.token]);

  // Persist to storage
  useEffect(() => {
    if (auth) localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(auth));
    else localStorage.removeItem(AUTH_STORAGE_KEY);
  }, [auth]);

  // Stay in sync when http.js refreshes or clears tokens
  useEffect(() => {
    const onUpdated = (e) => {
      if (e?.detail?.token) setAuth(e.detail);
    };
    const onCleared = () => {
      setAuth(null);
    };
    window.addEventListener("ssp:auth-updated", onUpdated);
    window.addEventListener("ssp:auth-cleared", onCleared);
    return () => {
      window.removeEventListener("ssp:auth-updated", onUpdated);
      window.removeEventListener("ssp:auth-cleared", onCleared);
    };
  }, []);

  const login = useCallback(async ({ email, password }) => {
    const res = await apiLogin({ email, password });
    const normalized = normalizeAuth(res);
    if (!normalized) throw new Error("Invalid auth response.");
    setAuth(normalized);
    return normalized;
  }, []);

  const register = useCallback(async (payload) => {
    const res = await apiRegister(payload);
    const normalized = normalizeAuth(res);
    if (!normalized) throw new Error("Invalid auth response.");
    setAuth(normalized);
    return normalized;
  }, []);

  const logout = useCallback(() => {
    const currentRefresh = auth?.refreshToken ?? null;
    // Best-effort server logout
    logoutSession(currentRefresh).catch(() => {});
    delete api.defaults.headers.common.Authorization;
    setAuth(null);
  }, [auth?.refreshToken]);

  const isInRole = useCallback(
    (role) => !!auth?.user?.roles?.includes(role),
    [auth]
  );

  const hasAnyRole = useCallback(
    (roles = []) => {
      if (!roles?.length) return true;
      const userRoles = auth?.user?.roles ?? [];
      return roles.some((r) => userRoles.includes(r));
    },
    [auth]
  );

  const updateUser = useCallback((patch) => {
    setAuth((a) => (a ? { ...a, user: { ...a.user, ...patch } } : a));
  }, []);

  // Only timer-logout if there is no refreshToken to transparently renew the session
  useEffect(() => {
    if (!auth?.token || auth?.refreshToken) return;

    const expMs = getJwtExpMillis(auth.token);
    if (!expMs) return;

    const delay = Math.max(0, expMs - Date.now() - 5000);
    const timer = setTimeout(() => {
      setAuth(null);
    }, delay);

    return () => clearTimeout(timer);
  }, [auth?.token, auth?.refreshToken]);

  const value = useMemo(
    () => ({
      auth,
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      refreshToken: auth?.refreshToken ?? null,
      isAuthenticated: !!auth?.token,
      login,
      register,
      logout,
      isInRole,
      hasAnyRole,
      updateUser,
    }),
    [auth, login, register, logout, isInRole, hasAnyRole, updateUser]
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
