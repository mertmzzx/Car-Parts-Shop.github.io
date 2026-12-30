import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate, useParams, useLocation, useSearchParams } from "react-router-dom";
import { Alert, Badge, Table, Button, Row, Col, Modal, Form, Spinner } from "react-bootstrap";
import {
  BsArrowLeft,
  BsCheck2,
  BsXCircleFill,
  BsGeoAlt,
  BsPerson,
  BsPrinter,
  BsStarFill,
  BsCreditCard2Front,
  BsCheckCircleFill,
  BsCartPlus,
  BsArrowReturnLeft,
} from "react-icons/bs";
import { getOrderById, getMyReturns, createReturnRequest } from "../../services/orderService";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../context/I18nContext";
import {
  formatMoney,
  formatDate,
  formatDateShort,
  getStatusMeta,
  ORDER_STEPS,
} from "../../utilities/format";

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { add } = useCart();
  const toast = useToast();
  const { t, lang } = useI18n();

  const paymentQuery = searchParams.get("payment");
  const paymentWarning = location.state?.paymentWarning;

  const initialOrder =
    location.state?.order && String(location.state.order.id) === String(id)
      ? location.state.order
      : null;

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(!initialOrder);
  const [err, setErr] = useState("");

  // Return / RMA state
  const [existingReturn, setExistingReturn] = useState(null);
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnReason, setReturnReason] = useState("Wrong Part");
  const [returnDetails, setReturnDetails] = useState("");
  const [submittingReturn, setSubmittingReturn] = useState(false);
  const [returnErr, setReturnErr] = useState("");

  useEffect(() => {
    let ignore = false;
    const stateOrder =
      location.state?.order && String(location.state.order.id) === String(id)
        ? location.state.order
        : null;

    if (stateOrder && !paymentQuery) {
      setOrder(stateOrder);
      setLoading(false);
      setErr("");
      return undefined;
    }

    (async () => {
      setLoading(true);
      setErr("");
      try {
        const data = await getOrderById(id);
        if (!ignore) setOrder(data);
      } catch (e) {
        const status = e?.response?.status;
        if (status === 403) {
          navigate("/forbidden", { replace: true });
          return;
        }
        if (status === 404) {
          navigate("/account/orders", { replace: true, state: { msg: "Order not found." } });
          return;
        }
        if (!ignore) setErr(t("account.ordersLoadError"));
      } finally {
        if (!ignore) setLoading(false);
      }
    })();

    return () => {
      ignore = true;
    };
  }, [id, location.state, navigate, paymentQuery, t]);

  // Fetch existing return request for this order (if any)
  useEffect(() => {
    let alive = true;
    getMyReturns()
      .then((list) => {
        if (!alive) return;
        const match = list.find((r) => String(r.orderId) === String(id)) || null;
        setExistingReturn(match);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);

  const items = useMemo(() => order?.items ?? [], [order]);
  const statusMeta = useMemo(() => getStatusMeta(order?.status, t), [order?.status, t]);
  const canRequestReturn =
    !existingReturn &&
    (statusMeta.stepIndex === 2 || statusMeta.stepIndex === 3) &&
    !statusMeta.cancelled;

  function getReturnStatusMeta(status) {
    const s = String(status || "").toLowerCase();
    if (s.includes("approv")) return { bg: "success", label: t("returns.statusApproved") };
    if (s.includes("refund")) return { bg: "primary", label: t("returns.statusRefunded") };
    if (s.includes("reject") || s.includes("deni")) return { bg: "danger", label: t("returns.statusRejected") };
    return { bg: "warning", text: "dark", label: t("returns.statusPending") };
  }

  async function handleSubmitReturn(e) {
    e.preventDefault();
    setReturnErr("");
    setSubmittingReturn(true);
    try {
      await createReturnRequest(order.id, {
        reason: returnReason,
        details: returnDetails,
      });
      toast.success(t("returns.submitted", { id: order.id }));
      setShowReturnModal(false);
      setReturnDetails("");
      const updated = await getMyReturns();
      setExistingReturn(updated.find((r) => String(r.orderId) === String(order.id)) || {
        orderId: order.id,
        reason: returnReason,
        details: returnDetails,
        status: "Pending",
      });
    } catch {
      setReturnErr(t("returns.error"));
    } finally {
      setSubmittingReturn(false);
    }
  }

  const totals = useMemo(() => {
    const subtotal = Number(order?.subtotal ?? 0);
    const total = Number(order?.total ?? 0);
    const tax = Number(order?.tax ?? 0);
    const shipping = Math.max(0, total - subtotal - tax);
    return { subtotal, tax, shipping, total };
  }, [order]);

  function handleReorder() {
    if (!items.length || !order) return;
    let totalQty = 0;
    items.forEach((it) => {
      const q = Math.max(1, Number(it.quantity ?? it.qty ?? 1));
      totalQty += q;
      add(
        {
          id: it.partId ?? it.productId,
          name: it.partName ?? it.name ?? "Item",
          price: Number(it.unitPrice ?? it.price ?? 0),
          sku: it.sku || null,
        },
        q
      );
    });
    toast.success(t("toasts.reordered", { count: totalQty, id: order.id }));
    navigate("/cart");
  }

  if (loading) {
    return (
      <div className="vstack gap-3">
        <div className="skeleton skeleton-text lg" style={{ width: 200 }} />
        <div className="skeleton" style={{ height: 84, borderRadius: 12 }} />
        <div className="skeleton" style={{ height: 220, borderRadius: 12 }} />
      </div>
    );
  }

  if (err) return <Alert variant="danger">{err}</Alert>;
  if (!order) return null;

  const progressPct =
    statusMeta.stepIndex >= 0
      ? (statusMeta.stepIndex / (ORDER_STEPS.length - 1)) * 100
      : 0;

  return (
    <div className="vstack gap-4 invoice-root">
      {/* Branded Invoice Header (print only) */}
      <div className="print-only invoice-print-header pb-3 mb-2 border-bottom">
        <div className="d-flex justify-content-between align-items-start">
          <div>
            <div className="d-inline-flex align-items-center gap-2 mb-1">
              <BsStarFill size={18} />
              <span className="fs-4 fw-bold">Silver Star Parts</span>
            </div>
            <div className="small">Technical University of Sofia, Sofia, Bulgaria</div>
            <div className="small">support@silverstarparts.com · +359 2 800 0000 (Demo)</div>
          </div>
          <div className="text-end">
            <div className="fs-3 fw-bold" style={{ letterSpacing: "0.08em" }}>
              {t("account.invoiceTitle")}
            </div>
            <div className="fw-semibold">{t("account.orderNumber", { id: order.id })}</div>
            <div className="small">
              {t("account.invoiceDate")}: {formatDateShort(order.createdAt, lang)}
            </div>
          </div>
        </div>
      </div>

      {/* Payment alerts (screen only) */}
      {paymentQuery === "success" && (
        <Alert variant="success" className="d-flex align-items-center gap-2 mb-0 no-print">
          <BsCheckCircleFill className="flex-shrink-0" />
          <span>{t("account.paymentSuccessAlert")}</span>
        </Alert>
      )}
      {paymentQuery === "cancelled" && (
        <Alert variant="warning" className="mb-0 no-print">
          {t("account.paymentCancelledAlert")}
        </Alert>
      )}
      {paymentWarning && (
        <Alert variant="warning" className="mb-0 no-print">
          {paymentWarning}
        </Alert>
      )}

      {/* Screen Header */}
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 no-print">
        <div>
          <div className="section-eyebrow">{t("account.orderDetailsEyebrow")}</div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <h1 className="h3 fw-bold mb-0">{t("account.orderNumber", { id: order.id })}</h1>
            <Badge bg={statusMeta.tone} pill className="fw-semibold">
              {statusMeta.label}
            </Badge>
          </div>
          <div className="text-muted small mt-1">
            {t("account.placedOn", { date: formatDate(order.createdAt, lang) })}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2">
          {canRequestReturn && (
            <Button
              type="button"
              variant="outline-warning"
              size="sm"
              className="rounded-pill px-3 d-inline-flex align-items-center gap-2"
              onClick={() => {
                setReturnErr("");
                setShowReturnModal(true);
              }}
            >
              <BsArrowReturnLeft size={14} /> {t("returns.requestBtn")}
            </Button>
          )}
          <Button
            type="button"
            variant="outline-primary"
            size="sm"
            className="rounded-pill px-3 d-inline-flex align-items-center gap-2"
            onClick={handleReorder}
          >
            <BsCartPlus size={14} /> {t("account.reorder")}
          </Button>
          <Button
            variant="primary"
            size="sm"
            className="btn-brand rounded-pill px-3 d-inline-flex align-items-center gap-2"
            onClick={() => window.print()}
          >
            <BsPrinter size={14} /> {t("account.printInvoice")}
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
            onClick={() => navigate("/account/orders")}
          >
            <BsArrowLeft size={14} /> {t("account.allOrders")}
          </Button>
        </div>
      </div>

      {/* Existing Return / RMA Status Box (screen only) */}
      {existingReturn && (() => {
        const rm = getReturnStatusMeta(existingReturn.status);
        return (
          <div className="p-3 rounded-3 border bg-light no-print">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-1">
              <div className="d-inline-flex align-items-center gap-2 fw-bold">
                <BsArrowReturnLeft className="text-primary" />
                <span>{t("returns.existingTitle")}</span>
              </div>
              <Badge bg={rm.bg} text={rm.text} pill className="fw-semibold">
                {rm.label}
              </Badge>
            </div>
            <div className="small text-secondary">
              <strong>{t("returns.reasonLabel")}:</strong> {existingReturn.reason}
              {existingReturn.details ? ` — ${existingReturn.details}` : ""}
            </div>
            {existingReturn.adminNote && (
              <div className="small mt-2 p-2 rounded border bg-white">
                <strong>{t("returns.adminNote")}:</strong> {existingReturn.adminNote}
              </div>
            )}
          </div>
        );
      })()}

      {/* Status Timeline (screen only) */}
      <div className="p-3 p-md-4 rounded-3 border bg-light no-print">
        {statusMeta.cancelled ? (
          <div className="d-flex align-items-center gap-2 text-danger fw-semibold">
            <BsXCircleFill size={18} />
            <span>{t("account.orderCancelled")}</span>
          </div>
        ) : (
          <div className="order-timeline" aria-label="Order progress timeline">
            <div
              className="order-timeline-progress"
              style={{ width: `calc((100% - 48px) * ${progressPct / 100})` }}
            />
            {ORDER_STEPS.map((step, i) => {
              const isDone = i < statusMeta.stepIndex;
              const isCurrent = i === statusMeta.stepIndex;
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

      {/* Print Meta Grid */}
      <div className="print-only mb-2">
        <Row className="g-3">
          <Col xs={6}>
            <div className="small text-uppercase fw-bold mb-1">{t("account.billTo")}</div>
            {order.customerName && <div className="fw-semibold">{order.customerName}</div>}
            {order.customerEmail && <div className="small">{order.customerEmail}</div>}
            {order.customerPhone && <div className="small">{order.customerPhone}</div>}
            {order.deliveryAddress && <div className="small mt-1">{order.deliveryAddress}</div>}
          </Col>
          <Col xs={6} className="text-end">
            <div className="small">
              <strong>{t("account.status")}:</strong> {statusMeta.label}
            </div>
            {order.paymentMethod && (
              <div className="small">
                <strong>{t("account.paymentMethod")}:</strong> {order.paymentMethod}
              </div>
            )}
            {order.shippingMethod && (
              <div className="small">
                <strong>{t("account.shippingMethod")}:</strong> {order.shippingMethod}
              </div>
            )}
          </Col>
        </Row>
      </div>

      <Row className="g-4 invoice-body-row">
        {/* Items */}
        <Col lg={8} className="invoice-items-col">
          <div className="border rounded-3 overflow-hidden invoice-table-wrap">
            <div className="px-3 py-2 bg-light border-bottom fw-bold small text-uppercase" style={{ letterSpacing: "0.05em" }}>
              {t("account.itemsHeading", { count: items.length })}
            </div>
            <Table responsive hover className="align-middle mb-0 invoice-table">
              <thead className="small text-muted">
                <tr>
                  <th className="ps-3">{t("account.colProduct")}</th>
                  <th className="text-end" style={{ width: 110 }}>{t("account.colUnit")}</th>
                  <th className="text-end" style={{ width: 70 }}>{t("account.colQty")}</th>
                  <th className="text-end pe-3" style={{ width: 120 }}>{t("account.colTotal")}</th>
                </tr>
              </thead>
              <tbody>
                {items.map((it, i) => {
                  const name = it.partName ?? it.name ?? "Item";
                  const pid = it.partId ?? it.productId;
                  const price = Number(it.unitPrice ?? it.price ?? 0);
                  const qty = Number(it.quantity ?? it.qty ?? 1);
                  const line = Number(it.lineTotal ?? price * qty);
                  return (
                    <tr key={pid ?? i}>
                      <td className="ps-3">
                        {pid ? (
                          <Link to={`/products/${pid}`} className="fw-semibold text-dark invoice-link">
                            {name}
                          </Link>
                        ) : (
                          <span className="fw-semibold">{name}</span>
                        )}
                        {it.sku && (
                          <div className="text-muted small">
                            {t("common.sku")}: {it.sku}
                          </div>
                        )}
                      </td>
                      <td className="text-end tabular-nums">{formatMoney(price, lang)}</td>
                      <td className="text-end tabular-nums">{qty}</td>
                      <td className="text-end pe-3 fw-semibold tabular-nums">
                        {formatMoney(line, lang)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </Col>

        {/* Summary & Delivery Info */}
        <Col lg={4} className="vstack gap-3 invoice-summary-col">
          <div className="p-3 rounded-3 border bg-light invoice-totals-box">
            <h2 className="h6 fw-bold mb-3">{t("checkout.summaryTitle")}</h2>
            <div className="vstack gap-2 small">
              <div className="d-flex justify-content-between">
                <span className="text-muted">{t("account.subtotal")}</span>
                <span className="tabular-nums">{formatMoney(totals.subtotal, lang)}</span>
              </div>
              {totals.tax > 0 && (
                <div className="d-flex justify-content-between">
                  <span className="text-muted">{t("account.tax")}</span>
                  <span className="tabular-nums">{formatMoney(totals.tax, lang)}</span>
                </div>
              )}
              <div className="d-flex justify-content-between">
                <span className="text-muted">{t("account.shipping")}</span>
                <span className="tabular-nums">{formatMoney(totals.shipping, lang)}</span>
              </div>
            </div>
            <hr className="my-2" />
            <div className="d-flex justify-content-between align-items-baseline fw-bold">
              <span>{t("account.total")}</span>
              <span className="h5 mb-0 tabular-nums">{formatMoney(totals.total, lang)}</span>
            </div>
          </div>

          {(order.deliveryAddress || order.customerName || order.paymentMethod) && (
            <div className="p-3 rounded-3 border bg-white small vstack gap-2 no-print">
              {order.paymentMethod && (
                <div className="d-flex align-items-start gap-2">
                  <BsCreditCard2Front className="text-primary mt-1 flex-shrink-0" />
                  <div>
                    <div className="fw-semibold text-dark">{t("account.paymentMethod")}</div>
                    <div className="text-muted">{order.paymentMethod}</div>
                  </div>
                </div>
              )}
              {order.customerName && (
                <div className="d-flex align-items-start gap-2">
                  <BsPerson className="text-primary mt-1 flex-shrink-0" />
                  <div>
                    <div className="fw-semibold text-dark">{order.customerName}</div>
                    {order.customerEmail && <div className="text-muted">{order.customerEmail}</div>}
                    {order.customerPhone && <div className="text-muted">{order.customerPhone}</div>}
                  </div>
                </div>
              )}
              {order.deliveryAddress && (
                <div className="d-flex align-items-start gap-2">
                  <BsGeoAlt className="text-primary mt-1 flex-shrink-0" />
                  <div>
                    <div className="fw-semibold text-dark">{t("account.deliveryAddress")}</div>
                    <div className="text-muted">{order.deliveryAddress}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </Col>
      </Row>

      {/* Branded Invoice Footer (print only) */}
      <div className="print-only pt-4 mt-4 border-top text-center small text-muted">
        {t("account.invoiceFooter")}
      </div>

      {/* Return / RMA Request Modal */}
      <Modal show={showReturnModal} onHide={() => setShowReturnModal(false)} centered>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-inline-flex align-items-center gap-2">
            <BsArrowReturnLeft className="text-primary" />
            {t("returns.modalTitle")}
          </Modal.Title>
        </Modal.Header>
        <Form onSubmit={handleSubmitReturn}>
          <Modal.Body>
            {returnErr && <Alert variant="danger" className="py-2 small">{returnErr}</Alert>}
            <Form.Group className="mb-3" controlId="rmaReason">
              <Form.Label>{t("returns.reasonLabel")}</Form.Label>
              <Form.Select
                value={returnReason}
                onChange={(e) => setReturnReason(e.target.value)}
              >
                <option value="Wrong Part">{t("returns.reasons.wrongPart")}</option>
                <option value="Damaged in Transit">{t("returns.reasons.damaged")}</option>
                <option value="No Longer Needed">{t("returns.reasons.notNeeded")}</option>
                <option value="Quality Issue">{t("returns.reasons.quality")}</option>
                <option value="Other">{t("returns.reasons.other")}</option>
              </Form.Select>
            </Form.Group>
            <Form.Group controlId="rmaDetails">
              <Form.Label>{t("returns.detailsLabel")}</Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                value={returnDetails}
                onChange={(e) => setReturnDetails(e.target.value)}
                placeholder={t("returns.detailsPlaceholder")}
                maxLength={1000}
              />
            </Form.Group>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="outline-secondary" onClick={() => setShowReturnModal(false)} disabled={submittingReturn}>
              {t("common.cancel")}
            </Button>
            <Button type="submit" className="btn-brand" disabled={submittingReturn}>
              {submittingReturn ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                  {t("returns.submitting")}
                </>
              ) : (
                t("returns.submit")
              )}
            </Button>
          </Modal.Footer>
        </Form>
      </Modal>
    </div>
  );
}
