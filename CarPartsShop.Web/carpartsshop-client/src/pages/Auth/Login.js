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

export default function Login() {
  const { login, isAuthenticated } = useAuth();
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
      setError("Please enter both your email and password.");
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
        "Login failed. Please check your credentials.";
      setError(typeof msg === "string" ? msg : "Login failed.");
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
                {/* Brand panel (desktop) */}
                <Col lg={5} className="d-none d-lg-block">
                  <div className="auth-side-panel">
                    <div>
                      <div className="d-inline-flex align-items-center gap-2 mb-4">
                        <span className="brand-mark" aria-hidden="true">
                          <BsStarFill size={16} className="brand-mark-star" />
                        </span>
                        <span className="font-display fw-bold fs-5">Silver Star Parts</span>
                      </div>
                      <h2 className="h3 fw-bold text-white mb-2">
                        Welcome back to your garage.
                      </h2>
                      <p className="small mb-0" style={{ color: "rgba(226,232,240,0.78)" }}>
                        Track shipments, reorder maintenance parts, and check out faster with your
                        saved delivery address.
                      </p>
                    </div>

                    <div className="vstack gap-2 small mt-4" style={{ color: "rgba(226,232,240,0.85)" }}>
                      <div className="d-flex align-items-center gap-2">
                        <BsBoxSeam className="text-warning" /> Live order status timeline
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsTruck className="text-info" /> Express & Standard shipping
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsShieldCheck className="text-success" /> Secure account protection
                      </div>
                    </div>
                  </div>
                </Col>

                {/* Form panel */}
                <Col lg={7}>
                  <Card.Body className="p-4 p-md-5">
                    <div className="mb-4">
                      <div className="section-eyebrow">Customer access</div>
                      <h1 className="h3 fw-bold mb-1">Sign in</h1>
                      <div className="text-muted small">
                        Enter your account details to continue
                      </div>
                    </div>

                    {reason === "expired" && (
                      <Alert variant="warning" className="py-2 small">
                        Your session expired. Please sign in again.
                      </Alert>
                    )}

                    {error && (
                      <Alert variant="danger" className="py-2 small">
                        {error}
                      </Alert>
                    )}

                    <Form onSubmit={handleSubmit} noValidate>
                      <Form.Group className="mb-3" controlId="loginEmail">
                        <Form.Label>Email address</Form.Label>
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
                          <Form.Label className="mb-1">Password</Form.Label>
                          <Link to="/forgot-password" className="small fw-medium mb-1">
                            Forgot password?
                          </Link>
                        </div>
                        <InputGroup>
                          <Form.Control
                            type={showPwd ? "text" : "password"}
                            autoComplete="current-password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                          />
                          <Button
                            variant="outline-secondary"
                            onClick={() => setShowPwd((s) => !s)}
                            aria-label={showPwd ? "Hide password" : "Show password"}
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
                              Signing in…
                            </>
                          ) : (
                            "Sign in"
                          )}
                        </Button>
                      </div>
                    </Form>

                    <div className="mt-4 text-center text-muted small">
                      Don’t have an account?{" "}
                      <Link to="/register" className="fw-semibold">
                        Create one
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
