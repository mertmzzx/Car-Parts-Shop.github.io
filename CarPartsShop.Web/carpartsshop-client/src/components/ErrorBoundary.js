import React from "react";
import { Container, Button } from "react-bootstrap";
import { BsExclamationTriangle, BsArrowClockwise, BsHouseDoor } from "react-icons/bs";
import { useI18n } from "../context/I18nContext";

class ErrorBoundaryInner extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("Unhandled UI error:", error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  handleGoHome = () => {
    this.setState({ hasError: false, error: null });
    const base = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
    window.location.assign(`${base}/`);
  };

  render() {
    const { hasError } = this.state;
    const { t, children } = this.props;

    if (!hasError) return children;

    return (
      <div className="min-vh-100 d-flex align-items-center justify-content-center py-5" style={{ background: "var(--ssp-bg)" }}>
        <Container>
          <div className="status-card mx-auto text-center animate-fade-up">
            <div className="status-icon is-danger">
              <BsExclamationTriangle size={32} />
            </div>
            <div className="section-eyebrow mb-2">{t("errorBoundary.eyebrow")}</div>
            <h1 className="h3 fw-bold mb-2">{t("errorBoundary.title")}</h1>
            <p className="text-muted mb-4 mx-auto" style={{ maxWidth: 420 }}>
              {t("errorBoundary.description")}
            </p>
            <div className="d-flex flex-wrap justify-content-center gap-2">
              <Button className="btn-brand d-inline-flex align-items-center gap-2" onClick={this.handleRetry}>
                <BsArrowClockwise size={16} />
                {t("errorBoundary.retry")}
              </Button>
              <Button variant="outline-secondary" className="d-inline-flex align-items-center gap-2" onClick={this.handleGoHome}>
                <BsHouseDoor size={16} />
                {t("errorBoundary.home")}
              </Button>
            </div>
          </div>
        </Container>
      </div>
    );
  }
}

export default function ErrorBoundary({ children }) {
  const { t } = useI18n();
  return <ErrorBoundaryInner t={t}>{children}</ErrorBoundaryInner>;
}
