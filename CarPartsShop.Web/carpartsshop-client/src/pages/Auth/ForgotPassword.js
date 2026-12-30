import { useState } from "react";
import { Container, Row, Col, Card, Button, Form, Alert, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import { BsKey, BsArrowLeft, BsCheckCircleFill, BsArrowRight } from "react-icons/bs";
import { forgotPassword } from "../../services/authService";
import { useI18n } from "../../context/I18nContext";

export default function ForgotPassword() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState("");
  const [devResetToken, setDevResetToken] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setDoneMessage("");
    setDevResetToken("");

    const trimmed = email.trim();
    if (!trimmed) {
      setError(t("auth.registerEmailRequired"));
      return;
    }

    setSubmitting(true);
    try {
      const res = await forgotPassword(trimmed);
      setDoneMessage(res?.message || t("auth.forgotSuccess"));
      if (res?.devResetToken) {
        setDevResetToken(res.devResetToken);
      }
    } catch (err) {
      const msg =
        err?.response?.data?.message ||
        err?.response?.data?.title ||
        err?.response?.data ||
        t("auth.forgotError");
      setError(typeof msg === "string" ? msg : t("auth.forgotError"));
    } finally {
      setSubmitting(false);
    }
  }

  const resetUrl = devResetToken
    ? `/reset-password?email=${encodeURIComponent(email.trim())}&token=${encodeURIComponent(devResetToken)}`
    : `/reset-password?email=${encodeURIComponent(email.trim())}`;

  return (
    <section className="auth-stage">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={8} lg={5}>
            <Card className="auth-card border-0 animate-fade-up">
              <Card.Body className="p-4 p-md-5">
                <div className="text-center mb-4">
                  <div className="auth-icon-badge mx-auto mb-3">
                    <BsKey size={24} />
                  </div>
                  <h1 className="h4 fw-bold mb-2">{t("auth.forgotTitle")}</h1>
                  <p className="text-muted small mb-0">{t("auth.forgotSubtitle")}</p>
                </div>

                {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

                {doneMessage && (
                  <Alert variant="success" className="small">
                    <div className="d-flex align-items-start gap-2">
                      <BsCheckCircleFill className="mt-1 flex-shrink-0" />
                      <div>{doneMessage}</div>
                    </div>
                  </Alert>
                )}

                {devResetToken && (
                  <Alert variant="info" className="small">
                    <div className="fw-semibold mb-1">{t("auth.forgotDevNote")}</div>
                    <code className="d-block p-2 bg-white rounded border text-break">
                      {devResetToken}
                    </code>
                    <Button
                      as={Link}
                      to={resetUrl}
                      size="sm"
                      className="btn-brand mt-3 w-100 d-inline-flex align-items-center justify-content-center gap-2"
                    >
                      {t("auth.forgotProceed")} <BsArrowRight />
                    </Button>
                  </Alert>
                )}

                <Form onSubmit={handleSubmit} noValidate>
                  <Form.Group className="mb-3" controlId="forgotEmail">
                    <Form.Label>{t("auth.emailLabel")}</Form.Label>
                    <Form.Control
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </Form.Group>

                  <div className="d-grid gap-2">
                    <Button type="submit" className="btn-brand" disabled={submitting}>
                      {submitting ? (
                        <>
                          <Spinner as="span" animation="border" size="sm" className="me-2" />
                          {t("auth.forgotSending")}
                        </>
                      ) : (
                        t("auth.forgotSend")
                      )}
                    </Button>
                    {doneMessage && !devResetToken && (
                      <Button as={Link} to={resetUrl} variant="outline-primary">
                        {t("auth.forgotProceed")} <BsArrowRight className="ms-1" />
                      </Button>
                    )}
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
