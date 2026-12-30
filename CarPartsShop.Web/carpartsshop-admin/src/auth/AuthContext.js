import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { jwtDecode } from "jwt-decode";
import http from "../api/http";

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
    const raw = localStorage.getItem("auth_user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    localStorage.removeItem("auth_user");
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("auth_token"));
  const [user, setUser] = useState(readStoredUser);
  const [loading, setLoading] = useState(false);

  // Sync token in storage
  useEffect(() => {
    if (token) localStorage.setItem("auth_token", token);
    else localStorage.removeItem("auth_token");
  }, [token]);

  // Validate token on mount or when token changes
  useEffect(() => {
    if (!token) {
      setUser(null);
      localStorage.removeItem("auth_user");
      return;
    }

    try {
      const payload = jwtDecode(token);
      const now = Math.floor(Date.now() / 1000);
      if (payload.exp && payload.exp < now) {
        setToken(null);
        setUser(null);
        localStorage.removeItem("auth_token");
        localStorage.removeItem("auth_user");
        return;
      }

      setUser((prev) => {
        if (prev) return prev;
        const rolesArr = parseRolesFromToken(token).filter(Boolean);
        const u = { email: payload.email || payload.sub || "user", roles: rolesArr };
        localStorage.setItem("auth_user", JSON.stringify(u));
        return u;
      });
    } catch {
      setToken(null);
      setUser(null);
      localStorage.removeItem("auth_token");
      localStorage.removeItem("auth_user");
    }
  }, [token]);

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

      setToken(jwt);
      setUser(userObj);
      localStorage.setItem("auth_user", JSON.stringify(userObj));

      return { ok: true, user: userObj };
    } catch (err) {
      const msg =
        err?.response?.status === 401
          ? "Invalid email or password."
          : err?.response?.data?.message ||
            (typeof err?.response?.data === "string" ? err.response.data : null) ||
            err?.message ||
            "Login failed.";
      return { ok: false, error: msg };
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    localStorage.removeItem("auth_token");
    localStorage.removeItem("auth_user");
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, login, logout }),
    [user, token, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
