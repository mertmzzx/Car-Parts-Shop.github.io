import { useState } from "react";
import { Container, Row, Col, Form, Button, Alert, Spinner } from "react-bootstrap";
import {
  BsClock,
  BsEnvelope,
  BsTelephone,
  BsGeoAlt,
  BsSend,
  BsCheckCircleFill,
} from "react-icons/bs";

export default function Contact() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sending, setSending] = useState(false);
  const [ok, setOk] = useState(false);
  const [err, setErr] = useState("");

  const onChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  async function onSubmit(e) {
    e.preventDefault();
    setOk(false);
    setErr("");

    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setErr("Please fill in your name, email, and message.");
      return;
    }

    setSending(true);
    try {
      await new Promise((r) => setTimeout(r, 700)); // simulated submit until backend endpoint exists
      setOk(true);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      setErr("Could not send your message. Please try again.");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="contact-page">
      {/* Hero */}
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <Row className="align-items-center g-4">
            <Col lg={7} className="animate-fade-up">
              <div className="hero-eyebrow mb-3">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                Customer Support
              </div>
              <h1 className="hero-title mb-2" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.8rem)" }}>
                Contact <span className="hero-title-accent">Silver Star Parts</span>
              </h1>
              <p className="hero-subtitle mb-0">
                Questions about fitment, delivery, or returns? Send us a message and our team will
                respond promptly.
              </p>
            </Col>
            <Col lg={5} className="animate-fade-up animate-delay-1">
              <div className="hero-glass-panel vstack gap-3">
                <div className="d-flex align-items-center gap-3">
                  <span className="hero-feature-icon"><BsClock size={18} /></span>
                  <div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>Support hours</div>
                    <div className="fw-semibold text-white">Mon–Fri 09:00–18:00 (EET)</div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <span className="hero-feature-icon amber"><BsEnvelope size={18} /></span>
                  <div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>Email</div>
                    <div className="fw-semibold text-white">support@silverstarparts.com</div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-3">
                  <span className="hero-feature-icon emerald"><BsTelephone size={18} /></span>
                  <div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>Phone</div>
                    <div className="fw-semibold text-white">+359 7777</div>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Form + Map */}
      <section className="py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <Row className="g-4">
            <Col lg={7}>
              <div className="surface-card p-4 p-md-5 h-100">
                <div className="section-eyebrow">Message us</div>
                <h2 className="h4 fw-bold mb-3">Send a message</h2>

                {ok && (
                  <Alert variant="success" className="d-flex align-items-center gap-2 py-2">
                    <BsCheckCircleFill />
                    <span>Thanks! We’ve received your message and will reply shortly.</span>
                  </Alert>
                )}
                {err && <Alert variant="danger" className="py-2">{err}</Alert>}

                <Form onSubmit={onSubmit} noValidate>
                  <Row className="g-3">
                    <Col sm={6}>
                      <Form.Label>Name</Form.Label>
                      <Form.Control
                        name="name"
                        value={form.name}
                        onChange={onChange}
                        required
                        placeholder="Your full name"
                      />
                    </Col>
                    <Col sm={6}>
                      <Form.Label>Email</Form.Label>
                      <Form.Control
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={onChange}
                        required
                        placeholder="you@example.com"
                      />
                    </Col>
                    <Col xs={12}>
                      <Form.Label>Subject</Form.Label>
                      <Form.Control
                        name="subject"
                        value={form.subject}
                        onChange={onChange}
                        placeholder="Part fitment, order inquiry, return…"
                      />
                    </Col>
                    <Col xs={12}>
                      <Form.Label>Message</Form.Label>
                      <Form.Control
                        as="textarea"
                        rows={5}
                        name="message"
                        value={form.message}
                        onChange={onChange}
                        required
                        placeholder="Share your vehicle model, SKU, or question…"
                      />
                    </Col>
                    <Col xs={12} className="d-flex flex-wrap gap-2 pt-1">
                      <Button type="submit" disabled={sending} className="btn-brand px-4">
                        {sending ? (
                          <>
                            <Spinner as="span" animation="border" size="sm" className="me-2" />
                            Sending…
                          </>
                        ) : (
                          <>
                            <BsSend className="me-2" /> Send Message
                          </>
                        )}
                      </Button>
                      <Button
                        type="button"
                        variant="outline-secondary"
                        onClick={() => setForm({ name: "", email: "", subject: "", message: "" })}
                        disabled={sending}
                      >
                        Clear
                      </Button>
                    </Col>
                  </Row>
                </Form>
              </div>
            </Col>

            <Col lg={5}>
              <div className="surface-card p-4 h-100 d-flex flex-column">
                <div className="section-eyebrow">Visit us</div>
                <h2 className="h4 fw-bold mb-3">Our location</h2>
                <div className="ratio ratio-4x3 rounded-3 overflow-hidden bg-light border mb-3 flex-grow-1">
                  <iframe
                    title="Silver Star Parts Location Map"
                    loading="lazy"
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d4934.821789882864!2d23.354629086566785!3d42.65579046861966!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x40aa842791548ce7%3A0x5c3a3691d990d279!2sTechnical%20University!5e0!3m2!1sen!2sbg!4v1759087844551!5m2!1sen!2sbg"
                    style={{ border: 0 }}
                    allowFullScreen
                  />
                </div>
                <div className="d-flex align-items-start gap-2 text-muted small">
                  <BsGeoAlt className="text-primary mt-1 flex-shrink-0" />
                  <div>
                    <div className="fw-semibold text-dark">Technical University of Sofia</div>
                    Sofia City, Bulgaria
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>
    </div>
  );
}
