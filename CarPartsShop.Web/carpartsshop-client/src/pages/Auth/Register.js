import { useState } from "react";
import {
  Button,
  Card,
  Col,
  Container,
  Form,
  InputGroup,
  Row,
  Spinner,
  Alert,
} from "react-bootstrap";
import { Link, useNavigate } from "react-router-dom";
import {
  BsEye,
  BsEyeSlash,
  BsStarFill,
  BsCheckCircle,
} from "react-icons/bs";
import { useAuth } from "../../context/AuthContext";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });

  const [showPwd, setShowPwd] = useState(false);
  const [showPwd2, setShowPwd2] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function onChange(e) {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!form.firstName.trim() || !form.lastName.trim()) {
      setError("Please enter your first and last name.");
      return;
    }
    if (!form.email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        password: form.password,
        confirmPassword: form.confirmPassword,
      });
      navigate("/account", { replace: true });
    } catch (err) {
      const msg =
        err?.response?.data?.title ||
        err?.response?.data ||
        err?.message ||
        "Registration failed.";
      setError(typeof msg === "string" ? msg : "Registration failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-stage">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} md={10} lg={10} xl={9}>
            <Card className="auth-card animate-fade-up">
              <Row className="g-0">
                {/* Brand side panel */}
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
                        Create your free account.
                      </h2>
                      <p className="small mb-0" style={{ color: "rgba(226,232,240,0.78)" }}>
                        Save shipping addresses, review past orders, and check out in seconds.
                      </p>
                    </div>

                    <div className="vstack gap-2 small mt-4" style={{ color: "rgba(226,232,240,0.85)" }}>
                      <div className="d-flex align-items-center gap-2">
                        <BsCheckCircle className="text-warning" /> One-click saved delivery address
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsCheckCircle className="text-warning" /> Complete order history & invoices
                      </div>
                      <div className="d-flex align-items-center gap-2">
                        <BsCheckCircle className="text-warning" /> Priority fitment assistance
                      </div>
                    </div>
                  </div>
                </Col>

                {/* Form panel */}
                <Col lg={7}>
                  <Card.Body className="p-4 p-md-5">
                    <div className="mb-4">
                      <div className="section-eyebrow">Join Silver Star</div>
                      <h1 className="h3 fw-bold mb-1">Create account</h1>
                      <div className="text-muted small">
                        Sign up to shop and track your orders
                      </div>
                    </div>

                    {error && (
                      <Alert variant="danger" className="py-2 small">
                        {error}
                      </Alert>
                    )}

                    <Form onSubmit={handleSubmit} noValidate>
                      <Row className="g-3">
                        <Col sm={6}>
                          <Form.Group controlId="regFirstName">
                            <Form.Label>First name</Form.Label>
                            <Form.Control
                              name="firstName"
                              autoComplete="given-name"
                              value={form.firstName}
                              onChange={onChange}
                              placeholder="John"
                              required
                            />
                          </Form.Group>
                        </Col>
                        <Col sm={6}>
                          <Form.Group controlId="regLastName">
                            <Form.Label>Last name</Form.Label>
                            <Form.Control
                              name="lastName"
                              autoComplete="family-name"
                              value={form.lastName}
                              onChange={onChange}
                              placeholder="Doe"
                              required
                            />
                          </Form.Group>
                        </Col>

                        <Col xs={12}>
                          <Form.Group controlId="regEmail">
                            <Form.Label>Email address</Form.Label>
                            <Form.Control
                              type="email"
                              name="email"
                              autoComplete="email"
                              value={form.email}
                              onChange={onChange}
                              placeholder="you@example.com"
                              required
                            />
                          </Form.Group>
                        </Col>

                        <Col xs={12}>
                          <Form.Group controlId="regPassword">
                            <Form.Label>Password</Form.Label>
                            <InputGroup>
                              <Form.Control
                                type={showPwd ? "text" : "password"}
                                name="password"
                                autoComplete="new-password"
                                value={form.password}
                                onChange={onChange}
                                placeholder="Create a strong password"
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
                            <Form.Text className="text-muted">
                              At least 8 characters, include a number.
                            </Form.Text>
                          </Form.Group>
                        </Col>

                        <Col xs={12}>
                          <Form.Group controlId="regPassword2">
                            <Form.Label>Confirm password</Form.Label>
                            <InputGroup>
                              <Form.Control
                                type={showPwd2 ? "text" : "password"}
                                name="confirmPassword"
                                autoComplete="new-password"
                                value={form.confirmPassword}
                                onChange={onChange}
                                placeholder="Repeat password"
                                required
                              />
                              <Button
                                variant="outline-secondary"
                                onClick={() => setShowPwd2((s) => !s)}
                                aria-label={showPwd2 ? "Hide password" : "Show password"}
                                type="button"
                              >
                                {showPwd2 ? <BsEyeSlash /> : <BsEye />}
                              </Button>
                            </InputGroup>
                          </Form.Group>
                        </Col>

                        <Col xs={12} className="pt-2">
                          <div className="d-grid">
                            <Button type="submit" size="lg" className="btn-brand" disabled={submitting}>
                              {submitting ? (
                                <>
                                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                                  Creating account…
                                </>
                              ) : (
                                "Create account"
                              )}
                            </Button>
                          </div>
                        </Col>
                      </Row>
                    </Form>

                    <div className="mt-4 text-center text-muted small">
                      Already have an account?{" "}
                      <Link to="/login" className="fw-semibold">
                        Sign in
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
