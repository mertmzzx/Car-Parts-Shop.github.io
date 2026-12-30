import { useEffect, useRef, useState } from "react";
import { Navbar, Nav, Container, Dropdown, Form, Spinner } from "react-bootstrap";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import {
  BsCart3,
  BsHeart,
  BsSun,
  BsMoonStars,
  BsSearch,
  BsStarFill,
  BsPerson,
  BsBoxSeam,
  BsGeoAlt,
  BsGrid,
  BsBoxArrowRight,
  BsCarFront,
  BsTruck,
  BsWrenchAdjustable,
} from "react-icons/bs";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { useGarage } from "../context/GarageContext";
import { useTheme } from "../context/ThemeContext";
import { useI18n } from "../context/I18nContext";
import { getProducts } from "../services/productService";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney } from "../utilities/format";

function getInitials(user) {
  const f = (user?.firstName || "").trim();
  const l = (user?.lastName || "").trim();
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase();
  if (f) return f.slice(0, 2).toUpperCase();
  const email = (user?.email || "").trim();
  return email ? email.slice(0, 2).toUpperCase() : "SS";
}

function getDisplayName(user, fallback) {
  if (user?.firstName) return user.firstName;
  if (user?.email) return user.email.split("@")[0];
  return fallback;
}

function LangSwitcher({ lang, setLang, ariaLabel, compact = false }) {
  return (
    <div
      className={`lang-switcher${compact ? " compact" : ""}`}
      role="group"
      aria-label={ariaLabel}
    >
      <button
        type="button"
        className={`lang-btn${lang === "bg" ? " active" : ""}`}
        onClick={() => setLang("bg")}
        aria-pressed={lang === "bg"}
      >
        BG
      </button>
      <span className="lang-sep" aria-hidden="true">|</span>
      <button
        type="button"
        className={`lang-btn${lang === "en" ? " active" : ""}`}
        onClick={() => setLang("en")}
        aria-pressed={lang === "en"}
      >
        EN
      </button>
    </div>
  );
}

