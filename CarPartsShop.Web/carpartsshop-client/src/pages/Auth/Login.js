import { useEffect, useState } from "react";
import { Button, Card, Col, Container, Form, InputGroup, Row, Spinner, Alert } from "react-bootstrap";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BsEye,
  BsEyeSlash,
  BsStarFill,
  BsShieldCheck,
  BsTruck,
  BsBoxSeam,
} from "react-icons/bs";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";

export default function Login() {
  const { login, isAuthenticated } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const params = new URLSearchParams(location.search);
  const reason = params.get("reason");
  const returnUrl = params.get("returnUrl");
  const redirectTo = returnUrl || location.state?.from?.pathname || "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated) navigate(redirectTo, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !password) {
      setError(t("auth.loginRequired"));
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const msg =
        err?.response?.data?.title ||
        err?.response?.data ||
        err?.message ||
        t("auth.loginFailed");
      setError(typeof msg === "string" ? msg : t("auth.loginFailed"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-stage">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} md={10} lg={9} xl={8}>
            <Card className="auth-card animate-fade-up">
              <Row className="g-0">
                <Col lg={5} className="d-none d-lg-block">
                  <div className="auth-side-panel">
                    <div>
                      <div className="d-inline-flex align-items-center gap-2 mb-4">
                        <span className="brand-mark" aria-hidden="true">
                          <BsStarFill size={16} className="brand-mark-star" />
                        </span>
                        <span className="font-display fw-bold fs-5">Silver Star Parts</span>
                      </div>
                      <h2 className="h3 fw-bold text-white mb-2">{t("auth.loginSideTitle")}</h2>
                      <p className="small mb-0" style={{ color: "rgba(226,232,240,0.78)" }}>
                        {t("auth.loginSideText")}
                      </p>
                    </div>

                    <div className="vstack gap-2 small mt-4" style={{ color: "rgba(226,232,240,0.85)" }}>
                      <div className="d-flex align-items-center gap-2">
                        <BsBoxSeam className="text-warning" /> {t("auth.loginPerk1")}
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsTruck className="text-info" /> {t("auth.loginPerk2")}
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsShieldCheck className="text-success" /> {t("auth.loginPerk3")}
                      </div>
                    </div>
                  </div>
                </Col>

                <Col lg={7}>
                  <Card.Body className="p-4 p-md-5">
                    <div className="mb-4">
                      <div className="section-eyebrow">{t("auth.loginEyebrow")}</div>
                      <h1 className="h3 fw-bold mb-1">{t("auth.loginTitle")}</h1>
                      <div className="text-muted small">{t("auth.loginSubtitle")}</div>
                    </div>

                    {reason === "expired" && (
                      <Alert variant="warning" className="py-2 small">
                        {t("auth.sessionExpired")}
                      </Alert>
                    )}

                    {error && (
                      <Alert variant="danger" className="py-2 small">
                        {error}
                      </Alert>
                    )}

                    <Form onSubmit={handleSubmit} noValidate>
                      <Form.Group className="mb-3" controlId="loginEmail">
                        <Form.Label>{t("auth.emailLabel")}</Form.Label>
                        <Form.Control
                          type="email"
                          autoComplete="email"
                          placeholder="you@example.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          autoFocus
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3" controlId="loginPassword">
                        <div className="d-flex justify-content-between align-items-center">
                          <Form.Label className="mb-1">{t("auth.passwordLabel")}</Form.Label>
                          <Link to="/forgot-password" className="small fw-medium mb-1">
                            {t("auth.forgotLink")}
                          </Link>
                        </div>
                        <InputGroup>
                          <Form.Control
                            type={showPwd ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder={t("auth.passwordPlaceholder")}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                          />
                          <Button
                            variant="outline-secondary"
                            onClick={() => setShowPwd((s) => !s)}
                            aria-label={showPwd ? t("account.hide") : t("account.show")}
                            type="button"
                          >
                            {showPwd ? <BsEyeSlash /> : <BsEye />}
                          </Button>
                        </InputGroup>
                      </Form.Group>

                      <div className="d-grid mt-4">
                        <Button type="submit" size="lg" className="btn-brand" disabled={submitting}>
                          {submitting ? (
                            <>
                              <Spinner as="span" animation="border" size="sm" className="me-2" />
                              {t("auth.signingIn")}
                            </>
                          ) : (
                            t("nav.signIn")
                          )}
                        </Button>
                      </div>
                    </Form>

                    <div className="mt-4 text-center text-muted small">
                      {t("auth.noAccount")}{" "}
                      <Link to="/register" className="fw-semibold">
                        {t("auth.createOne")}
                      </Link>
                    </div>
                  </Card.Body>
                </Col>
              </Row>
            </Card>
          </Col>
        </Row>
      </Container>
    </section>
  );
}
