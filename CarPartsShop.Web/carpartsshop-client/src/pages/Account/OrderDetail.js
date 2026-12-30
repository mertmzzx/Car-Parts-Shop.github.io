import { useEffect, useState, useMemo } from "react";
import { Link, useNavigate, useParams, useLocation } from "react-router-dom";
import { Alert, Badge, Table, Button, Row, Col } from "react-bootstrap";
import {
  BsArrowLeft,
  BsCheck2,
  BsXCircleFill,
  BsGeoAlt,
  BsPerson,
} from "react-icons/bs";
import { getOrderById } from "../../services/orderService";
import {
  formatMoney,
  formatDate,
  getStatusMeta,
  ORDER_STEPS,
} from "../../utilities/format";

export default function OrderDetail() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const initialOrder =
    location.state?.order && String(location.state.order.id) === String(id)
      ? location.state.order
      : null;

  const [order, setOrder] = useState(initialOrder);
  const [loading, setLoading] = useState(!initialOrder);
  const [err, setErr] = useState("");

  useEffect(() => {
    let ignore = false;
    const stateOrder =
      location.state?.order && String(location.state.order.id) === String(id)
        ? location.state.order
        : null;

    if (stateOrder) {
      setOrder(stateOrder);
      setLoading(false);
      setErr("");
      return;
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
        if (!ignore) setErr("Failed to load order details.");
      } finally {
        if (!ignore) setLoading(false);
      }
    })();

    return () => {
      ignore = true;
    };
  }, [id, location.state, navigate]);

  const items = useMemo(() => order?.items ?? [], [order]);
  const statusMeta = useMemo(() => getStatusMeta(order?.status), [order?.status]);

  const totals = useMemo(() => {
    const subtotal = Number(order?.subtotal ?? 0);
    const total = Number(order?.total ?? 0);
    const tax = Number(order?.tax ?? 0);
    const shipping = Math.max(0, total - subtotal - tax);
    return { subtotal, tax, shipping, total };
  }, [order]);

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
    <div className="vstack gap-4">
      {/* Header */}
      <div className="d-flex flex-wrap align-items-start justify-content-between gap-2">
        <div>
          <div className="section-eyebrow">Order details</div>
          <div className="d-flex flex-wrap align-items-center gap-2">
            <h1 className="h3 fw-bold mb-0">Order #{order.id}</h1>
            <Badge bg={statusMeta.tone} pill className="fw-semibold">
              {statusMeta.label}
            </Badge>
          </div>
          <div className="text-muted small mt-1">
            Placed on {formatDate(order.createdAt)}
          </div>
        </div>
        <Button
          variant="outline-secondary"
          size="sm"
          className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
          onClick={() => navigate("/account/orders")}
        >
          <BsArrowLeft size={14} /> All Orders
        </Button>
      </div>

      {/* Status Timeline */}
      <div className="p-3 p-md-4 rounded-3 border bg-light">
        {statusMeta.cancelled ? (
          <div className="d-flex align-items-center gap-2 text-danger fw-semibold">
            <BsXCircleFill size={18} />
            <span>This order has been cancelled.</span>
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
                  <span className="order-timeline-label">{step.label}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <Row className="g-4">
        {/* Items */}
        <Col lg={8}>
          <div className="border rounded-3 overflow-hidden">
            <div className="px-3 py-2 bg-light border-bottom fw-bold small text-uppercase" style={{ letterSpacing: "0.05em" }}>
              Items ({items.length})
            </div>
            <Table responsive hover className="align-middle mb-0">
              <thead className="small text-muted">
                <tr>
                  <th className="ps-3">Product</th>
                  <th className="text-end" style={{ width: 110 }}>Unit</th>
                  <th className="text-end" style={{ width: 70 }}>Qty</th>
                  <th className="text-end pe-3" style={{ width: 120 }}>Total</th>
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
                          <Link to={`/products/${pid}`} className="fw-semibold text-dark">
                            {name}
                          </Link>
                        ) : (
                          <span className="fw-semibold">{name}</span>
                        )}
                        {it.sku && <div className="text-muted small">SKU: {it.sku}</div>}
                      </td>
                      <td className="text-end tabular-nums">{formatMoney(price)}</td>
                      <td className="text-end tabular-nums">{qty}</td>
                      <td className="text-end pe-3 fw-semibold tabular-nums">
                        {formatMoney(line)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </div>
        </Col>

        {/* Summary & Delivery Info */}
        <Col lg={4} className="vstack gap-3">
          <div className="p-3 rounded-3 border bg-light">
            <h2 className="h6 fw-bold mb-3">Order Summary</h2>
            <div className="vstack gap-2 small">
              <div className="d-flex justify-content-between">
                <span className="text-muted">Subtotal</span>
                <span className="tabular-nums">{formatMoney(totals.subtotal)}</span>
              </div>
              {totals.tax > 0 && (
                <div className="d-flex justify-content-between">
                  <span className="text-muted">Tax</span>
                  <span className="tabular-nums">{formatMoney(totals.tax)}</span>
                </div>
              )}
              <div className="d-flex justify-content-between">
                <span className="text-muted">Shipping</span>
                <span className="tabular-nums">{formatMoney(totals.shipping)}</span>
              </div>
            </div>
            <hr className="my-2" />
            <div className="d-flex justify-content-between align-items-baseline fw-bold">
              <span>Total</span>
              <span className="h5 mb-0 tabular-nums">{formatMoney(totals.total)}</span>
            </div>
          </div>

          {(order.deliveryAddress || order.customerName) && (
            <div className="p-3 rounded-3 border bg-white small vstack gap-2">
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
                    <div className="fw-semibold text-dark">Delivery Address</div>
                    <div className="text-muted">{order.deliveryAddress}</div>
                  </div>
                </div>
              )}
            </div>
          )}
        </Col>
      </Row>
    </div>
  );
}
