import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Container, Row, Col, Form, Button, Alert, Badge, Spinner } from "react-bootstrap";
import {
  BsTruck,
  BsSearch,
  BsCheck2,
  BsXCircleFill,
  BsGeoAlt,
  BsCalendarEvent,
  BsCreditCard2Front,
} from "react-icons/bs";
import { trackOrder } from "../../services/orderService";
import { useI18n } from "../../context/I18nContext";
import { formatMoney, formatDate, formatDateShort, getStatusMeta, ORDER_STEPS } from "../../utilities/format";

export default function TrackOrder() {
  const { t, lang } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();

  const [orderId, setOrderId] = useState(searchParams.get("orderId") || "");
  const [email, setEmail] = useState(searchParams.get("email") || "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function runLookup(idVal, emailVal) {
    const cleanId = String(idVal || "").trim();
    const cleanEmail = String(emailVal || "").trim();
    setError("");
    setResult(null);

    if (!cleanId || !cleanEmail) {
      setError(t("track.validation"));
      return;
    }

    setLoading(true);
    try {
      const data = await trackOrder({ orderId: cleanId, email: cleanEmail });
      setResult(data);
    } catch (err) {
      const status = err?.response?.status;
      if (status === 404) {
        setError(t("track.notFound"));
      } else {
        setError(t("track.error"));
      }
    } finally {
      setLoading(false);
    }
  }

  // Auto-run when opened via shareable tracking link ?orderId=...&email=...
  useEffect(() => {
    const qId = searchParams.get("orderId");
    const qEmail = searchParams.get("email");
    if (qId && qEmail) {
      setOrderId(qId);
      setEmail(qEmail);
      runLookup(qId, qEmail);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSubmit(e) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (orderId.trim()) next.set("orderId", orderId.trim());
    if (email.trim()) next.set("email", email.trim());
    setSearchParams(next, { replace: true });
    runLookup(orderId, email);
  }

  const meta = result ? getStatusMeta(result.status, t) : null;
  const progressPct =
    meta && meta.stepIndex >= 0 ? (meta.stepIndex / (ORDER_STEPS.length - 1)) * 100 : 0;

  return (
    <div className="track-page">
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="animate-fade-up" style={{ maxWidth: 640 }}>
            <div className="hero-eyebrow mb-3">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              {t("track.eyebrow")}
            </div>
            <h1 className="hero-title mb-2" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.8rem)" }}>
              {t("track.title1")}{" "}
              <span className="hero-title-accent">{t("track.title2")}</span>
            </h1>
            <p className="hero-subtitle mb-0">{t("track.subtitle")}</p>
          </div>
        </Container>
      </section>

      <Container fluid="xl" className="px-3 px-md-4 py-5">
        {/* Lookup form */}
        <div className="surface-card p-4 mb-4 mx-auto" style={{ maxWidth: 820 }}>
          <Form onSubmit={handleSubmit} noValidate>
            <Row className="g-3 align-items-end">
              <Col xs={12} sm={4}>
                <Form.Label>{t("track.orderIdLabel")}</Form.Label>
                <Form.Control
                  value={orderId}
                  onChange={(e) => setOrderId(e.target.value)}
                  placeholder="e.g. 1024"
                  required
                />
              </Col>
              <Col xs={12} sm={5}>
                <Form.Label>{t("auth.emailLabel")}</Form.Label>
                <Form.Control
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
              </Col>
              <Col xs={12} sm={3}>
                <Button type="submit" className="btn-brand w-100 d-inline-flex align-items-center justify-content-center gap-2" disabled={loading}>
                  {loading ? (
                    <>
                      <Spinner as="span" animation="border" size="sm" />
                      {t("track.searching")}
                    </>
                  ) : (
                    <>
                      <BsSearch size={14} /> {t("track.submit")}
                    </>
                  )}
                </Button>
              </Col>
            </Row>
          </Form>
        </div>

        {error && (
          <Alert variant="danger" className="mx-auto" style={{ maxWidth: 820 }}>
            {error}
          </Alert>
        )}

        {result && meta && (
          <div className="surface-card p-4 p-md-5 mx-auto animate-fade-up" style={{ maxWidth: 820 }}>
            {/* Header */}
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-4">
              <div>
                <div className="section-eyebrow">{t("track.resultEyebrow")}</div>
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <h2 className="h3 fw-bold mb-0">{t("account.orderNumber", { id: result.orderId })}</h2>
                  <Badge bg={meta.tone} pill className="fw-semibold">
                    {meta.label}
                  </Badge>
                </div>
                <div className="text-muted small mt-1">
                  {t("account.placedOn", { date: formatDate(result.createdAt, lang) })}
                </div>
              </div>
              <div className="text-sm-end">
                <div className="small text-muted">{t("account.total")}</div>
                <div className="h4 fw-bold mb-0 text-primary tabular-nums">
                  {formatMoney(result.total, lang)}
                </div>
              </div>
            </div>

            {/* Visual Step Tracker */}
            <div className="p-3 p-md-4 rounded-3 border bg-light mb-4">
              {meta.cancelled ? (
                <div className="d-flex align-items-center gap-2 text-danger fw-semibold">
                  <BsXCircleFill size={18} />
                  <span>{t("account.orderCancelled")}</span>
                </div>
              ) : (
                <div className="order-timeline" aria-label="Shipment progress">
                  <div
                    className="order-timeline-progress"
                    style={{ width: `calc((100% - 48px) * ${progressPct / 100})` }}
                  />
                  {ORDER_STEPS.map((step, i) => {
                    const isDone = i < meta.stepIndex;
                    const isCurrent = i === meta.stepIndex;
                    return (
                      <div
                        key={step.key}
                        className={`order-timeline-step${isDone ? " is-done" : ""}${
                          isCurrent ? " is-current" : ""
                        }`}
                      >
                        <span className="order-timeline-dot">
                          {isDone || (isCurrent && i === 3) ? <BsCheck2 size={15} /> : i + 1}
                        </span>
                        <span className="order-timeline-label">{t(step.i18nKey)}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Meta info cards */}
            <Row className="g-3 mb-4">
              <Col sm={4}>
                <div className="kpi-card h-100">
                  <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                    <BsCalendarEvent className="text-primary" /> {t("track.eta")}
                  </div>
                  <div className="fw-bold">
                    {result.estimatedDelivery ? formatDateShort(result.estimatedDelivery, lang) : "—"}
                  </div>
                </div>
              </Col>
              <Col sm={4}>
                <div className="kpi-card h-100">
                  <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                    <BsGeoAlt className="text-primary" /> {t("track.destination")}
                  </div>
                  <div className="fw-bold">{result.shippingCity || "—"}</div>
                </div>
              </Col>
              <Col sm={4}>
                <div className="kpi-card h-100">
                  <div className="d-flex align-items-center gap-2 text-muted small mb-1">
                    <BsCreditCard2Front className="text-primary" /> {t("account.paymentMethod")}
                  </div>
                  <div className="fw-bold">{result.paymentMethod || "—"}</div>
                </div>
              </Col>
            </Row>

            {/* Order Totals */}
            <div className="p-3 rounded-3 border bg-light mb-4 small vstack gap-1">
              <div className="d-flex justify-content-between">
                <span className="text-muted">
                  {t("account.subtotal")} ({result.itemCount} {result.itemCount === 1 ? t("common.item") : t("common.items")})
                </span>
                <span className="tabular-nums">{formatMoney(result.subtotal, lang)}</span>
              </div>
              {result.discountAmount > 0 && (
                <div className="d-flex justify-content-between text-success fw-semibold">
                  <span>{t("track.discount")}</span>
                  <span className="tabular-nums">−{formatMoney(result.discountAmount, lang)}</span>
                </div>
              )}
              <div className="d-flex justify-content-between fw-bold pt-2 border-top mt-1">
                <span>{t("account.total")}</span>
                <span className="tabular-nums">{formatMoney(result.total, lang)}</span>
              </div>
            </div>

            {/* History timeline */}
            {result.history.length > 0 && (
              <div>
                <h3 className="h6 fw-bold mb-3 d-inline-flex align-items-center gap-2">
                  <BsTruck className="text-primary" /> {t("track.historyTitle")}
                </h3>
                <div className="track-history-list">
                  {result.history.map((h, i) => {
                    const hm = getStatusMeta(h.status, t);
                    return (
                      <div key={i} className="track-history-item">
                        <span className={`track-history-dot bg-${hm.tone}`} />
                        <div className="flex-grow-1">
                          <div className="d-flex flex-wrap justify-content-between gap-1">
                            <span className="fw-semibold small">{hm.label}</span>
                            <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                              {formatDate(h.createdAt, lang)}
                            </span>
                          </div>
                          {h.note && <div className="text-muted small">{h.note}</div>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </Container>
    </div>
  );
}
