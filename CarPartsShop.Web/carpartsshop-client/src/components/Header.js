import { useEffect, useState } from "react";
import { Navbar, Nav, Container, Dropdown, Form } from "react-bootstrap";
import { NavLink, Link, useNavigate, useLocation } from "react-router-dom";
import {
  BsCart3,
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

function getInitials(user) {
  const f = (user?.firstName || "").trim();
  const l = (user?.lastName || "").trim();
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase();
  if (f) return f.slice(0, 2).toUpperCase();
  const email = (user?.email || "").trim();
  return email ? email.slice(0, 2).toUpperCase() : "SS";
}

function getDisplayName(user) {
  if (user?.firstName) return user.firstName;
  if (user?.email) return user.email.split("@")[0];
  return "Account";
}

export default function Header() {
  const { isAuthenticated, user, logout } = useAuth();
  const { count } = useCart();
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

  // Close mobile menu on route change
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
  const displayName = getDisplayName(user);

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
            <span className="brand-text">Silver Star</span>
            <span className="brand-subtext">Auto Parts</span>
          </span>
        </Navbar.Brand>

        {/* Mobile right controls */}
        <div className="d-flex align-items-center gap-2 d-lg-none">
          <Link to="/cart" className="header-cart-link" aria-label={`Cart (${count} items)`}>
            <BsCart3 size={18} />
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
              Home
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/products"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              Catalog
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/about"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              About
            </Nav.Link>
            <Nav.Link
              as={NavLink}
              to="/contact"
              className={({ isActive }) => `nav-pill${isActive ? " active" : ""}`}
            >
              Contact
            </Nav.Link>
          </Nav>

          {/* Quick Search */}
          <Form onSubmit={handleSearchSubmit} className="header-search me-lg-3" role="search">
            <BsSearch className="header-search-icon" aria-hidden="true" />
            <Form.Control
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search part or SKU…"
              aria-label="Search parts"
              className="header-search-input"
            />
          </Form>

          {/* Right controls */}
          <Nav className="align-items-lg-center gap-2 mt-2 mt-lg-0">
            {/* Desktop Cart */}
            <Link
              to="/cart"
              className="header-cart-link d-none d-lg-inline-flex"
              aria-label={`Cart (${count} items)`}
            >
              <BsCart3 size={18} />
              {count > 0 && (
                <span key={count} className="header-cart-badge">
                  {count > 99 ? "99+" : count}
                </span>
              )}
            </Link>

            {!isAuthenticated ? (
              <div className="d-flex flex-column flex-lg-row gap-2 w-100 w-lg-auto">
                <Nav.Link
                  as={NavLink}
                  to="/login"
                  className={({ isActive }) =>
                    `btn-ghost text-center${isActive ? " active" : ""}`
                  }
                >
                  Sign In
                </Nav.Link>
                <Nav.Link
                  as={NavLink}
                  to="/register"
                  className="btn-cta text-center"
                >
                  Create Account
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
                      {user?.email || "Customer"}
                    </div>
                  </div>
                  <Dropdown.Item as={Link} to="/account">
                    <BsGrid size={15} /> Overview
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/orders">
                    <BsBoxSeam size={15} /> My Orders
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/addresses">
                    <BsGeoAlt size={15} /> Addresses
                  </Dropdown.Item>
                  <Dropdown.Item as={Link} to="/account/profile">
                    <BsPerson size={15} /> Profile & Password
                  </Dropdown.Item>
                  <Dropdown.Divider className="my-1" />
                  <Dropdown.Item onClick={handleLogout} className="text-danger">
                    <BsBoxArrowRight size={15} /> Sign Out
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
