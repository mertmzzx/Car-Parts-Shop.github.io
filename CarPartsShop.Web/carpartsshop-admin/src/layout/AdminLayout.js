import { useMemo, useState } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";
import RoleBadge from "../components/RoleBadge";
import {
  FiGrid,
  FiShoppingBag,
  FiPackage,
  FiUsers,
  FiLogOut,
  FiMenu,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiStar,
} from "react-icons/fi";

const PAGE_META = {
  "/dashboard": { title: "Dashboard", section: "Overview" },
  "/orders": { title: "Orders", section: "Operations" },
  "/products": { title: "Products", section: "Catalog" },
  "/users": { title: "Users", section: "Administration" },
};

function getInitials(email = "") {
  const local = String(email).split("@")[0] || "A";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");
  const primaryRole = isAdmin
    ? "Administrator"
    : roles.includes("SalesAssistant")
    ? "SalesAssistant"
    : roles[0] || "";

  const navItems = useMemo(
    () => [
      { to: "/dashboard", label: "Dashboard", icon: <FiGrid /> },
      { to: "/orders", label: "Orders", icon: <FiShoppingBag /> },
      { to: "/products", label: "Products", icon: <FiPackage /> },
      ...(isAdmin ? [{ to: "/users", label: "Users", icon: <FiUsers /> }] : []),
    ],
    [isAdmin]
  );

  const pageMeta = useMemo(() => {
    const match = Object.keys(PAGE_META).find((path) => location.pathname.startsWith(path));
    return match ? PAGE_META[match] : { title: "Admin Panel", section: "Workspace" };
  }, [location.pathname]);

  const initials = useMemo(() => getInitials(user?.email), [user?.email]);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className={`adm-shell${mobileOpen ? " is-open" : ""}${collapsed ? " is-collapsed" : ""}`}>
      {/* Sidebar */}
      <aside className="adm-sidebar" aria-label="Primary navigation">
        <div className="adm-brand">
          <NavLink
            to="/dashboard"
            className="adm-brand-link"
            onClick={() => setMobileOpen(false)}
          >
            <div className="adm-brand-mark" aria-hidden="true">
              <FiStar />
            </div>
            <div className="adm-brand-text">
              <span className="adm-brand-name">Silver Star Parts</span>
              <span className="adm-brand-sub">Admin Console</span>
            </div>
          </NavLink>

          <button
            type="button"
            className="adm-icon-btn d-lg-none"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="adm-nav-section-label">Menu</div>
        <nav className="adm-nav">
          {navItems.map((it) => (
            <NavLink
              key={it.to}
              to={it.to}
              title={collapsed ? it.label : undefined}
              className={({ isActive }) => `adm-link${isActive ? " active" : ""}`}
              onClick={() => setMobileOpen(false)}
            >
              <span className="icon" aria-hidden="true">
                {it.icon}
              </span>
              <span className="label">{it.label}</span>
            </NavLink>
          ))}
        </nav>

        <button
          type="button"
          className="adm-collapse-toggle d-none d-lg-inline-flex"
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <FiChevronRight size={16} /> : <FiChevronLeft size={16} />}
          {!collapsed && <span>Collapse</span>}
        </button>

        {user && (
          <div className="adm-footer">
            <div className="adm-user-card" title={user.email}>
              <div className="adm-user-avatar" aria-hidden="true">
                {initials}
              </div>
              <div className="adm-user-info">
                <div className="email">{user.email}</div>
                <div className="d-flex flex-wrap gap-1">
                  {roles.map((r) => (
                    <RoleBadge key={r} role={r === "Admin" ? "Administrator" : r} />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="adm-logout"
              onClick={handleLogout}
              title="Sign out"
            >
              <FiLogOut size={16} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        )}
      </aside>

      {/* Main Column */}
      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-mobile-menu-btn d-lg-none"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
            >
              <FiMenu />
            </button>
            <div className="adm-breadcrumb">
              <div className="adm-breadcrumb-trail">
                <span>Silver Star</span>
                <span aria-hidden="true">/</span>
                <span>{pageMeta.section}</span>
              </div>
              <div className="adm-breadcrumb-title">{pageMeta.title}</div>
            </div>
          </div>

          <div className="adm-topbar-right">
            {user && (
              <div className="adm-topbar-user">
                <div className="adm-topbar-avatar" aria-hidden="true">
                  {initials}
                </div>
                <span className="adm-topbar-email" title={user.email}>
                  {user.email}
                </span>
                <span className="d-none d-md-inline-flex">
                  <RoleBadge role={primaryRole} />
                </span>
              </div>
            )}
            <button
              type="button"
              className="adm-topbar-logout"
              onClick={handleLogout}
              title="Sign out"
            >
              <FiLogOut size={15} aria-hidden="true" />
              <span className="d-none d-sm-inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="adm-content">
          <Outlet />
        </main>
      </div>

      {/* Backdrop for mobile */}
      <div
        className="adm-backdrop d-lg-none"
        aria-hidden="true"
        onClick={() => setMobileOpen(false)}
      />
    </div>
  );
}
