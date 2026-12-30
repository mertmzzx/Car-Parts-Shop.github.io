import { useEffect, useMemo, useState } from "react";
import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Dropdown } from "react-bootstrap";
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
  FiBell,
  FiCheckCircle,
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
  const [attention, setAttention] = useState({
    pendingOrders: 0,
    lowStockParts: 0,
    pendingStockAlerts: 0,
    pendingReturns: 0,
    newContactMessages: 0,
    unansweredQuestions: 0,
    total: 0,
  });

  // Fetch attention counts on mount and route changes (no polling loop)
  useEffect(() => {
    let cancelled = false;
    http
      .get("/api/admin/attention-counts")
      .then((res) => {
        if (cancelled || !res?.data) return;
        const d = res.data;
        const next = {
          pendingOrders: Number(d.pendingOrders ?? d.PendingOrders ?? 0),
          lowStockParts: Number(d.lowStockParts ?? d.LowStockParts ?? 0),
          pendingStockAlerts: Number(d.pendingStockAlerts ?? d.PendingStockAlerts ?? 0),
          pendingReturns: Number(d.pendingReturns ?? d.PendingReturns ?? 0),
          newContactMessages: Number(d.newContactMessages ?? d.NewContactMessages ?? 0),
          unansweredQuestions: Number(d.unansweredQuestions ?? d.UnansweredQuestions ?? 0),
        };
        const total = Number(
          d.total ??
            d.Total ??
            next.pendingOrders +
              next.lowStockParts +
              next.pendingStockAlerts +
              next.pendingReturns +
              next.newContactMessages +
              next.unansweredQuestions
        );
        setAttention({ ...next, total });
      })
      .catch(() => {
        // non-blocking
      });
    return () => {
      cancelled = true;
    };
  }, [location.pathname]);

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
      { to: "/dashboard", label: t("nav.dashboard"), icon: <FiGrid />, badge: 0 },
      { to: "/orders", label: t("nav.orders"), icon: <FiShoppingBag />, badge: attention.pendingOrders, tone: "amber" },
      { to: "/products", label: t("nav.products"), icon: <FiPackage />, badge: attention.lowStockParts, tone: "rose" },
      { to: "/reviews", label: t("nav.reviews"), icon: <FiMessageSquare />, badge: 0 },
      { to: "/promos", label: t("nav.promos"), icon: <FiTag />, badge: 0 },
      { to: "/bundles", label: t("nav.bundles"), icon: <FiLayers />, badge: 0 },
      { to: "/returns", label: t("nav.returns"), icon: <FiRotateCcw />, badge: attention.pendingReturns, tone: "amber" },
      { to: "/inbox", label: t("nav.inbox"), icon: <FiMail />, badge: attention.newContactMessages, tone: "sky" },
      { to: "/questions", label: t("nav.questions"), icon: <FiHelpCircle />, badge: attention.unansweredQuestions, tone: "primary" },
      ...(isAdmin
        ? [
            { to: "/users", label: t("nav.users"), icon: <FiUsers />, badge: 0 },
            { to: "/logs", label: t("nav.logs"), icon: <FiFileText />, badge: 0 },
          ]
        : []),
    ],
    [isAdmin, t, attention]
  );

  const attentionQueues = useMemo(
    () =>
      [
        { key: "pendingOrders", count: attention.pendingOrders, to: "/orders", Icon: FiShoppingBag, tone: "amber" },
        { key: "lowStockParts", count: attention.lowStockParts, to: "/products?stock=low", Icon: FiPackage, tone: "rose" },
        { key: "pendingStockAlerts", count: attention.pendingStockAlerts, to: "/dashboard", Icon: FiBell, tone: "amber" },
        { key: "pendingReturns", count: attention.pendingReturns, to: "/returns", Icon: FiRotateCcw, tone: "amber" },
        { key: "newContactMessages", count: attention.newContactMessages, to: "/inbox", Icon: FiMail, tone: "sky" },
        { key: "unansweredQuestions", count: attention.unansweredQuestions, to: "/questions", Icon: FiHelpCircle, tone: "primary" },
      ].filter((q) => q.count > 0),
    [attention]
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
              {it.badge > 0 && (
                <span className={`adm-nav-badge is-${it.tone || "primary"} tabular-nums`}>
                  {it.badge > 99 ? "99+" : it.badge}
                </span>
              )}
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

            <Dropdown align="end" className="adm-bell-dropdown">
              <Dropdown.Toggle
                as="button"
                type="button"
                className="adm-theme-btn adm-bell-btn"
                aria-label={t("attention.title")}
                title={t("attention.title")}
              >
                <FiBell size={15} aria-hidden="true" />
                {attention.total > 0 && (
                  <span className="adm-bell-count tabular-nums">
                    {attention.total > 99 ? "99+" : attention.total}
                  </span>
                )}
              </Dropdown.Toggle>

              <Dropdown.Menu className="adm-bell-menu">
                <div className="adm-bell-header">
                  <span className="fw-bold">{t("attention.title")}</span>
                  <span className={`adm-pill ${attention.total > 0 ? "adm-pill-amber" : "adm-pill-emerald"}`} style={{ padding: "1px 8px", fontSize: "0.7rem" }}>
                    {attention.total}
                  </span>
                </div>

                {attentionQueues.length === 0 ? (
                  <div className="adm-bell-empty">
                    <FiCheckCircle size={20} style={{ color: "var(--adm-emerald)" }} aria-hidden="true" />
                    <div className="fw-semibold mt-1">{t("attention.allCaughtUp")}</div>
                    <div className="small text-muted">{t("attention.emptyDesc")}</div>
                  </div>
                ) : (
                  <div className="adm-bell-list">
                    {attentionQueues.map(({ key, count, to, Icon, tone }) => (
                      <Dropdown.Item
                        key={key}
                        className="adm-bell-item"
                        onClick={() => navigate(to)}
                      >
                        <span className={`adm-bell-item-icon is-${tone}`} aria-hidden="true">
                          <Icon size={14} />
                        </span>
                        <span className="adm-bell-item-label">{t(`attention.items.${key}`)}</span>
                        <span className={`adm-nav-badge is-${tone} tabular-nums`}>{count}</span>
                      </Dropdown.Item>
                    ))}
                  </div>
                )}
              </Dropdown.Menu>
            </Dropdown>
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