export default function Header() {
  const { isAuthenticated, user, logout } = useAuth();
  const { count } = useCart();
  const { count: wishlistCount } = useWishlist();
  const { activeVehicle } = useGarage();
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [scrolled, setScrolled] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // Instant search state
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState([]);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setExpanded(false);
    setSearchOpen(false);
  }, [location.pathname, location.search]);

  // Debounced (300ms) live search calling /api/parts?q=...&pageSize=5
  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(async () => {
      try {
        const res = await getProducts({ search: trimmed, page: 1, size: 5 });
        if (!cancelled) {
          setSuggestions(res.items || []);
          setSearchOpen(true);
        }
      } catch {
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    function onDocClick(e) {
      if (searchWrapRef.current && !searchWrapRef.current.contains(e.target)) {
        setSearchOpen(false);
      }
    }
    function onKeyDown(e) {
      if (e.key === "Escape") {
        setSearchOpen(false);
        return;
      }
      // Keyboard `/` quick-search shortcut outside editable fields
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const el = document.activeElement;
        const tag = el?.tagName?.toUpperCase();
        const isEditable =
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          el?.isContentEditable;
        if (!isEditable) {
          e.preventDefault();
          searchInputRef.current?.focus();
          if (query.trim().length >= 2) setSearchOpen(true);
        }
      }
    }
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [query]);

  function handleLogout() {
    logout();
    setExpanded(false);
    navigate("/");
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    setExpanded(false);
    setSearchOpen(false);
    if (trimmed) {
      navigate(`/products?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate("/products");
    }
  }

  const initials = getInitials(user);
  const displayName = getDisplayName(user, t("common.account"));
  const cartAriaLabel = t(count === 1 ? "nav.cartLabelOne" : "nav.cartLabel", { count });
  const wishlistAriaLabel = t(
    wishlistCount === 1 ? "nav.wishlistLabelOne" : "nav.wishlistLabel",
    { count: wishlistCount }
  );
  const garageTarget = isAuthenticated ? "/account/garage" : "/garage";

  return (
    <Navbar
      expand="lg"
      expanded={expanded}
      onToggle={setExpanded}
      sticky="top"
      className={`header-glass border-0${scrolled ? " is-scrolled" : ""}`}
    >
      <Container fluid="xl" className="px-3 px-md-4">
        {/* Brand */}
        <Navbar.Brand as={Link} to="/" className="ssp-brand me-lg-3">
          <span className="brand-mark" aria-hidden="true">
            <BsStarFill size={16} className="brand-mark-star" />
          </span>
          <span className="brand-text-wrap">
            <span className="brand-text">{t("common.brandName")}</span>
            <span className="brand-subtext">{t("common.brandSub")}</span>
          </span>
        </Navbar.Brand>

        {/* Mobile right controls */}
        <div className="d-flex align-items-center gap-1 gap-sm-2 d-lg-none">
          <button
            type="button"
            className="header-icon-btn"
            onClick={toggleTheme}
            aria-label={t("nav.themeToggle")}
            title={t("nav.themeToggle")}
          >
            {isDark ? <BsSun size={16} /> : <BsMoonStars size={15} />}
          </button>
          <Link to="/wishlist" className="header-cart-link" aria-label={wishlistAriaLabel}>
            <BsHeart size={16} />
            {wishlistCount > 0 && (
              <span key={wishlistCount} className="header-cart-badge wishlist-badge">
                {wishlistCount > 99 ? "99+" : wishlistCount}
              </span>
            )}
          </Link>
          <Link to="/cart" className="header-cart-link" aria-label={cartAriaLabel}>
            <BsCart3 size={17} />
            {count > 0 && (
              <span key={count} className="header-cart-badge">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>
          <Navbar.Toggle aria-controls="main-nav" className="navbar-toggler-custom" />
        </div>

        <Navbar.Collapse id="main-nav" className="ssp-collapse">
          {/* Primary Navigation */}
          <Nav className="me-auto gap-1 align-items-lg-center">
            <Nav.Link
              as={NavLink}
              to="/"
              end
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              {t("nav.home")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/products"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              {t("nav.catalog")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/bundles"
              className={({ isActive }) => `nav-pill text-nowrap${isActive ? " active" : ""}`}
            >
              {t("nav.bundles")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/maintenance"
              className={({ isActive }) => `nav-pill text-nowrap d-lg-none d-xl-inline-flex${isActive ? " active" : ""}`}
            >
              {t("nav.maintenance")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/track"
              className={({ isActive }) => `nav-pill text-nowrap d-lg-none d-xl-inline-flex${isActive ? " active" : ""}`}
            >
              {t("nav.track")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/about"
              className={({ isActive }) => `nav-pill d-lg-none d-xxl-inline-flex${isActive ? " active" : ""}`}
            >
              {t("nav.about")}
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/contact"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              {t("nav.contact")}
            </Nav.Link>
          </Nav>

          {/* Quick Search with Live Instant Dropdown */}
          <div ref={searchWrapRef} className="header-search-wrap me-lg-2">
            <Form onSubmit={handleSearchSubmit} className="header-search" role="search">
              <BsSearch className="header-search-icon" aria-hidden="true" />
              <Form.Control
                ref={searchInputRef}
                type="search"
                value={query}
                onFocus={() => {
                  if (query.trim().length >= 2) setSearchOpen(true);
                }}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (e.target.value.trim().length >= 2) setSearchOpen(true);
                  else setSearchOpen(false);
                }}
                placeholder={t("nav.searchPlaceholder")}
                aria-label={t("nav.searchLabel")}
                className="header-search-input"
              />
            </Form>

            {searchOpen && query.trim().length >= 2 && (
              <div className="search-instant-dropdown" role="listbox" aria-label={t("nav.searchLabel")}>
                {searching ? (
                  <div className="d-flex align-items-center justify-content-center gap-2 py-3 text-muted small">
                    <Spinner animation="border" size="sm" />
                    <span>{t("nav.searchSearching")}</span>
                  </div>
                ) : suggestions.length === 0 ? (
                  <div className="py-3 px-3 text-center text-muted small">
                    {t("nav.searchNoResults")}
                  </div>
                ) : (
                  <>
                    {suggestions.map((item) => (
                      <Link
                        key={item.id}
                        to={`/products/${item.id}`}
                        className="search-instant-item text-decoration-none"
                        onClick={() => {
                          setSearchOpen(false);
                          setExpanded(false);
                        }}
                      >
                        <img
                          src={resolveImageUrl(item.imageUrl, item.name, item.categoryName, item.sku)}
                          alt={item.name}
                          onError={handleImageError(item.name)}
                          className="search-instant-thumb"
                        />
                        <div className="min-w-0 flex-grow-1">
                          <div className="fw-semibold small text-truncate search-instant-title">
                            {item.name}
                          </div>
                          {item.brand && (
                            <div className="text-muted" style={{ fontSize: "0.7rem" }}>
                              {item.brand}
                            </div>
                          )}
                        </div>
                        <span className="fw-bold small text-primary tabular-nums flex-shrink-0">
                          {formatMoney(item.price, lang)}
                        </span>
                      </Link>
                    ))}
                    <Link
                      to={`/products?q=${encodeURIComponent(query.trim())}`}
                      className="search-instant-all text-decoration-none"
                      onClick={() => {
                        setSearchOpen(false);
                        setExpanded(false);
                      }}
                    >
                      {t("nav.searchViewAll")}
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Right controls */}
          <Nav className="align-items-lg-center gap-2 mt-2 mt-lg-0">
            {/* Active Garage Vehicle Pill (shown when user has saved vehicle) */}
            {activeVehicle && (
              <Link
                to={garageTarget}
                className="garage-header-pill text-decoration-none text-nowrap"
                title={t("nav.garage")}
              >
                <BsCarFront size={13} className="flex-shrink-0" />
                <span className="text-truncate" style={{ maxWidth: 112 }}>
                  {activeVehicle.make} {activeVehicle.model}
                </span>
              </Link>
            )}

            {/* Mobile Language Switcher inside menu */}
            <div className="d-flex align-items-center justify-content-between d-lg-none pb-2 mb-1 border-bottom">
              <span className="small text-muted">{t("nav.languageToggle")}</span>
              <LangSwitcher
                lang={lang}
                setLang={setLang}
                ariaLabel={t("nav.languageToggle")}
                compact
              />
            </div>

            {/* Desktop controls */}
            <div className="d-none d-lg-inline-flex align-items-center gap-1">
              <LangSwitcher
                lang={lang}
                setLang={setLang}
                ariaLabel={t("nav.languageToggle")}
              />

              <button
                type="button"
                className="header-icon-btn"
                onClick={toggleTheme}
                aria-label={t("nav.themeToggle")}
                title={t("nav.themeToggle")}
              >
                {isDark ? <BsSun size={16} /> : <BsMoonStars size={15} />}
              </button>

              <Link
                to="/wishlist"
                className="header-cart-link"
                aria-label={wishlistAriaLabel}
                title={t("nav.wishlist")}
              >
                <BsHeart size={16} />
                {wishlistCount > 0 && (
                  <span key={wishlistCount} className="header-cart-badge wishlist-badge">
                    {wishlistCount > 99 ? "99+" : wishlistCount}
                  </span>
                )}
              </Link>

              <Link
                to="/cart"
                className="header-cart-link"
                aria-label={cartAriaLabel}
                title={t("footer.cart")}
              >
                <BsCart3 size={17} />
                {count > 0 && (
                  <span key={count} className="header-cart-badge">
                    {count > 99 ? "99+" : count}
                  </span>
                )}
              </Link>
            </div>

            {!isAuthenticated ? (
              <div className="d-flex flex-column flex-lg-row gap-2 w-100 w-lg-auto">
                <Nav.Link
                  as={NavLink}
                  to="/login"
                  className={({ isActive }) =>
                    `btn-ghost text-center text-nowrap${isActive ? " active" : ""}`
                  }
                >
                  {t("nav.signIn")}
                </Nav.Link>
                <Nav.Link
                  as={NavLink}
                  to="/register"
                  className="btn-cta text-center text-nowrap"
                >
                  {t("nav.createAccount")}
                </Nav.Link>
              </div>
            ) : (
              <Dropdown align="end" className="w-100 w-lg-auto">
                <Dropdown.Toggle
                  id="header-account-menu"
                  variant="link"
                  className="account-dropdown-toggle text-decoration-none w-100 justify-content-between justify-content-lg-start"
                >
                  <span className="d-inline-flex align-items-center gap-2">
                    <span className="avatar-chip">{initials}</span>
                    <span>{displayName}</span>
                  </span>
                </Dropdown.Toggle>

                <Dropdown.Menu className="account-menu">
                  <div className="px-3 py-2 border-bottom mb-1">
                    <div className="fw-semibold small text-truncate">
                      {user?.firstName && user?.lastName
                        ? `${user.firstName} ${user.lastName}`
                        : displayName}
                    </div>
                    <div className="text-muted text-truncate" style={{ fontSize: "0.76rem" }}>
                      {user?.email || t("common.customer")}
                    </div>
                  </div>
                  <Dropdown.Item as={Link} to="/account">
                    <BsGrid size={15} /> {t("nav.overview")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/garage">
                    <BsCarFront size={15} /> {t("nav.garage")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/maintenance">
                    <BsWrenchAdjustable size={15} /> {t("nav.maintenance")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/orders">
                    <BsBoxSeam size={15} /> {t("nav.myOrders")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/wishlist">
                    <BsHeart size={15} /> {t("nav.wishlist")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/track">
                    <BsTruck size={15} /> {t("nav.track")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/addresses">
                    <BsGeoAlt size={15} /> {t("nav.addresses")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/profile">
                    <BsPerson size={15} /> {t("nav.profilePassword")}
                  </Dropdown.Item>
                  <Dropdown.Divider className="my-1" />
                  <Dropdown.Item onClick={handleLogout} className="text-danger">
                    <BsBoxArrowRight size={15} /> {t("nav.signOut")}
                  </Dropdown.Item>
                </Dropdown.Menu>
              </Dropdown>
            )}
          </Nav>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
