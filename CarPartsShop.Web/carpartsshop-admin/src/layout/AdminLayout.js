import { useEffect, useMemo, useState } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import RoleBadge from "../components/RoleBadge";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";
import CommandPalette from "../components/CommandPalette";
import ShortcutsModal from "../components/ShortcutsModal";
import {
  FiGrid,
  FiShoppingBag,
  FiPackage,
  FiUsers,
  FiMessageSquare,
  FiTag,
  FiLayers,
  FiRotateCcw,
  FiMail,
  FiFileText,
  FiLogOut,
  FiMenu,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiStar,
  FiSearch,
  FiHelpCircle,
  FiExternalLink,
} from "react-icons/fi";

function getInitials(email = "") {
  const local = String(email).split("@")[0] || "A";
  const parts = local.split(/[._-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return local.slice(0, 2).toUpperCase();
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [apiHealth, setApiHealth] = useState("checking"); // "checking" | "ok" | "down"

  // Single lightweight GET /health check on mount (no polling, no banner)
  useEffect(() => {
    let cancelled = false;
    http
      .get("/health", { skipAuth: true, timeout: 8000 })
      .then((res) => {
        if (!cancelled) {
          setApiHealth(res.status >= 200 && res.status < 300 ? "ok" : "down");
        }
      })
      .catch(() => {
        if (!cancelled) setApiHealth("down");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Global keyboard shortcuts: Ctrl+K / Cmd+K and '?'
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShortcutsOpen(false);
        setPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target;
      const isEditable =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if (!isEditable && !e.ctrlKey && !e.metaKey && !e.altKey && e.key === "?") {
        e.preventDefault();
        setPaletteOpen(false);
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");
  const primaryRole = isAdmin
    ? "Administrator"
    : roles.includes("SalesAssistant")
    ? "SalesAssistant"
    : roles[0] || "";

  const navItems = useMemo(
    () => [
      { to: "/dashboard", label: t("nav.dashboard"), icon: <FiGrid /> },
      { to: "/orders", label: t("nav.orders"), icon: <FiShoppingBag /> },
      { to: "/products", label: t("nav.products"), icon: <FiPackage /> },
      { to: "/reviews", label: t("nav.reviews"), icon: <FiMessageSquare /> },
      { to: "/promos", label: t("nav.promos"), icon: <FiTag /> },
      { to: "/bundles", label: t("nav.bundles"), icon: <FiLayers /> },
      { to: "/returns", label: t("nav.returns"), icon: <FiRotateCcw /> },
      { to: "/inbox", label: t("nav.inbox"), icon: <FiMail /> },
      { to: "/questions", label: t("nav.questions"), icon: <FiHelpCircle /> },
      ...(isAdmin
        ? [
            { to: "/users", label: t("nav.users"), icon: <FiUsers /> },
            { to: "/logs", label: t("nav.logs"), icon: <FiFileText /> },
          ]
        : []),
    ],
    [isAdmin, t]
  );

  const pageMeta = useMemo(() => {
    const p = location.pathname;
    if (p.startsWith("/dashboard")) {
      return { title: t("nav.dashboard"), section: t("nav.sections.dashboard") };
    }
    if (p.startsWith("/orders")) {
      return { title: t("nav.orders"), section: t("nav.sections.orders") };
    }
    if (p.startsWith("/products")) {
      return { title: t("nav.products"), section: t("nav.sections.products") };
    }
    if (p.startsWith("/reviews")) {
      return { title: t("nav.reviews"), section: t("nav.sections.reviews") };
    }
    if (p.startsWith("/promos")) {
      return { title: t("nav.promos"), section: t("nav.sections.promos") };
    }
    if (p.startsWith("/bundles")) {
      return { title: t("nav.bundles"), section: t("nav.sections.bundles") };
    }
    if (p.startsWith("/returns")) {
      return { title: t("nav.returns"), section: t("nav.sections.returns") };
    }
    if (p.startsWith("/inbox")) {
      return { title: t("nav.inbox"), section: t("nav.sections.inbox") };
    }
    if (p.startsWith("/questions")) {
      return { title: t("nav.questions"), section: t("nav.sections.questions") };
    }
    if (p.startsWith("/users")) {
      return { title: t("nav.users"), section: t("nav.sections.users") };
    }
    if (p.startsWith("/logs")) {
      return { title: t("nav.logs"), section: t("nav.sections.logs") };
    }
    return { title: t("nav.adminPanel"), section: t("nav.workspace") };
  }, [location.pathname, t]);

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
              <span className="adm-brand-name">{t("brand.name")}</span>
              <span className="adm-brand-sub d-inline-flex align-items-center gap-1">
                <span>{t("brand.console")}</span>
                <span
                  className={`adm-health-dot is-${apiHealth}`}
                  title={
                    apiHealth === "ok"
                      ? t("nav.apiHealthy")
                      : apiHealth === "down"
                      ? t("nav.apiUnreachable")
                      : t("nav.apiChecking")
                  }
                  aria-label={
                    apiHealth === "ok"
                      ? t("nav.apiHealthy")
                      : apiHealth === "down"
                      ? t("nav.apiUnreachable")
                      : t("nav.apiChecking")
                  }
                />
              </span>
            </div>
          </NavLink>

          <button
            type="button"
            className="adm-icon-btn d-lg-none"
            aria-label={t("nav.closeMenu")}
            onClick={() => setMobileOpen(false)}
          >
            <FiX size={18} />
          </button>
        </div>

        <div className="adm-nav-section-label">{t("nav.menu")}</div>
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

        <div className="adm-sidebar-bottom">
          <button
            type="button"
            className="adm-collapse-toggle d-none d-lg-inline-flex"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
            title={collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")}
          >
            {collapsed ? <FiChevronRight size={16} /> : <FiChevronLeft size={16} />}
            {!collapsed && <span>{t("nav.collapse")}</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-mobile-menu-btn d-lg-none"
              aria-label={t("nav.openMenu")}
              onClick={() => setMobileOpen(true)}
            >
              <FiMenu />
            </button>
            <div className="adm-breadcrumb">
              <div className="adm-breadcrumb-trail">
                <span>{t("brand.short")}</span>
                <span aria-hidden="true">/</span>
                <span>{pageMeta.section}</span>
              </div>
              <div className="adm-breadcrumb-title">{pageMeta.title}</div>
            </div>
          </div>

          <div className="adm-topbar-right">
            <button
              type="button"
              className="adm-cmd-trigger"
              onClick={() => setPaletteOpen(true)}
              aria-label={t("palette.openTrigger")}
              title={t("palette.openTrigger")}
            >
              <FiSearch size={14} aria-hidden="true" />
              <span className="d-none d-xl-inline">{t("palette.triggerLabel")}</span>
              <kbd className="adm-kbd d-none d-md-inline-flex">Ctrl K</kbd>
            </button>

            <a
              href="https://mertmzzx.github.io/Car-Parts-Shop.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="adm-theme-btn text-decoration-none"
              aria-label={t("nav.viewStorefront")}
              title={t("nav.viewStorefront")}
            >
              <FiExternalLink size={15} aria-hidden="true" />
            </a>
            <button
              type="button"
              className="adm-theme-btn"
              onClick={() => setShortcutsOpen(true)}
              aria-label={t("shortcuts.openTrigger")}
              title={t("shortcuts.openTrigger")}
            >
              <FiHelpCircle size={16} aria-hidden="true" />
            </button>
            <ThemeToggle />
            <LanguageSwitcher />
            {user && (
              <div className="adm-topbar-user">
                <div className="adm-topbar-avatar" aria-hidden="true">
                  {initials}
                </div>
                <span className="adm-topbar-email d-none d-xl-inline" title={user.email}>
                  {user.email}
                </span>
                <span className="d-none d-xxl-inline-flex">
                  <RoleBadge role={primaryRole} />
                </span>
              </div>
            )}
            <button
              type="button"
              className="adm-topbar-logout"
              onClick={handleLogout}
              title={t("nav.signOut")}
            >
              <FiLogOut size={15} aria-hidden="true" />
              <span className="d-none d-sm-inline">{t("nav.logout")}</span>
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

      {/* Global Command Palette */}
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />

      {/* Keyboard Shortcuts Cheat Sheet */}
      <ShortcutsModal show={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
    </div>
  );
}
