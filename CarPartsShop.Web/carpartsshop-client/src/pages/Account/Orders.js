import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Col, Form, Row } from "react-bootstrap";
import { Link, useLocation } from "react-router-dom";
import { BsArrowClockwise, BsBoxSeam, BsCheckCircleFill, BsArrowRight } from "react-icons/bs";
import { getMyOrders } from "../../services/orderService";
import { formatMoney, formatDate, getStatusMeta } from "../../utilities/format";

export default function Orders() {
  const location = useLocation();
  const placedOrderId = location.state?.placedOrderId;
  const flashMsg = location.state?.msg;

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("newest");

  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const data = await getMyOrders();
      setOrders(data);
    } catch (e) {
      console.error("Orders load error:", e);
      setErr("Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const availableStatuses = useMemo(() => {
    const set = new Set((orders || []).map((o) => (o.status || "").trim()).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [orders]);

  const view = useMemo(() => {
    let arr = [...orders];
    if (statusFilter !== "all") {
      arr = arr.filter(
        (o) => (o.status || "").trim().toLowerCase() === statusFilter.toLowerCase()
      );
    }
    switch (sort) {
      case "oldest":
        arr.sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
        break;
      case "total-desc":
        arr.sort((a, b) => b.total - a.total);
        break;
      case "total-asc":
        arr.sort((a, b) => a.total - b.total);
        break;
      case "newest":
      default:
        arr.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        break;
    }
    return arr;
  }, [orders, statusFilter, sort]);

  return (
    <div className="vstack gap-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2">
        <div>
          <div className="section-eyebrow">Purchase History</div>
          <h1 className="h3 fw-bold mb-0">My Orders</h1>
        </div>
        <Button
          variant="outline-secondary"
          size="sm"
          className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
          onClick={load}
          disabled={loading}
        >
          <BsArrowClockwise size={15} /> Refresh
        </Button>
      </div>

      {placedOrderId && (
        <Alert variant="success" className="d-flex align-items-center gap-2 mb-0">
          <BsCheckCircleFill size={18} className="flex-shrink-0" />
          <span>
            Order <strong>#{placedOrderId}</strong> has been placed successfully! We’ll keep you
            updated as it progresses.
          </span>
        </Alert>
      )}

      {flashMsg && <Alert variant="info" className="mb-0">{flashMsg}</Alert>}

      {/* Filters */}
      <Row className="g-2 align-items-end">
        <Col xs={12} sm={6} md={4}>
          <Form.Label className="small">Status</Form.Label>
          <Form.Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            {availableStatuses.map((s) => (
              <option key={s} value={s}>
                {s === "all" ? "All statuses" : s}
              </option>
            ))}
          </Form.Select>
        </Col>
        <Col xs={12} sm={6} md={4}>
          <Form.Label className="small">Sort by</Form.Label>
          <Form.Select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="total-desc">Highest total</option>
            <option value="total-asc">Lowest total</option>
          </Form.Select>
        </Col>
      </Row>

      {/* Loading skeletons */}
      {loading && (
        <div className="vstack gap-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton" style={{ height: 92, borderRadius: 12 }} />
          ))}
        </div>
      )}

      {err && !loading && <Alert variant="danger">{err}</Alert>}

      {!loading && !err && view.length === 0 && (
        <div className="empty-state">
          <div className="empty-state-icon">
            <BsBoxSeam size={26} />
          </div>
          <h2 className="h5 fw-bold mb-1">
            {orders.length === 0 ? "No orders yet" : "No orders match this filter"}
          </h2>
          <p className="text-muted small mb-3">
            {orders.length === 0
              ? "Once you place an order, you can track its status and details here."
              : "Try selecting a different status filter."}
          </p>
          {orders.length === 0 ? (
            <Button as={Link} to="/products" className="btn-brand px-4">
              Browse Catalog
            </Button>
          ) : (
            <Button variant="outline-primary" size="sm" onClick={() => setStatusFilter("all")}>
              Show all orders
            </Button>
          )}
        </div>
      )}

      {/* Orders list */}
      {!loading && !err && view.length > 0 && (
        <div className="vstack gap-3">
          {view.map((o) => {
            const meta = getStatusMeta(o.status);
            const itemCount = (o.items || []).reduce((s, it) => s + (it.quantity || 0), 0);

            return (
              <div
                key={o.id}
                className="order-card d-flex flex-column flex-sm-row justify-content-between align-items-sm-center gap-3"
              >
                <div>
                  <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                    <span className="fw-bold fs-6">Order #{o.id}</span>
                    <Badge bg={meta.tone} pill className="fw-semibold">
                      {meta.label}
                    </Badge>
                  </div>
                  <div className="text-muted small">
                    Placed {formatDate(o.createdAt)}
                  </div>
                  <div className="text-muted small">
                    {itemCount} {itemCount === 1 ? "item" : "items"}
                  </div>
                </div>

                <div className="d-flex d-sm-block align-items-center justify-content-between text-sm-end">
                  <div className="h5 fw-bold mb-0 mb-sm-2 tabular-nums">
                    {formatMoney(o.total)}
                  </div>
                  <Button
                    as={Link}
                    to={`/account/orders/${o.id}`}
                    state={{ order: o }}
                    size="sm"
                    className="btn-brand rounded-pill px-3"
                  >
                    View details <BsArrowRight className="ms-1" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
