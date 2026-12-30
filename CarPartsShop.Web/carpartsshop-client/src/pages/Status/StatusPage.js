import { Link } from "react-router-dom";
import { Container, Button } from "react-bootstrap";
import { BsCompass, BsShieldLock, BsArrowLeft } from "react-icons/bs";

export default function StatusPage({ code = "404", title, description, variant = "not-found" }) {
  const isForbidden = variant === "forbidden";
  const Icon = isForbidden ? BsShieldLock : BsCompass;

  return (
    <Container className="py-5">
      <div className="status-card mx-auto text-center animate-fade-up">
        <div className={`status-icon ${isForbidden ? "is-danger" : "is-primary"}`}>
          <Icon size={32} />
        </div>
        <div className="status-code">{code}</div>
        <h1 className="h3 fw-bold mb-2">
          {title || (isForbidden ? "Access restricted" : "Page not found")}
        </h1>
        <p className="text-muted mb-4 mx-auto" style={{ maxWidth: 420 }}>
          {description ||
            (isForbidden
              ? "You don’t have permission to view this page. Sign in with an authorized account or head back to the store."
              : "The page you’re looking for may have moved or no longer exists. Let’s get you back on track.")}
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Button as={Link} to="/" variant="primary" className="btn-brand">
            <BsArrowLeft className="me-2" />
            Back to Home
          </Button>
          <Button as={Link} to="/products" variant="outline-secondary">
            Browse Catalog
          </Button>
        </div>
      </div>
    </Container>
  );
}
