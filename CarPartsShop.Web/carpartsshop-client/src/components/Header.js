import { useEffect, useState } from "react";
import { Navbar, Nav, Container, Dropdown, Form } from "react-bootstrap";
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
} from "react-icons/bs";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { useTheme } from "../context/ThemeContext";
import { useI18n } from "../context/I18nContext";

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
  const { isDark, toggleTheme } = useTheme();
  const { lang, setLang, t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [scrolled, setScrolled] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setExpanded(false);
  }, [location.pathname, location.search]);

  function handleLogout() {
    logout();
    setExpanded(false);
    navigate("/");
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const trimmed = query.trim();
    setExpanded(false);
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
          <Link
            to="/wishlist"
            className="header-cart-link"
            aria-label={wishlistAriaLabel}
          >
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
              to="/about"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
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

          {/* Quick Search */}
          <Form onSubmit={handleSearchSubmit} className="header-search me-lg-3" role="search">
            <BsSearch className="header-search-icon" aria-hidden="true" />
            <Form.Control
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("nav.searchPlaceholder")}
              aria-label={t("nav.searchLabel")}
              className="header-search-input"
            />
          </Form>

          {/* Right controls */}
          <Nav className="align-items-lg-center gap-2 mt-2 mt-lg-0">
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
            <div className="d-none d-lg-inline-flex align-items-center gap-2">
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
                {isDark ? <BsSun size={17} /> : <BsMoonStars size={16} />}
              </button>

              <Link
                to="/wishlist"
                className="header-cart-link"
                aria-label={wishlistAriaLabel}
                title={t("nav.wishlist")}
              >
                <BsHeart size={17} />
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
                <BsCart3 size={18} />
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
                    `btn-ghost text-center${isActive ? " active" : ""}`
                  }
                >
                  {t("nav.signIn")}
                </Nav.Link>
                <Nav.Link
                  as={NavLink}
                  to="/register"
                  className="btn-cta text-center"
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
                  <Dropdown.Item as={Link} to="/account/orders">
                    <BsBoxSeam size={15} /> {t("nav.myOrders")}
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/wishlist">
                    <BsHeart size={15} /> {t("nav.wishlist")}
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
