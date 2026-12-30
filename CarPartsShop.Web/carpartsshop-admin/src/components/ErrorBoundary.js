import React from "react";
import { FiAlertTriangle, FiRefreshCw, FiHome } from "react-icons/fi";
import { useI18n } from "../i18n/I18nContext";

const ADMIN_BASE = (import.meta.env.BASE_URL || "/Car-Parts-Shop.github.io/admin/").replace(/\/$/, "");
const CHUNK_RELOAD_KEY = "adm_chunk_reload_once";

function isChunkLoadError(error) {
  if (!error) return false;
  const msg = String(error.message || error || "");
  return (
    error.name === "ChunkLoadError" ||
    /Failed to fetch dynamically imported module/i.test(msg) ||
    /Loading chunk [\d]+ failed/i.test(msg) ||
    /Importing a module script failed/i.test(msg)
  );
}

function ErrorFallback({ error, onRetry, onGoDashboard }) {
  const { t } = useI18n();
  const isChunkErr = isChunkLoadError(error);

  return (
    <div className="adm-error-boundary">
      <div className="adm-error-card">
        <div className="adm-error-icon" aria-hidden="true">
          <FiAlertTriangle size={28} />
        </div>
        <h1 className="adm-error-title">{t("errorBoundary.title")}</h1>
        <p className="adm-error-desc">
          {isChunkErr ? t("errorBoundary.chunkErrorDesc") : t("errorBoundary.description")}
        </p>

        {error?.message && (
          <details className="adm-error-details">
            <summary>{t("errorBoundary.details")}</summary>
            <pre>{String(error.message)}</pre>
          </details>
        )}

        <div className="d-flex justify-content-center gap-2 flex-wrap mt-4">
          <button
            type="button"
            className="btn btn-adm-primary"
            onClick={() => (isChunkErr ? window.location.reload() : onRetry())}
          >
            <FiRefreshCw size={15} aria-hidden="true" />
            <span>{t("common.retry")}</span>
          </button>
          <button type="button" className="btn btn-outline-secondary" onClick={onGoDashboard}>
            <FiHome size={15} aria-hidden="true" />
            <span>{t("common.backToDashboard")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    if (isChunkLoadError(error)) {
      try {
        if (!sessionStorage.getItem(CHUNK_RELOAD_KEY)) {
          sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
          window.location.reload();
          return;
        }
      } catch {
        // ignore storage errors
      }
    }
    // eslint-disable-next-line no-console
    console.error("Admin UI error boundary caught:", error, info);
  }

  handleRetry = () => {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      // ignore storage errors
    }
    this.setState({ hasError: false, error: null });
  };

  handleGoDashboard = () => {
    try {
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
    } catch {
      // ignore storage errors
    }
    this.setState({ hasError: false, error: null });
    window.location.href = `${ADMIN_BASE}/dashboard`;
  };

  render() {
    if (this.state.hasError) {
      return (
        <ErrorFallback
          error={this.state.error}
          onRetry={this.handleRetry}
          onGoDashboard={this.handleGoDashboard}
        />
      );
    }
    return this.props.children;
  }
}
