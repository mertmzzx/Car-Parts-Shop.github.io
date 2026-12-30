import { Container, Row, Col, Card, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import { BsKey, BsArrowLeft, BsEnvelope } from "react-icons/bs";

export default function ForgotPassword() {
  return (
    <section className="auth-stage">
      <Container>
        <Row className="justify-content-center">
          <Col xs={12} sm={10} md={8} lg={5}>
            <Card className="auth-card border-0 animate-fade-up">
              <Card.Body className="p-4 p-md-5 text-center">
                <div className="auth-icon-badge mx-auto mb-3">
                  <BsKey size={24} />
                </div>
                <h1 className="h4 fw-bold mb-2">Reset your password</h1>
                <p className="text-muted small mb-4">
                  Self-service password reset emails aren’t enabled on this storefront yet.
                  Please contact our support team and we’ll help restore access to your account.
                </p>
                <div className="d-grid gap-2">
                  <Button as={Link} to="/contact" className="btn-brand">
                    <BsEnvelope className="me-2" />
                    Contact Support
                  </Button>
                  <Button as={Link} to="/login" variant="outline-secondary">
                    <BsArrowLeft className="me-2" />
                    Back to Sign In
                  </Button>
                </div>
              </Card.Body>
            </Card>
          </Col>
        </Row>
      </Container>
    </section>
  );
}
