import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { Modal, Button } from "react-bootstrap";
import { FiShieldOff } from "react-icons/fi";
import { useAuth } from "./AuthContext";

export default function RequireRole({ allowed, children }) {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [showDenied, setShowDenied] = useState(false);

  const isLoggedIn = !!user;
  const hasRole = !!user?.roles?.some((r) => allowed.includes(r));

  useEffect(() => {
    if (isLoggedIn && !hasRole) {
      setShowDenied(true);

      const timer = setTimeout(() => {
        logout();
        navigate("/login", {
          replace: true,
          state: { from: location.pathname },
        });
      }, 2600);

      return () => clearTimeout(timer);
    }
  }, [isLoggedIn, hasRole, logout, navigate, location.pathname]);

  if (!isLoggedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!hasRole) {
    return (
      <div
        className="d-flex align-items-center justify-content-center"
        style={{ minHeight: "100vh", background: "var(--adm-bg)" }}
      >
        <Modal show={showDenied} backdrop="static" centered>
          <Modal.Header>
            <Modal.Title className="d-flex align-items-center gap-2 text-danger">
              <span
                className="d-inline-grid"
                style={{
                  placeItems: "center",
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  background: "var(--adm-rose-soft)",
                  color: "var(--adm-rose)",
                }}
              >
                <FiShieldOff size={18} aria-hidden="true" />
              </span>
              <span>Access Denied</span>
            </Modal.Title>
          </Modal.Header>
          <Modal.Body className="text-secondary" style={{ lineHeight: 1.55 }}>
            Your account does not have permission to access this area. You will be signed out and
            redirected to the login screen shortly.
          </Modal.Body>
          <Modal.Footer>
            <Button
              variant="danger"
              onClick={() => {
                setShowDenied(false);
                logout();
                navigate("/login", { replace: true });
              }}
            >
              Back to Login
            </Button>
          </Modal.Footer>
        </Modal>
      </div>
    );
  }

  return children;
}
