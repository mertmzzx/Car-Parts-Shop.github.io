import { Container, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsTools,
  BsShieldCheck,
  BsLightningCharge,
  BsHeart,
  BsArrowRight,
  BsBullseye,
} from "react-icons/bs";

export default function About() {
  const values = [
    { Icon: BsTools, title: "Expertise", text: "We know parts, fitment, and suppliers. No guesswork.", color: "#1d4ed8", bg: "rgba(29,78,216,0.1)" },
    { Icon: BsShieldCheck, title: "Trust", text: "Clear EUR pricing, honest stock levels, straightforward returns.", color: "#059669", bg: "rgba(5,150,105,0.1)" },
    { Icon: BsLightningCharge, title: "Speed", text: "Fast picking, fast dispatch, and quick human replies.", color: "#d97706", bg: "rgba(217,119,6,0.1)" },
    { Icon: BsHeart, title: "Care", text: "We treat every order like we’re working on our own car.", color: "#dc2626", bg: "rgba(220,38,38,0.1)" },
  ];

  const stats = [
    { number: "12k+", label: "Parts in catalog" },
    { number: "4.9★", label: "Customer rating" },
    { number: "24h", label: "Avg. response time" },
    { number: "28+", label: "Brands stocked" },
  ];

  const avatarSrc = `${process.env.PUBLIC_URL || ""}/images/team/profilePicture.png`;

  const team = [
    { name: "Mert Myumyun", role: "Founder & CTO", photo: avatarSrc },
    { name: "N. Stoyanov", role: "Operations Lead", photo: avatarSrc },
    { name: "I. Petrov", role: "Customer Support Lead", photo: avatarSrc },
  ];

  return (
    <div className="about-page">
      {/* Hero */}
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4 py-lg-3">
          <Row className="align-items-center g-4">
            <Col lg={7} className="animate-fade-up">
              <div className="hero-eyebrow mb-3">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                About Silver Star Parts
              </div>
              <h1 className="hero-title mb-3" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.9rem)" }}>
                Built for drivers who value{" "}
                <span className="hero-title-accent">precision & trust.</span>
              </h1>
              <p className="hero-subtitle mb-0">
                We’re a focused team obsessed with making car-part shopping fast, accurate, and fair.
                From the first SKU search to the final bolt, we’ve got your back.
              </p>
            </Col>
            <Col lg={5} className="animate-fade-up animate-delay-1">
              <div className="hero-glass-panel">
                <div className="d-flex align-items-center gap-3 mb-2">
                  <span className="hero-feature-icon amber">
                    <BsBullseye size={20} />
                  </span>
                  <div>
                    <div className="small text-uppercase fw-bold" style={{ color: "#fbbf24", letterSpacing: "0.08em" }}>
                      Our Mission
                    </div>
                    <div className="fw-bold text-white fs-5">Right part, first time.</div>
                  </div>
                </div>
                <p className="small mb-0 mt-2" style={{ color: "rgba(226, 232, 240, 0.8)" }}>
                  Remove friction from maintenance and repairs with transparent stock, clear
                  specifications, reliable delivery, and real support.
                </p>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Values */}
      <section className="py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="mb-4">
            <div className="section-eyebrow">Principles</div>
            <h2 className="h3 fw-bold mb-0">What we stand for</h2>
          </div>
          <Row className="g-3 g-md-4">
            {values.map(({ Icon, title, text, color, bg }, i) => (
              <Col key={title} md={6} lg={3} className="stagger-card" style={{ "--stagger-idx": i }}>
                <div className="surface-card tile-hover p-4 h-100">
                  <div className="cat-tile-icon mb-3" style={{ background: bg, color }}>
                    <Icon size={22} />
                  </div>
                  <h3 className="h6 fw-bold mb-1">{title}</h3>
                  <p className="text-muted small mb-0">{text}</p>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* Stats */}
      <section className="py-5 bg-white border-top border-bottom">
        <Container fluid="xl" className="px-3 px-md-4">
          <Row className="g-3 text-center">
            {stats.map((s) => (
              <Col key={s.label} xs={6} md={3}>
                <div className="kpi-card py-4">
                  <div className="display-6 fw-bold font-display tabular-nums text-primary mb-1">
                    {s.number}
                  </div>
                  <div className="text-muted small fw-medium">{s.label}</div>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* Team */}
      <section className="py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
            <div>
              <div className="section-eyebrow">The people</div>
              <h2 className="h3 fw-bold mb-0">Meet the team</h2>
            </div>
            <Button as={Link} to="/contact" variant="outline-primary" className="rounded-pill px-3 btn-sm fw-semibold">
              Get in touch <BsArrowRight className="ms-1" />
            </Button>
          </div>
          <Row className="g-3 g-md-4">
            {team.map((m) => (
              <Col key={m.name} sm={6} lg={4}>
                <div className="surface-card tile-hover p-3 p-md-4 h-100 d-flex align-items-center gap-3">
                  <img
                    src={m.photo}
                    alt={m.name}
                    loading="lazy"
                    decoding="async"
                    className="rounded-circle object-fit-cover border flex-shrink-0"
                    style={{ width: 64, height: 64 }}
                  />
                  <div>
                    <div className="fw-bold">{m.name}</div>
                    <div className="text-muted small">{m.role}</div>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>
    </div>
  );
}
