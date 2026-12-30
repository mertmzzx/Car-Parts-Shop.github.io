import { useState } from "react";
import { Container, Row, Col, Modal, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsStarFill,
  BsGeoAlt,
  BsEnvelope,
  BsTelephone,
  BsClock,
  BsShieldCheck,
} from "react-icons/bs";

const LEGAL_COPY = {
  privacy: {
    title: "Privacy Policy",
    body: (
      <div className="small text-secondary vstack gap-2">
        <p className="mb-1">
          Silver Star Parts collects only the details needed to process your orders and manage your
          account—such as your name, email address, phone number, and delivery address.
        </p>
        <p className="mb-1">
          We store your authentication token and shopping cart locally in your browser so your
          session stays convenient across visits. You can clear this anytime by signing out or
          clearing site storage.
        </p>
        <p className="mb-0">
          We do not sell personal customer information to third parties. For questions or data
          removal requests, please reach out via our Contact page.
        </p>
      </div>
    ),
  },
  terms: {
    title: "Terms of Service",
    body: (
      <div className="small text-secondary vstack gap-2">
        <p className="mb-1">
          All prices shown in the Silver Star Parts storefront are listed in Euro (€) unless stated
          otherwise and remain subject to stock availability at the time of order confirmation.
        </p>
        <p className="mb-1">
          Please verify part numbers (SKU) and vehicle fitment before placing an order. Unused
          parts in original packaging may be returned within 14 days of delivery.
        </p>
        <p className="mb-0">
          Estimated delivery windows (Standard 3–5 business days, Express 1–2 business days) begin
          once your order is dispatched.
        </p>
      </div>
    ),
  },
};

export default function Footer() {
  const [legalKey, setLegalKey] = useState(null);
  const legal = legalKey ? LEGAL_COPY[legalKey] : null;

  return (
    <>
      <footer className="footer-modern">
        <Container fluid="xl" className="px-3 px-md-4 py-5">
          <Row className="g-4">
            {/* Brand column */}
            <Col xs={12} lg={4}>
              <Link to="/" className="d-inline-flex align-items-center gap-2 text-decoration-none mb-3">
                <span className="brand-mark" aria-hidden="true">
                  <BsStarFill size={16} className="brand-mark-star" />
                </span>
                <span className="brand-text-wrap">
                  <span className="brand-text text-white">Silver Star</span>
                  <span className="brand-subtext" style={{ color: "#93c5fd" }}>
                    Auto Parts
                  </span>
                </span>
              </Link>
              <p className="small mb-3" style={{ color: "rgba(203, 213, 225, 0.78)", maxWidth: 320 }}>
                Precision OEM and aftermarket replacement parts with honest stock levels, fast
                dispatch, and straightforward support.
              </p>
              <div className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 small"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
                <BsShieldCheck className="text-warning" size={16} />
                <span>14-day hassle-free returns</span>
              </div>
            </Col>

            {/* Shop */}
            <Col xs={6} md={4} lg={2}>
              <div className="footer-heading">Shop</div>
              <ul className="list-unstyled vstack gap-1 mb-0">
                <li><Link to="/products" className="footer-nav-link">All Parts</Link></li>
                <li><Link to="/products?category=brakes" className="footer-nav-link">Brakes & Rotors</Link></li>
                <li><Link to="/products?category=filters" className="footer-nav-link">Filters</Link></li>
                <li><Link to="/products?category=engine" className="footer-nav-link">Engine Parts</Link></li>
                <li><Link to="/cart" className="footer-nav-link">Shopping Cart</Link></li>
              </ul>
            </Col>

            {/* Account */}
            <Col xs={6} md={4} lg={3}>
              <div className="footer-heading">Account & Info</div>
              <ul className="list-unstyled vstack gap-1 mb-0">
                <li><Link to="/account" className="footer-nav-link">My Dashboard</Link></li>
                <li><Link to="/account/orders" className="footer-nav-link">Order History</Link></li>
                <li><Link to="/account/addresses" className="footer-nav-link">Delivery Address</Link></li>
                <li><Link to="/about" className="footer-nav-link">About Us</Link></li>
                <li><Link to="/contact" className="footer-nav-link">Contact Support</Link></li>
              </ul>
            </Col>

            {/* Contact */}
            <Col xs={12} md={4} lg={3}>
              <div className="footer-heading">Get in Touch</div>
              <ul className="list-unstyled vstack gap-2 small mb-0" style={{ color: "rgba(203, 213, 225, 0.8)" }}>
                <li className="d-flex align-items-start gap-2">
                  <BsGeoAlt className="mt-1 text-primary flex-shrink-0" />
                  <span>Technical University of Sofia, Sofia, Bulgaria</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsEnvelope className="text-primary flex-shrink-0" />
                  <span>support@silverstarparts.com</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsTelephone className="text-primary flex-shrink-0" />
                  <span>+359 7777</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsClock className="text-primary flex-shrink-0" />
                  <span>Mon–Fri 09:00–18:00 (EET)</span>
                </li>
              </ul>
            </Col>
          </Row>

          {/* Bottom bar */}
          <div className="footer-bottom mt-4 pt-3 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2">
            <div>
              © {new Date().getFullYear()}{" "}
              <span className="fw-semibold text-white">Silver Star Parts</span>. All rights reserved.
            </div>
            <div className="d-flex align-items-center gap-3">
              <button
                type="button"
                className="footer-nav-link p-0"
                onClick={() => setLegalKey("privacy")}
              >
                Privacy Policy
              </button>
              <button
                type="button"
                className="footer-nav-link p-0"
                onClick={() => setLegalKey("terms")}
              >
                Terms of Service
              </button>
            </div>
          </div>
        </Container>
      </footer>

      <Modal show={!!legal} onHide={() => setLegalKey(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">{legal?.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{legal?.body}</Modal.Body>
        <Modal.Footer>
          <Button variant="primary" className="btn-brand" onClick={() => setLegalKey(null)}>
            Got it
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
