import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function ProtectedRoute({ roles }) {
  const { user, token } = useAuth();

  if (!user || !token) return <Navigate to="/login" replace />;

  if (roles?.length) {
    const myRoles = Array.isArray(user.roles) ? user.roles : [];
    const ok = roles.some((r) => myRoles.includes(r));
    if (!ok) return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
