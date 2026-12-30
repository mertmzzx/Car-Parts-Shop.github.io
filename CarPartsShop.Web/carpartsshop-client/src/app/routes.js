import { Suspense, lazy, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { Container, Spinner } from "react-bootstrap";
import ProtectedRoute from "../components/ProtectedRoute";
import Home from "../pages/Home/Home";

// Lazy-loaded route chunks for lean initial bundle
const About = lazy(() => import("../pages/Home/About"));
const Contact = lazy(() => import("../pages/Home/Contact"));
const Products = lazy(() => import("../pages/Products/Products"));
const ProductDetail = lazy(() => import("../pages/ProductDetail/ProductDetail"));
const Bundles = lazy(() => import("../pages/Bundles/Bundles"));
const Maintenance = lazy(() => import("../pages/Maintenance/Maintenance"));
const TrackOrder = lazy(() => import("../pages/Track/TrackOrder"));
const Faq = lazy(() => import("../pages/Faq/Faq"));
const Wishlist = lazy(() => import("../pages/Wishlist/Wishlist"));
const Cart = lazy(() => import("../pages/Cart/Cart"));
const Checkout = lazy(() => import("../pages/Checkout/Checkout"));
const Login = lazy(() => import("../pages/Auth/Login"));
const Register = lazy(() => import("../pages/Auth/Register"));
const ForgotPassword = lazy(() => import("../pages/Auth/ForgotPassword"));
const ResetPassword = lazy(() => import("../pages/Auth/ResetPassword"));
const StatusPage = lazy(() => import("../pages/Status/StatusPage"));

const AccountLayout = lazy(() => import("../pages/Account/AccountLayout"));
const AccountOverview = lazy(() => import("../pages/Account/AccountOverview"));
const Profile = lazy(() => import("../pages/Account/Profile"));
const Orders = lazy(() => import("../pages/Account/Orders"));
const OrderDetail = lazy(() => import("../pages/Account/OrderDetail"));
const Addresses = lazy(() => import("../pages/Account/Addresses"));
const Garage = lazy(() => import("../pages/Account/Garage"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "auto" });
  }, [pathname]);
  return null;
}

function RouteFallback() {
  return (
    <Container fluid="xl" className="px-3 px-md-4 py-5">
      <div className="d-flex flex-column align-items-center justify-content-center py-5 gap-3">
        <Spinner animation="border" variant="primary" style={{ width: 32, height: 32 }} />
        <div className="d-flex flex-column gap-2 w-100" style={{ maxWidth: 520 }}>
          <div className="skeleton skeleton-text lg mx-auto" style={{ width: "45%" }} />
          <div className="skeleton skeleton-text mx-auto" style={{ width: "75%" }} />
        </div>
      </div>
    </Container>
  );
}

export default function RoutesConfig() {
  return (
    <>
      <ScrollToTop />
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public pages */}
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/products/:id" element={<ProductDetail />} />
          <Route path="/bundles" element={<Bundles />} />
          <Route path="/maintenance" element={<Maintenance />} />
          <Route path="/track" element={<TrackOrder />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/garage" element={<Container fluid="xl" className="px-3 px-md-4 py-4"><div className="account-content-card"><Garage /></div></Container>} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/cart" element={<Cart />} />

          <Route
            path="/checkout"
            element={
              <ProtectedRoute roles={["Customer"]}>
                <Checkout />
              </ProtectedRoute>
            }
          />

          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/forbidden" element={<StatusPage code="403" variant="forbidden" />} />

          {/* Account pages (protected) */}
          <Route
            path="/account"
            element={
              <ProtectedRoute>
                <AccountLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AccountOverview />} />
            <Route path="profile" element={<Profile />} />
            <Route path="orders" element={<Orders />} />
            <Route path="orders/:id" element={<OrderDetail />} />
            <Route path="addresses" element={<Addresses />} />
            <Route path="wishlist" element={<Wishlist />} />
            <Route path="garage" element={<Garage />} />
          </Route>

          {/* Fallback route */}
          <Route path="*" element={<StatusPage code="404" />} />
        </Routes>
      </Suspense>
    </>
  );
}
