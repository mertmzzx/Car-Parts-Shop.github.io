import { useState } from "react";
import { Container, Row, Col, Card, Button, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import { Link, useSearchParams } from "react-router-dom";
import { BsShieldLock, BsArrowLeft, BsEye, BsEyeSlash, BsCheckCircleFill } from "react-icons/bs";
import { resetPassword } from "../../services/authService";
import { useI18n } from "../../context/I18nContext";

export default function ResetPassword() {
  const { t } = useI18n();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [token, setToken] = useState(searchParams.get("token") || "");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPwd, setShowPwd] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!email.trim() || !token.trim() || !newPassword) {
      setError(t("auth.resetMissing"));
      return;
    }
    if (newPassword.length < 8) {
      setError(t("auth.registerPwdLength"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("auth.registerPwdMatch"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await resetPassword({
        email: email.trim(),
        token: token.trim(),
        newPassword,
      });
      setSuccess(res?.message || t("auth.resetSuccess"));
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.response?.data ||
        t("auth.resetError");
      setError(typeof msg === "string" ? msg : t("auth.resetError"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-stage">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={8} lg={5}>
            <Card className="auth-card border-0 animate-fade-up">
              <Card.Body className="p-4 p-md-5">
                <div className="text-center mb-4">
                  <div className="auth-icon-badge mx-auto mb-3">
                    <BsShieldLock size={24} />
                  </div>
                  <h1 className="h4 fw-bold mb-2">{t("auth.resetTitle")}</h1>
                  <p className="text-muted small mb-0">{t("auth.resetSubtitle")}</p>
                </div>

                {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

                {success && (
                  <Alert variant="success" className="small">
                    <div className="d-flex align-items-start gap-2">
                      <BsCheckCircleFill className="mt-1 flex-shrink-0" />
                      <div>{success}</div>
                    </div>
                  </Alert>
                )}

                <Form onSubmit={handleSubmit} noValidate>
                  <Form.Group className="mb-3" controlId="resetEmail">
                    <Form.Label>{t("auth.emailLabel")}</Form.Label>
                    <Form.Control
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                    />
                  </Form.Group>

                  <Form.Group className="mb-3" controlId="resetToken">
                    <Form.Label>{t("auth.resetTokenLabel")}</Form.Label>
                    <Form.Control
                      type="text"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      placeholder={t("auth.resetTokenPlaceholder")}
                      required
                    />
                  </Form.Group>

                  <Form.Group className="mb-3" controlId="resetNewPassword">
                    <Form.Label>{t("auth.resetNewPwd")}</Form.Label>
                    <InputGroup>
                      <Form.Control
                        type={showPwd ? "text" : "password"}
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder={t("auth.newPasswordPlaceholder")}
                        required
                      />
                      <Button
                        variant="outline-secondary"
                        type="button"
                        onClick={() => setShowPwd((s) => !s)}
                        aria-label={showPwd ? t("account.hide") : t("account.show")}
                      >
                        {showPwd ? <BsEyeSlash /> : <BsEye />}
                      </Button>
                    </InputGroup>
                  </Form.Group>

                  <Form.Group className="mb-4" controlId="resetConfirmPassword">
                    <Form.Label>{t("auth.resetConfirmPwd")}</Form.Label>
                    <Form.Control
                      type={showPwd ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t("auth.repeatPassword")}
                      required
                    />
                  </Form.Group>

                  <div className="d-grid gap-2">
                    <Button type="submit" className="btn-brand" disabled={submitting}>
                      {submitting ? (
                        <>
                          <Spinner as="span" animation="border" size="sm" className="me-2" />
                          {t("auth.resetSubmitting")}
                        </>
                      ) : (
                        t("auth.resetSubmit")
                      )}
                    </Button>
                    <Button as={Link} to="/login" variant="outline-secondary">
                      <BsArrowLeft className="me-2" />
                      {t("auth.forgotBack")}
                    </Button>
                  </div>
                </Form>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </section>
  );
}
