import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import RequireRole from "./auth/RequireRole";
import AdminLayout from "./layout/AdminLayout";
import Dashboard from "./pages/Dashboard";
import Orders from "./pages/Orders";
import Products from "./pages/Products";
import Users from "./pages/Users";
import Login from "./pages/Login";

function App() {
  return (
    <Router basename="/Car-Parts-Shop.github.io/admin">
      <Routes>
        {/* Public: no layout here */}
        <Route path="/login" element={<Login />} />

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
    </Router>
  );
}

export default App;
