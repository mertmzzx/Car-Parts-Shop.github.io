import { useState } from "react";
import { Form, Row, Col, Button, Badge } from "react-bootstrap";
import { BsShieldCheck, BsMagic, BsCreditCard2Front } from "react-icons/bs";
import { useI18n } from "../context/I18nContext";

function formatCardNumber(val) {
  const digits = val.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

function maskDisplayNumber(formatted) {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return "•••• •••• •••• ••••";
  const padded = digits.padEnd(16, "•");
  return `${padded.slice(0, 4)} ${padded.slice(4, 8)} ${padded.slice(8, 12)} ${padded.slice(12, 16)}`;
}

function formatExpiry(val) {
  const digits = val.replace(/\D/g, "").slice(0, 4);
  if (digits.length >= 3) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return digits;
}

export default function VirtualCardPreview({ card, onChange, onFillTest }) {
  const { t } = useI18n();
  const [flipped, setFlipped] = useState(false);

  const displayNum = maskDisplayNumber(card.number);
  const displayName = (card.name || "").trim() || t("checkout.cardHolderPlaceholder");
  const displayExp = card.expiry || "MM/YY";
  const displayCvv = (card.cvv || "").replace(/\D/g, "").padEnd(3, "•").slice(0, 4);

  return (
    <div className="vcard-panel animate-fade-up mt-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <Badge bg="warning" text="dark" className="fw-bold">
            {t("checkout.demoBadge")}
          </Badge>
          <span className="small text-muted">{t("checkout.demoNoCharge")}</span>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline-primary"
          className="rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
          onClick={onFillTest}
        >
          <BsMagic size={13} /> {t("checkout.fillTestCard")}
        </Button>
      </div>

      <Row className="g-4 align-items-center">
        {/* 3D Virtual Card */}
        <Col md={6}>
          <div className={`vcard-scene${flipped ? " is-flipped" : ""}`} aria-hidden="true">
            <div className="vcard-inner">
              {/* Front */}
              <div className="vcard-face vcard-front">
                <div className="d-flex justify-content-between align-items-center">
                  <div className="vcard-chip" />
                  <div className="d-inline-flex align-items-center gap-1 small fw-bold text-uppercase" style={{ letterSpacing: "0.08em", opacity: 0.9 }}>
                    <BsCreditCard2Front size={16} /> DEMO
                  </div>
                </div>
                <div className="vcard-number tabular-nums">{displayNum}</div>
                <div className="d-flex justify-content-between align-items-end gap-2">
                  <div className="min-w-0">
                    <div className="vcard-label">{t("checkout.cardHolder")}</div>
                    <div className="vcard-value text-truncate text-uppercase">{displayName}</div>
                  </div>
                  <div className="text-end flex-shrink-0">
                    <div className="vcard-label">{t("checkout.cardExpiry")}</div>
                    <div className="vcard-value tabular-nums">{displayExp}</div>
                  </div>
                </div>
              </div>

              {/* Back */}
              <div className="vcard-face vcard-back">
                <div className="vcard-stripe" />
                <div className="vcard-cvv-row">
                  <div className="vcard-label text-end mb-1">CVV</div>
                  <div className="vcard-cvv-box tabular-nums">{displayCvv}</div>
                </div>
                <div className="small text-center mt-auto" style={{ opacity: 0.72, fontSize: "0.68rem" }}>
                  {t("checkout.demoCardNotice")}
                </div>
              </div>
            </div>
          </div>
        </Col>

        {/* Form inputs */}
        <Col md={6}>
          <div className="vstack gap-2">
            <Form.Group controlId="demoCardName">
              <Form.Label className="small mb-1">{t("checkout.cardHolder")}</Form.Label>
              <Form.Control
                size="sm"
                type="text"
                placeholder="ALEX PETROV"
                value={card.name}
                onFocus={() => setFlipped(false)}
                onChange={(e) => onChange({ ...card, name: e.target.value })}
                autoComplete="off"
              />
            </Form.Group>

            <Form.Group controlId="demoCardNumber">
              <Form.Label className="small mb-1">{t("checkout.cardNumber")}</Form.Label>
              <Form.Control
                size="sm"
                type="text"
                inputMode="numeric"
                placeholder="4242 4242 4242 4242"
                value={card.number}
                onFocus={() => setFlipped(false)}
                onChange={(e) => onChange({ ...card, number: formatCardNumber(e.target.value) })}
                autoComplete="off"
              />
            </Form.Group>

            <Row className="g-2">
              <Col xs={6}>
                <Form.Group controlId="demoCardExpiry">
                  <Form.Label className="small mb-1">{t("checkout.cardExpiry")}</Form.Label>
                  <Form.Control
                    size="sm"
                    type="text"
                    inputMode="numeric"
                    placeholder="MM/YY"
                    value={card.expiry}
                    onFocus={() => setFlipped(false)}
                    onChange={(e) => onChange({ ...card, expiry: formatExpiry(e.target.value) })}
                    autoComplete="off"
                  />
                </Form.Group>
              </Col>
              <Col xs={6}>
                <Form.Group controlId="demoCardCvv">
                  <Form.Label className="small mb-1">CVV</Form.Label>
                  <Form.Control
                    size="sm"
                    type="text"
                    inputMode="numeric"
                    placeholder="123"
                    maxLength={4}
                    value={card.cvv}
                    onFocus={() => setFlipped(true)}
                    onBlur={() => setFlipped(false)}
                    onChange={(e) =>
                      onChange({ ...card, cvv: e.target.value.replace(/\D/g, "").slice(0, 4) })
                    }
                    autoComplete="off"
                  />
                </Form.Group>
              </Col>
            </Row>

            <div className="d-flex align-items-center gap-1 small text-success mt-1">
              <BsShieldCheck size={14} />
              <span>{t("checkout.demoCardNotice")}</span>
            </div>
          </div>
        </Col>
      </Row>
    </div>
  );
}
