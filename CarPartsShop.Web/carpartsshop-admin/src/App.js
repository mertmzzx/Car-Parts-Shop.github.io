import { Suspense, lazy } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import RequireRole from "./auth/RequireRole";
import AdminLayout from "./layout/AdminLayout";
import Login from "./pages/Login";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Orders = lazy(() => import("./pages/Orders"));
const Products = lazy(() => import("./pages/Products"));
const Users = lazy(() => import("./pages/Users"));
const Reviews = lazy(() => import("./pages/Reviews"));
const Promos = lazy(() => import("./pages/Promos"));
const Bundles = lazy(() => import("./pages/Bundles"));
const Returns = lazy(() => import("./pages/Returns"));
const Inbox = lazy(() => import("./pages/Inbox"));
const Questions = lazy(() => import("./pages/Questions"));
const Logs = lazy(() => import("./pages/Logs"));
const Register = lazy(() => import("./pages/Register"));

function RouteFallback() {
  return (
    <div className="adm-route-fallback" role="status" aria-live="polite">
      <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-3">
        <div>
          <span className="adm-skeleton d-block mb-2" style={{ width: 220, height: 28 }} />
          <span className="adm-skeleton d-block" style={{ width: 320, height: 15 }} />
        </div>
        <span className="adm-skeleton" style={{ width: 104, height: 34, borderRadius: 8 }} />
      </div>
      <div className="row g-3 mb-4">
        {[0, 1, 2, 3].map((idx) => (
          <div className="col-12 col-sm-6 col-xl-3" key={idx}>
            <div className="adm-card p-3">
              <span className="adm-skeleton d-block mb-3" style={{ width: "55%", height: 14 }} />
              <span className="adm-skeleton d-block mb-2" style={{ width: "45%", height: 30 }} />
              <span className="adm-skeleton d-block" style={{ width: "70%", height: 12 }} />
            </div>
          </div>
        ))}
      </div>
      <div className="adm-card p-4">
        <span className="adm-skeleton d-block mb-3" style={{ width: "35%", height: 20 }} />
        <span className="adm-skeleton d-block mb-2" style={{ width: "100%", height: 36 }} />
        <span className="adm-skeleton d-block mb-2" style={{ width: "100%", height: 36 }} />
        <span className="adm-skeleton d-block" style={{ width: "100%", height: 36 }} />
      </div>
    </div>
  );
}

function App() {
  return (
    <Router basename="/Car-Parts-Shop.github.io/admin">
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public: no layout here */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Protected: AdminLayout wraps everything below */}
          <Route
            path="/"
            element={
              <RequireRole allowed={["Administrator", "SalesAssistant"]}>
                <AdminLayout />
              </RequireRole>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="orders" element={<Orders />} />
            <Route path="products" element={<Products />} />
            <Route path="reviews" element={<Reviews />} />
            <Route path="promos" element={<Promos />} />
            <Route path="bundles" element={<Bundles />} />
            <Route path="returns" element={<Returns />} />
            <Route path="inbox" element={<Inbox />} />
            <Route path="questions" element={<Questions />} />
            <Route
              path="logs"
              element={
                <RequireRole allowed={["Administrator"]}>
                  <Logs />
                </RequireRole>
              }
            />
            <Route
              path="users"
              element={
                <RequireRole allowed={["Administrator"]}>
                  <Users />
                </RequireRole>
              }
            />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
