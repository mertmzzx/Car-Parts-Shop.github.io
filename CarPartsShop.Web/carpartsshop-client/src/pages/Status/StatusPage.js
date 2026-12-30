import { Link } from "react-router-dom";
import { Container, Button } from "react-bootstrap";
import { BsCompass, BsShieldLock, BsArrowLeft } from "react-icons/bs";
import { useI18n } from "../../context/I18nContext";

export default function StatusPage({ code = "404", title, description, variant = "not-found" }) {
  const { t } = useI18n();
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
          {title || (isForbidden ? t("status.forbiddenTitle") : t("status.notFoundTitle"))}
        </h1>
        <p className="text-muted mb-4 mx-auto" style={{ maxWidth: 420 }}>
          {description || (isForbidden ? t("status.forbiddenDesc") : t("status.notFoundDesc"))}
        </p>
        <div className="d-flex flex-wrap justify-content-center gap-2">
          <Button as={Link} to="/" variant="primary" className="btn-brand">
            <BsArrowLeft className="me-2" />
            {t("status.backHome")}
          </Button>
          <Button as={Link} to="/products" variant="outline-secondary">
            {t("status.browseCatalog")}
          </Button>
        </div>
      </div>
    </Container>
  );
}
