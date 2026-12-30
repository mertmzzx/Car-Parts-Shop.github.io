import { Container, Row, Col, Nav } from "react-bootstrap";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BsGrid,
  BsPerson,
  BsBoxSeam,
  BsGeoAlt,
  BsHeart,
  BsCarFront,
  BsBoxArrowRight,
} from "react-icons/bs";
import { useAuth } from "../../context/AuthContext";
import { useGarage } from "../../context/GarageContext";
import { useI18n } from "../../context/I18nContext";

function getInitials(user) {
  const f = (user?.firstName || "").trim();
  const l = (user?.lastName || "").trim();
  if (f && l) return `${f[0]}${l[0]}`.toUpperCase();
  if (f) return f.slice(0, 2).toUpperCase();
  const email = (user?.email || "").trim();
  return email ? email.slice(0, 2).toUpperCase() : "SS";
}

export default function AccountLayout() {
  const { user, logout } = useAuth();
  const { activeVehicle } = useGarage();
  const { t } = useI18n();
  const navigate = useNavigate();

  const fullName =
    user?.firstName && user?.lastName
      ? `${user.firstName} ${user.lastName}`
      : user?.firstName || user?.email?.split("@")[0] || t("common.customer");

  return (
    <Container fluid="xl" className="account-shell px-3 px-md-4">
      <Row className="g-4 align-items-start">
        {/* Sidebar */}
        <Col xs={12} md={4} lg={3} className="no-print">
          <aside className="account-sidebar-card">
            <div className="d-flex align-items-center gap-3 pb-3 mb-3 border-bottom">
              <div className="avatar-chip lg">{getInitials(user)}</div>
              <div className="min-w-0">
                <div className="fw-bold text-truncate">{fullName}</div>
                <div className="text-muted small text-truncate">
                  {user?.email || t("common.customer")}
                </div>
              </div>
            </div>

            <Nav variant="pills" className="flex-md-column flex-nowrap overflow-auto gap-1 account-nav scroll-x pb-1 pb-md-0">
              <Nav.Link as={NavLink} to="/account" end className="text-nowrap">
                <BsGrid size={16} /> {t("account.overview")}
              </Nav.Link>
              <Nav.Link as={NavLink} to="/account/orders" className="text-nowrap">
                <BsBoxSeam size={16} /> {t("account.orders")}
              </Nav.Link>
              <Nav.Link as={NavLink} to="/account/garage" className="text-nowrap d-flex align-items-center justify-content-between gap-2">
                <span className="d-inline-flex align-items-center gap-2">
                  <BsCarFront size={16} /> {t("nav.garage")}
                </span>
                {activeVehicle && (
                  <span className="badge bg-primary-subtle text-primary text-truncate" style={{ maxWidth: 84, fontSize: "0.66rem" }}>
                    {activeVehicle.make}
                  </span>
                )}
              </Nav.Link>
              <Nav.Link as={NavLink} to="/account/wishlist" className="text-nowrap">
                <BsHeart size={16} /> {t("nav.wishlist")}
              </Nav.Link>
              <Nav.Link as={NavLink} to="/account/addresses" className="text-nowrap">
                <BsGeoAlt size={16} /> {t("account.addresses")}
              </Nav.Link>
              <Nav.Link as={NavLink} to="/account/profile" className="text-nowrap">
                <BsPerson size={16} /> {t("account.profile")}
              </Nav.Link>

              <div className="border-top my-2 d-none d-md-block" />
              <Nav.Link
                as="button"
                type="button"
                onClick={() => {
                  logout();
                  navigate("/login");
                }}
                className="text-danger border-0 bg-transparent text-start text-nowrap"
              >
                <BsBoxArrowRight size={16} /> {t("account.signOut")}
              </Nav.Link>
            </Nav>
          </aside>
        </Col>

        {/* Main Content */}
        <Col xs={12} md={8} lg={9} className="print-full-col">
          <section className="account-content-card animate-fade-up print-clean-card">
            <Outlet />
          </section>
        </Col>
      </Row>
    </Container>
  );
}
