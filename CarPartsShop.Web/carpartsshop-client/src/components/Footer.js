import { useState } from "react";
import { Container, Row, Col, Modal, Button, Form, InputGroup, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsStarFill,
  BsGeoAlt,
  BsEnvelope,
  BsTelephone,
  BsClock,
  BsShieldCheck,
  BsCheckCircleFill,
} from "react-icons/bs";
import { useI18n } from "../context/I18nContext";
import { useToast } from "../context/ToastContext";
import { subscribeNewsletter } from "../services/productService";

export default function Footer() {
  const { t } = useI18n();
  const toast = useToast();
  const [legalKey, setLegalKey] = useState(null);
  const [newsEmail, setNewsEmail] = useState("");
  const [newsLoading, setNewsLoading] = useState(false);
  const [newsDone, setNewsDone] = useState(false);
  const [newsErr, setNewsErr] = useState("");

  async function handleNewsletterSubmit(e) {
    e.preventDefault();
    setNewsErr("");
    const email = newsEmail.trim();
    if (!email || !email.includes("@")) {
      setNewsErr(t("newsletter.invalid"));
      return;
    }
    setNewsLoading(true);
    try {
      await subscribeNewsletter(email);
      setNewsDone(true);
      setNewsEmail("");
      toast.success(t("newsletter.toast"));
    } catch {
      setNewsErr(t("newsletter.error"));
    } finally {
      setNewsLoading(false);
    }
  }

  const legalContent = legalKey === "privacy"
    ? {
        title: t("footer.privacyTitle"),
        body: (
          <div className="small text-secondary vstack gap-2">
            <p className="mb-1">{t("footer.privacyBody1")}</p>
            <p className="mb-1">{t("footer.privacyBody2")}</p>
            <p className="mb-0">{t("footer.privacyBody3")}</p>
          </div>
        ),
      }
    : legalKey === "terms"
    ? {
        title: t("footer.termsTitle"),
        body: (
          <div className="small text-secondary vstack gap-2">
            <p className="mb-1">{t("footer.termsBody1")}</p>
            <p className="mb-1">{t("footer.termsBody2")}</p>
            <p className="mb-0">{t("footer.termsBody3")}</p>
          </div>
        ),
      }
    : null;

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
                  <span className="brand-text text-white">{t("common.brandName")}</span>
                  <span className="brand-subtext" style={{ color: "#93c5fd" }}>
                    {t("common.brandSub")}
                  </span>
                </span>
              </Link>
              <p className="small mb-3" style={{ color: "rgba(203, 213, 225, 0.78)", maxWidth: 320 }}>
                {t("footer.tagline")}
              </p>
              <div
                className="d-inline-flex align-items-center gap-2 px-3 py-2 rounded-3 small mb-3"
                style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                <BsShieldCheck className="text-warning" size={16} />
                <span>{t("footer.returnsBadge")}</span>
              </div>

              {/* Simulated Newsletter Signup */}
              <div className="footer-newsletter mt-2" style={{ maxWidth: 330 }}>
                <div className="small fw-semibold text-white mb-1">{t("newsletter.title")}</div>
                <div className="mb-2" style={{ fontSize: "0.75rem", color: "rgba(203, 213, 225, 0.72)" }}>
                  {t("newsletter.subtitle")}
                </div>
                {newsDone ? (
                  <div className="small text-success fw-semibold d-flex align-items-center gap-2 py-1">
                    <BsCheckCircleFill size={14} /> {t("newsletter.success")}
                  </div>
                ) : (
                  <Form onSubmit={handleNewsletterSubmit} noValidate>
                    <InputGroup size="sm">
                      <Form.Control
                        type="email"
                        value={newsEmail}
                        onChange={(e) => {
                          setNewsEmail(e.target.value);
                          setNewsErr("");
                        }}
                        placeholder={t("newsletter.placeholder")}
                        aria-label={t("newsletter.placeholder")}
                        className="footer-newsletter-input"
                        required
                      />
                      <Button type="submit" className="btn-accent fw-bold px-3" disabled={newsLoading}>
                        {newsLoading ? (
                          <Spinner as="span" animation="border" size="sm" />
                        ) : (
                          t("newsletter.subscribe")
                        )}
                      </Button>
                    </InputGroup>
                    {newsErr && (
                      <div className="text-warning mt-1" style={{ fontSize: "0.74rem" }}>
                        {newsErr}
                      </div>
                    )}
                  </Form>
                )}
              </div>
            </Col>

            {/* Shop */}
            <Col xs={6} md={4} lg={2}>
              <div className="footer-heading">{t("footer.shop")}</div>
              <ul className="list-unstyled vstack gap-1 mb-0">
                <li><Link to="/products" className="footer-nav-link">{t("footer.allParts")}</Link></li>
                <li><Link to="/bundles" className="footer-nav-link">{t("nav.bundles")}</Link></li>
                <li><Link to="/maintenance" className="footer-nav-link">{t("nav.maintenance")}</Link></li>
                <li><Link to="/products?category=brakes" className="footer-nav-link">{t("footer.brakes")}</Link></li>
                <li><Link to="/products?category=filters" className="footer-nav-link">{t("footer.filters")}</Link></li>
                <li><Link to="/products?category=engine" className="footer-nav-link">{t("footer.engine")}</Link></li>
                <li><Link to="/cart" className="footer-nav-link">{t("footer.cart")}</Link></li>
              </ul>
            </Col>

            {/* Account */}
            <Col xs={6} md={4} lg={3}>
              <div className="footer-heading">{t("footer.accountInfo")}</div>
              <ul className="list-unstyled vstack gap-1 mb-0">
                <li><Link to="/account" className="footer-nav-link">{t("footer.dashboard")}</Link></li>
                <li><Link to="/account/orders" className="footer-nav-link">{t("footer.orderHistory")}</Link></li>
                <li><Link to="/track" className="footer-nav-link">{t("nav.track")}</Link></li>
                <li><Link to="/account/garage" className="footer-nav-link">{t("nav.garage")}</Link></li>
                <li><Link to="/faq" className="footer-nav-link">{t("nav.faq")}</Link></li>
                <li><Link to="/account/addresses" className="footer-nav-link">{t("footer.deliveryAddress")}</Link></li>
                <li><Link to="/about" className="footer-nav-link">{t("footer.aboutUs")}</Link></li>
                <li><Link to="/contact" className="footer-nav-link">{t("footer.contactSupport")}</Link></li>
              </ul>
            </Col>

            {/* Contact */}
            <Col xs={12} md={4} lg={3}>
              <div className="footer-heading">{t("footer.getInTouch")}</div>
              <ul className="list-unstyled vstack gap-2 small mb-0" style={{ color: "rgba(203, 213, 225, 0.8)" }}>
                <li className="d-flex align-items-start gap-2">
                  <BsGeoAlt className="mt-1 text-primary flex-shrink-0" />
                  <span>{t("footer.address")}</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsEnvelope className="text-primary flex-shrink-0" />
                  <span>support@silverstarparts.com</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsTelephone className="text-primary flex-shrink-0" />
                  <span>+359 2 800 0000 (Demo)</span>
                </li>
                <li className="d-flex align-items-center gap-2">
                  <BsClock className="text-primary flex-shrink-0" />
                  <span>{t("footer.hours")}</span>
                </li>
              </ul>
            </Col>
          </Row>

          {/* Bottom bar */}
          <div className="footer-bottom mt-4 pt-3 d-flex flex-column flex-sm-row justify-content-between align-items-center gap-2">
            <div>
              © {new Date().getFullYear()}{" "}
              <span className="fw-semibold text-white">Silver Star Parts</span>. {t("footer.rights")}
            </div>
            <div className="d-flex align-items-center gap-3">
              <button
                type="button"
                className="footer-nav-link p-0"
                onClick={() => setLegalKey("privacy")}
              >
                {t("footer.privacy")}
              </button>
              <button
                type="button"
                className="footer-nav-link p-0"
                onClick={() => setLegalKey("terms")}
              >
                {t("footer.terms")}
              </button>
            </div>
          </div>
        </Container>
      </footer>

      <Modal show={!!legalContent} onHide={() => setLegalKey(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold">{legalContent?.title}</Modal.Title>
        </Modal.Header>
        <Modal.Body>{legalContent?.body}</Modal.Body>
        <Modal.Footer>
          <Button variant="primary" className="btn-brand" onClick={() => setLegalKey(null)}>
            {t("common.gotIt")}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
