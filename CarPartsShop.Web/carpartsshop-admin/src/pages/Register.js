import { useMemo, useState } from "react";
import { Form, Alert, Spinner, Row, Col } from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import { FiStar, FiEye, FiEyeOff, FiArrowRight, FiShield } from "react-icons/fi";
import http from "../api/http";
import { useI18n } from "../i18n/I18nContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";

function getPasswordStrength(pw = "", t) {
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score += 1;
  const colors = ["#e2e8f0", "#e11d48", "#d97706", "#0284c7", "#059669"];
  return { score, label: score ? t(`auth.strength.${score}`) : "", color: colors[score] };
}

export default function Register() {
  const navigate = useNavigate();
  const { t } = useI18n();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const strength = useMemo(() => getPasswordStrength(form.password, t), [form.password, t]);

  const onChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  };

  const normalizeError = (err) => {
    const r = err?.response;
    if (!r) return err?.message || t("auth.networkError");
    if (typeof r.data === "string") return r.data;
    if (r.data?.errors) {
      const firstKey = Object.keys(r.data.errors)[0];
      const firstMsg = r.data.errors[firstKey]?.[0];
      if (firstMsg) return firstMsg;
    }
    if (r.data?.title) return r.data.title;
    if (r.data?.detail) return r.data.detail;
    try {
      return JSON.stringify(r.data);
    } catch {
      return `HTTP ${r.status}`;
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      setError(t("auth.fillRequired"));
      return;
    }
    if (form.password.length < 6) {
      setError(t("auth.passwordTooShort"));
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError(t("auth.passwordMismatch"));
      return;
    }

    setSubmitting(true);
    try {
      await http.post("/api/auth/register", {
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });

      navigate("/login", { replace: true, state: { registered: true } });
    } catch (err) {
      setError(normalizeError(err) || t("auth.registerFailed"));
    } finally {
      setSubmitting(false);
    }
  };

  const mismatch = Boolean(form.confirmPassword) && form.password !== form.confirmPassword;

  return (
    <div className="adm-auth-shell">
      <aside className="adm-auth-brand">
        <div className="adm-auth-grid-bg" aria-hidden="true" />
        <div className="adm-auth-brand-inner d-flex align-items-center gap-3">
          <div className="adm-brand-mark" aria-hidden="true">
            <FiStar />
          </div>
          <div>
            <div className="fw-bold fs-5">{t("brand.name")}</div>
            <div
              className="text-uppercase fw-semibold"
              style={{ fontSize: "0.7rem", letterSpacing: "0.12em", color: "#818cf8" }}
            >
              {t("brand.console")}
            </div>
          </div>
        </div>

        <div className="adm-auth-brand-inner my-auto py-5">
          <h1 className="adm-auth-headline">{t("auth.registerHeroTitle")}</h1>
          <p className="adm-auth-copy">{t("auth.registerHeroCopy")}</p>
          <ul className="adm-auth-features">
            <li>
              <span className="adm-auth-feature-icon" aria-hidden="true">
                <FiShield />
              </span>
              <span>{t("auth.registerFeature")}</span>
            </li>
          </ul>
        </div>

        <div className="adm-auth-brand-inner small" style={{ color: "#64748b" }}>
          &copy; {new Date().getFullYear()} {t("brand.name")}
        </div>
      </aside>

      <main className="adm-auth-form-pane position-relative">
        <div className="adm-auth-lang-corner">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>

        <div className="adm-auth-card" style={{ maxWidth: 460 }}>
          <h2 className="fw-bold mb-1" style={{ fontSize: "1.45rem", letterSpacing: "-0.025em" }}>
            {t("auth.createAccountTitle")}
          </h2>
          <p className="text-muted small mb-4">{t("auth.createAccountSubtitle")}</p>

          {error && (
            <Alert variant="danger" className="py-2 small">
              {error}
            </Alert>
          )}

          <Form onSubmit={onSubmit} noValidate>
            <Row className="g-3 mb-3">
              <Col sm={6}>
                <Form.Group controlId="reg-firstName">
                  <Form.Label className="small fw-semibold">{t("auth.firstName")}</Form.Label>
                  <Form.Control
                    name="firstName"
                    value={form.firstName}
                    onChange={onChange}
                    autoFocus
                    required
                  />
                </Form.Group>
              </Col>
              <Col sm={6}>
                <Form.Group controlId="reg-lastName">
                  <Form.Label className="small fw-semibold">{t("auth.lastName")}</Form.Label>
                  <Form.Control
                    name="lastName"
                    value={form.lastName}
                    onChange={onChange}
                    required
                  />
                </Form.Group>
              </Col>
            </Row>

            <Form.Group className="mb-3" controlId="reg-email">
              <Form.Label className="small fw-semibold">{t("auth.emailLabel")}</Form.Label>
              <Form.Control
                type="email"
                name="email"
                value={form.email}
                onChange={onChange}
                autoComplete="email"
                required
              />
            </Form.Group>

            <Form.Group className="mb-3" controlId="reg-password">
              <Form.Label className="small fw-semibold">{t("auth.passwordLabel")}</Form.Label>
              <div className="adm-auth-password-wrap">
                <Form.Control
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={form.password}
                  onChange={onChange}
                  autoComplete="new-password"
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
              {form.password && (
                <div className="mt-2">
                  <div className="adm-progress-track">
                    <div
                      className="adm-progress-fill"
                      style={{
                        width: `${(strength.score / 4) * 100}%`,
                        background: strength.color,
                      }}
                    />
                  </div>
                  <div className="small mt-1" style={{ color: strength.color, fontWeight: 600 }}>
                    {strength.label}
                  </div>
                </div>
              )}
            </Form.Group>

            <Form.Group className="mb-4" controlId="reg-confirmPassword">
              <Form.Label className="small fw-semibold">{t("auth.confirmPassword")}</Form.Label>
              <Form.Control
                type={showPassword ? "text" : "password"}
                name="confirmPassword"
                value={form.confirmPassword}
                onChange={onChange}
                autoComplete="new-password"
                required
                isInvalid={mismatch}
              />
              <Form.Control.Feedback type="invalid">
                {t("auth.passwordMismatch")}
              </Form.Control.Feedback>
            </Form.Group>

            <button
              type="submit"
              className="btn btn-adm-primary w-100 justify-content-center py-2"
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <Spinner size="sm" animation="border" />
                  <span>{t("auth.creatingAccount")}</span>
                </>
              ) : (
                <>
                  <span>{t("auth.createAccountTitle")}</span>
                  <FiArrowRight size={16} aria-hidden="true" />
                </>
              )}
            </button>
          </Form>

          <div className="text-center small text-muted mt-4">
            {t("auth.alreadyHaveAccount")}{" "}
            <Link to="/login" className="fw-semibold text-decoration-none" style={{ color: "var(--adm-primary)" }}>
              {t("auth.signIn")}
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
