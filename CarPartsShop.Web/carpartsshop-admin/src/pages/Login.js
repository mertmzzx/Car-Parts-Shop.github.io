import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { Form, Alert, Spinner } from "react-bootstrap";
import {
  FiStar,
  FiEye,
  FiEyeOff,
  FiShield,
  FiTrendingUp,
  FiLayers,
  FiArrowRight,
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";

export default function Login() {
  const { login, logout, loading, user } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const from =
    typeof location.state?.from === "string"
      ? location.state.from
      : location.state?.from?.pathname || "/dashboard";
  const justRegistered = Boolean(location.state?.registered);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;
    const roles = Array.isArray(user.roles) ? user.roles : [];
    if (roles.includes("Administrator") || roles.includes("SalesAssistant")) {
      navigate(from, { replace: true });
    }
  }, [user, from, navigate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError(t("auth.missingCredentials"));
      return;
    }

    const res = await login(email.trim(), password);
    if (!res.ok) {
      setError(
        res.status === 401
          ? t("auth.invalidCredentials")
          : res.error || t("auth.loginFailed")
      );
      return;
    }

    const roles = Array.isArray(res.user?.roles) ? res.user.roles : [];
    if (roles.includes("Administrator") || roles.includes("SalesAssistant")) {
      navigate(from === "/login" ? "/dashboard" : from, { replace: true });
    } else {
      logout();
      setError(t("auth.noPermission"));
    }
  };

  return (
    <div className="adm-auth-shell">
      {/* Left Brand Showcase */}
      <aside className="adm-auth-brand">
        <div className="adm-auth-grid-bg" aria-hidden="true" />

        <div className="adm-auth-brand-inner d-flex align-items-center gap-3">
          <div className="adm-brand-mark" aria-hidden="true">
            <FiStar />
          </div>
          <div>
            <div className="fw-bold fs-5" style={{ letterSpacing: "-0.015em" }}>
              {t("brand.name")}
            </div>
            <div
              className="text-uppercase fw-semibold"
              style={{ fontSize: "0.7rem", letterSpacing: "0.12em", color: "#818cf8" }}
            >
              {t("brand.console")}
            </div>
          </div>
        </div>

        <div className="adm-auth-brand-inner my-auto py-5">
          <h1 className="adm-auth-headline">{t("auth.heroTitle")}</h1>
          <p className="adm-auth-copy">{t("auth.heroCopy")}</p>

          <ul className="adm-auth-features">
            <li>
              <span className="adm-auth-feature-icon" aria-hidden="true">
                <FiTrendingUp />
              </span>
              <span>{t("auth.feature1")}</span>
            </li>
            <li>
              <span className="adm-auth-feature-icon" aria-hidden="true">
                <FiLayers />
              </span>
              <span>{t("auth.feature2")}</span>
            </li>
            <li>
              <span className="adm-auth-feature-icon" aria-hidden="true">
                <FiShield />
              </span>
              <span>{t("auth.feature3")}</span>
            </li>
          </ul>
        </div>

        <div className="adm-auth-brand-inner small" style={{ color: "#64748b" }}>
          &copy; {new Date().getFullYear()} {t("brand.name")} · {t("brand.footer")}
        </div>
      </aside>

      {/* Right Sign-In Pane */}
      <main className="adm-auth-form-pane position-relative">
        <div className="adm-auth-lang-corner">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>

        <div className="adm-auth-card">
          <div className="d-flex align-items-center gap-2 mb-4 d-lg-none">
            <div className="adm-brand-mark" style={{ width: 32, height: 32, fontSize: 15 }}>
              <FiStar />
            </div>
            <span className="fw-bold">{t("brand.name")}</span>
          </div>

          <h2 className="fw-bold mb-1" style={{ fontSize: "1.45rem", letterSpacing: "-0.025em" }}>
            {t("auth.welcomeBack")}
          </h2>
          <p className="text-muted small mb-4">{t("auth.signInSubtitle")}</p>

          {justRegistered && !error && (
            <Alert variant="success" className="py-2 small">
              {t("auth.registeredSuccess")}
            </Alert>
          )}

          {error && (
            <Alert variant="danger" className="py-2 small">
              {error}
            </Alert>
          )}

          <Form onSubmit={handleSubmit} noValidate>
            <Form.Group className="mb-3" controlId="login-email">
              <Form.Label className="small fw-semibold">{t("auth.emailLabel")}</Form.Label>
              <Form.Control
                type="email"
                autoComplete="email"
                autoFocus
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("auth.emailPlaceholder")}
                size="lg"
                style={{ fontSize: "0.94rem" }}
                required
              />
            </Form.Group>

            <Form.Group className="mb-4" controlId="login-password">
              <Form.Label className="small fw-semibold">{t("auth.passwordLabel")}</Form.Label>
              <div className="adm-auth-password-wrap">
                <Form.Control
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("auth.passwordPlaceholder")}
                  size="lg"
                  style={{ fontSize: "0.94rem" }}
                  required
                />
                <button
                  type="button"
                  className="adm-auth-eye-btn"
                  onClick={() => setShowPassword((s) => !s)}
                  aria-label={showPassword ? t("auth.hidePassword") : t("auth.showPassword")}
                >
                  {showPassword ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </Form.Group>

            <button
              type="submit"
              className="btn btn-adm-primary w-100 justify-content-center py-2"
              style={{ fontSize: "0.95rem" }}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Spinner size="sm" animation="border" />
                  <span>{t("auth.signingIn")}</span>
                </>
              ) : (
                <>
                  <span>{t("auth.signIn")}</span>
                  <FiArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </Form>
        </div>
      </main>
    </div>
  );
}
