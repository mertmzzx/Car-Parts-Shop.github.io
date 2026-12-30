import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiSearch,
  FiGrid,
  FiShoppingBag,
  FiPackage,
  FiMessageSquare,
  FiTag,
  FiLayers,
  FiRotateCcw,
  FiMail,
  FiHelpCircle,
  FiFileText,
  FiUsers,
  FiSun,
  FiMoon,
  FiGlobe,
  FiLogOut,
  FiCornerDownLeft,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { useTheme } from "../context/ThemeContext";

export default function CommandPalette({ open, onClose }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t, lang, toggleLang } = useI18n();
  const { isDark, toggleTheme } = useTheme();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);
  const listRef = useRef(null);

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const items = useMemo(() => {
    const navGroup = t("palette.groupNavigation");
    const actionGroup = t("palette.groupActions");

    const list = [
      {
        id: "nav-dashboard",
        group: navGroup,
        label: t("nav.dashboard"),
        hint: "/dashboard",
        keywords: "dashboard home overview stats analytics kpi табло преглед",
        Icon: FiGrid,
        run: () => navigate("/dashboard"),
      },
      {
        id: "nav-orders",
        group: navGroup,
        label: t("nav.orders"),
        hint: "/orders",
        keywords: "orders invoice fulfillment shipping поръчки фактура",
        Icon: FiShoppingBag,
        run: () => navigate("/orders"),
      },
      {
        id: "nav-products",
        group: navGroup,
        label: t("nav.products"),
        hint: "/products",
        keywords: "products parts catalog sku stock inventory продукти части каталог",
        Icon: FiPackage,
        run: () => navigate("/products"),
      },
      {
        id: "nav-reviews",
        group: navGroup,
        label: t("nav.reviews"),
        hint: "/reviews",
        keywords: "reviews ratings moderation feedback отзиви оценки",
        Icon: FiMessageSquare,
        run: () => navigate("/reviews"),
      },
      {
        id: "nav-promos",
        group: navGroup,
        label: t("nav.promos"),
        hint: "/promos",
        keywords: "promos coupons discounts codes промо кодове отстъпки",
        Icon: FiTag,
        run: () => navigate("/promos"),
      },
      {
        id: "nav-bundles",
        group: navGroup,
        label: t("nav.bundles"),
        hint: "/bundles",
        keywords: "bundles service kits packages комплекти пакети сервизни",
        Icon: FiLayers,
        run: () => navigate("/bundles"),
      },
      {
        id: "nav-returns",
        group: navGroup,
        label: t("nav.returns"),
        hint: "/returns",
        keywords: "returns rma refunds рекламации връщане възстановяване",
        Icon: FiRotateCcw,
        run: () => navigate("/returns"),
      },
      {
        id: "nav-inbox",
        group: navGroup,
        label: t("nav.inbox"),
        hint: "/inbox",
        keywords: "inbox contact messages support email съобщения контакти запитвания",
        Icon: FiMail,
        run: () => navigate("/inbox"),
      },
      {
        id: "nav-questions",
        group: navGroup,
        label: t("nav.questions"),
        hint: "/questions",
        keywords: "questions answers qa faq въпроси отговори",
        Icon: FiHelpCircle,
        run: () => navigate("/questions"),
      },
    ];

    if (isAdmin) {
      list.push(
        {
          id: "nav-users",
          group: navGroup,
          label: t("nav.users"),
          hint: "/users",
          keywords: "users roles permissions accounts потребители роли",
          Icon: FiUsers,
          run: () => navigate("/users"),
        },
        {
          id: "nav-logs",
          group: navGroup,
          label: t("nav.logs"),
          hint: "/logs",
          keywords: "audit logs history activity events одит логове история активност",
          Icon: FiFileText,
          run: () => navigate("/logs"),
        }
      );
    }

    list.push(
      {
        id: "act-theme",
        group: actionGroup,
        label: isDark ? t("theme.switchToLight") : t("theme.switchToDark"),
        hint: isDark ? t("palette.lightMode") : t("palette.darkMode"),
        keywords: "theme dark light mode appearance тема тъмен светъл",
        Icon: isDark ? FiSun : FiMoon,
        run: () => toggleTheme(),
      },
      {
        id: "act-lang",
        group: actionGroup,
        label:
          lang === "bg"
            ? t("palette.switchToEn")
            : t("palette.switchToBg"),
        hint: lang === "bg" ? "EN" : "BG",
        keywords: "language bg en bulgarian english език български английски",
        Icon: FiGlobe,
        run: () => toggleLang(),
      },
      {
        id: "act-logout",
        group: actionGroup,
        label: t("nav.signOut"),
        hint: t("nav.logout"),
        keywords: "logout sign out exit изход",
        Icon: FiLogOut,
        danger: true,
        run: () => {
          logout();
          navigate("/login", { replace: true });
        },
      }
    );

    return list;
  }, [isAdmin, isDark, lang, logout, navigate, t, toggleLang, toggleTheme]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.hint.toLowerCase().includes(q) ||
        item.keywords.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (filtered.length ? (prev + 1) % filtered.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === "Enter" && filtered[activeIndex]) {
        e.preventDefault();
        const chosen = filtered[activeIndex];
        onClose();
        chosen.run();
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, filtered, activeIndex, onClose]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const activeEl = listRef.current.querySelector('[data-active="true"]');
    if (activeEl) {
      activeEl.scrollIntoView({ block: "nearest" });
    }
  }, [open, activeIndex]);

  if (!open) return null;

  // Group filtered items preserving order
  const groups = [];
  let runningIdx = 0;
  for (const item of filtered) {
    let grp = groups.find((g) => g.title === item.group);
    if (!grp) {
      grp = { title: item.group, entries: [] };
      groups.push(grp);
    }
    grp.entries.push({ item, index: runningIdx });
    runningIdx += 1;
  }

  return (
    <div
      className="adm-palette-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t("palette.title")}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="adm-palette-modal">
        <div className="adm-palette-input-row">
          <FiSearch size={18} className="adm-palette-search-icon" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            className="adm-palette-input"
            placeholder={t("palette.placeholder")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label={t("palette.placeholder")}
          />
          <kbd className="adm-kbd">Esc</kbd>
        </div>

        <div className="adm-palette-list" ref={listRef}>
          {filtered.length === 0 ? (
            <div className="adm-palette-empty">{t("palette.noResults")}</div>
          ) : (
            groups.map((grp) => (
              <div key={grp.title} className="adm-palette-group">
                <div className="adm-palette-group-title">{grp.title}</div>
                {grp.entries.map(({ item, index }) => {
                  const { Icon } = item;
                  const isActive = index === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-active={isActive}
                      className={`adm-palette-item${isActive ? " is-active" : ""}${
                        item.danger ? " is-danger" : ""
                      }`}
                      onMouseEnter={() => setActiveIndex(index)}
                      onClick={() => {
                        onClose();
                        item.run();
                      }}
                    >
                      <span className="adm-palette-item-icon" aria-hidden="true">
                        <Icon size={16} />
                      </span>
                      <span className="adm-palette-item-label">{item.label}</span>
                      <span className="adm-palette-item-hint">{item.hint}</span>
                      {isActive && (
                        <FiCornerDownLeft size={14} className="adm-palette-enter-icon" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="adm-palette-footer">
          <span>
            <kbd className="adm-kbd">↑↓</kbd> {t("palette.hintNavigate")}
          </span>
          <span>
            <kbd className="adm-kbd">↵</kbd> {t("palette.hintSelect")}
          </span>
          <span>
            <kbd className="adm-kbd">Esc</kbd> {t("palette.hintClose")}
          </span>
        </div>
      </div>
    </div>
  );
}
