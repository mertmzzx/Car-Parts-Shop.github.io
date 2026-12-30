import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Button,
  Dropdown,
  Form,
  InputGroup,
  Modal,
  Pagination,
  Alert,
} from "react-bootstrap";
import {
  FiSearch,
  FiEye,
  FiXCircle,
  FiRefreshCw,
  FiShoppingBag,
  FiMapPin,
  FiMail,
  FiPhone,
  FiUser,
  FiX,
} from "react-icons/fi";
import http from "../api/http";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const STATUS_OPTIONS = ["Pending", "Shipped", "Delivered", "Cancelled"];

function readApiError(err) {
  const r = err?.response;
  if (!r) return err?.message || "Network error";
  if (typeof r.data === "string") return r.data;
  if (r.data?.detail) return r.data.detail;
  if (r.data?.message) return r.data.message;
  if (r.data?.title) return r.data.title;
  try {
    return JSON.stringify(r.data);
  } catch {
    return `HTTP ${r.status}`;
  }
}

function getStatusPillClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "pending") return "adm-pill adm-pill-pending";
  if (k === "shipped") return "adm-pill adm-pill-shipped";
  if (k === "delivered") return "adm-pill adm-pill-delivered";
  if (k === "cancelled" || k === "canceled") return "adm-pill adm-pill-cancelled";
  return "adm-pill adm-pill-neutral";
}

function formatMoney(n) {
  return Number(n || 0).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function Orders() {
  const { toasts, notify, dismiss } = useToasts();

  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedOrder, setSelectedOrder] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/orders", {
        params: {
          page,
          pageSize,
          customerName: debouncedSearch || undefined,
        },
      });

      const totalCount = parseInt(res.headers?.["x-total-count"] ?? "0", 10);
      setTotal(Number.isNaN(totalCount) ? 0 : totalCount);

      const data = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
      const mapped = data.map((o) => {
        const c = o.customer || {};
        const fullName = [o.customerFirstName ?? c.firstName, o.customerLastName ?? c.lastName]
          .filter(Boolean)
          .join(" ")
          .trim();
        const customerName = o.customerName ?? (fullName || c.name || "");
        const customerEmail = o.customerEmail ?? c.email ?? "";
        const customerPhone = o.customerPhone ?? c.phone ?? c.phoneNumber ?? "";
        const deliveryAddress =
          o.deliveryAddress ??
          o.shippingAddress ??
          [
            o.addressLine1 ?? c.addressLine1,
            o.addressLine2 ?? c.addressLine2,
            [o.city ?? c.city, o.state ?? c.state].filter(Boolean).join(", "),
            o.postalCode ?? c.postalCode,
            o.country ?? c.country,
          ]
            .filter(Boolean)
            .join(" • ");

        return {
          id: o.id,
          customerId: o.customerId,
          createdAt: o.createdAt,
          status: o.status || "Pending",
          subtotal: Number(o.subtotal ?? 0),
          tax: Number(o.tax ?? 0),
          total: Number(o.total ?? 0),
          customerName: customerName || "—",
          customerEmail: customerEmail || "—",
          customerPhone: customerPhone || "—",
          deliveryAddress: deliveryAddress || "—",
          items: (o.items || []).map((i) => ({
            partId: i.partId,
            partName: i.partName,
            sku: i.sku,
            quantity: Number(i.quantity ?? 0),
            unitPrice: Number(i.unitPrice ?? 0),
            lineTotal: Number(i.lineTotal ?? Number(i.unitPrice ?? 0) * Number(i.quantity ?? 0)),
          })),
        };
      });

      setOrders(mapped);
    } catch (err) {
      setError(`Failed to load orders: ${readApiError(err)}`);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);

  const filteredOrders = useMemo(() => {
    if (statusFilter === "All") return orders;
    return orders.filter(
      (o) => String(o.status).toLowerCase() === statusFilter.toLowerCase()
    );
  }, [orders, statusFilter]);

  const canChangeStatus = (status) => {
    const k = String(status).toLowerCase();
    return k !== "cancelled" && k !== "delivered";
  };

  const canCancel = (status) => {
    const k = String(status).toLowerCase();
    return k !== "cancelled" && k !== "shipped" && k !== "delivered";
  };

  const handleStatusChange = async (orderId, newStatus) => {
    if (!newStatus) return;
    const prevOrders = orders;
    setOrders((list) =>
      list.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o))
    );
    if (selectedOrder?.id === orderId) {
      setSelectedOrder((o) => (o ? { ...o, status: newStatus } : null));
    }

    try {
      await http.patch(`/api/orders/${orderId}/status`, { status: newStatus });
      notify(`Order #${orderId} updated to ${newStatus}.`, "success");
    } catch (err) {
      setOrders(prevOrders);
      const original = prevOrders.find((o) => o.id === orderId);
      if (selectedOrder?.id === orderId && original) {
        setSelectedOrder(original);
      }
      notify(`Failed to update status: ${readApiError(err)}`, "error");
    }
  };

  const confirmCancelOrder = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await http.delete(`/api/orders/${cancelTarget.id}`);
      setOrders((list) =>
        list.map((o) => (o.id === cancelTarget.id ? { ...o, status: "Cancelled" } : o))
      );
      if (selectedOrder?.id === cancelTarget.id) {
        setSelectedOrder((o) => (o ? { ...o, status: "Cancelled" } : null));
      }
      notify(`Order #${cancelTarget.id} has been cancelled.`, "success");
      setCancelTarget(null);
    } catch (err) {
      notify(`Failed to cancel order: ${readApiError(err)}`, "error");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">Orders</h1>
          <p className="adm-page-subtitle">
            Track customer orders, inspect line items, and manage fulfillment status.
          </p>
        </div>
        <Button
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-2 bg-white"
          onClick={loadOrders}
          disabled={loading}
        >
          <FiRefreshCw size={14} aria-hidden="true" />
          <span>Refresh</span>
        </Button>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label="Filter orders by status">
            {["All", ...STATUS_OPTIONS].map((s) => (
              <button
                key={s}
                type="button"
                className={`adm-filter-chip${statusFilter === s ? " is-active" : ""}`}
                onClick={() => setStatusFilter(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 290 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder="Search customer name…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search orders by customer name"
            />
            {search && (
              <Button
                variant="outline-secondary"
                onClick={() => setSearch("")}
                aria-label="Clear search"
              >
                <FiX size={15} />
              </Button>
            )}
          </InputGroup>
        </div>

        {/* Table */}
        <div className="table-responsive">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Status</th>
                <th className="text-center">Items</th>
                <th className="text-end">Total</th>
                <th>Placed</th>
                <th className="text-end" style={{ minWidth: 210 }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td><span className="adm-skeleton" style={{ width: 56, height: 18 }} /></td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 130, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: 160, height: 12 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 82, height: 24, borderRadius: 999 }} /></td>
                    <td className="text-center"><span className="adm-skeleton" style={{ width: 32, height: 18 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 68, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 120, height: 16 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 150, height: 28 }} /></td>
                  </tr>
                ))
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon"><FiShoppingBag /></div>
                      <div className="adm-empty-title">No orders found</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "All"
                          ? `No ${statusFilter.toLowerCase()} orders on this page. Try switching the filter or page.`
                          : debouncedSearch
                          ? `No orders matched "${debouncedSearch}".`
                          : "Orders placed in the storefront will appear here."}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  const itemCount = order.items.reduce((sum, i) => sum + i.quantity, 0);
                  const editable = canChangeStatus(order.status);
                  const cancellable = canCancel(order.status);

                  return (
                    <tr
                      key={order.id}
                      className="adm-row-clickable"
                      onClick={() => setSelectedOrder(order)}
                    >
                      <td>
                        <span className="adm-code-chip">#{order.id}</span>
                      </td>
                      <td>
                        <div className="fw-semibold">{order.customerName}</div>
                        <div className="small text-muted">{order.customerEmail}</div>
                      </td>
                      <td>
                        <span className={getStatusPillClass(order.status)}>
                          <span className="adm-pill-dot" />
                          {order.status}
                        </span>
                      </td>
                      <td className="text-center tabular-nums">
                        <span className="adm-pill adm-pill-neutral">{itemCount}</span>
                      </td>
                      <td className="text-end fw-bold tabular-nums">
                        ${formatMoney(order.total)}
                      </td>
                      <td className="text-muted small text-nowrap">
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleString(undefined, {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })
                          : "—"}
                      </td>
                      <td className="text-end" onClick={(e) => e.stopPropagation()}>
                        <div className="d-inline-flex align-items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline-secondary"
                            title="View details"
                            aria-label={`View order ${order.id} details`}
                            onClick={() => setSelectedOrder(order)}
                          >
                            <FiEye size={14} />
                          </Button>

                          <Dropdown
                            align="end"
                            onSelect={(status) => handleStatusChange(order.id, status)}
                          >
                            <Dropdown.Toggle
                              size="sm"
                              variant="outline-primary"
                              id={`status-${order.id}`}
                              disabled={!editable}
                              title={
                                editable
                                  ? "Update order status"
                                  : `${order.status} orders cannot change status`
                              }
                            >
                              Status
                            </Dropdown.Toggle>
                            <Dropdown.Menu>
                              {STATUS_OPTIONS.map((s) => (
                                <Dropdown.Item
                                  key={s}
                                  eventKey={s}
                                  active={order.status === s}
                                  disabled={s === "Cancelled" && !cancellable}
                                >
                                  {s}
                                </Dropdown.Item>
                              ))}
                            </Dropdown.Menu>
                          </Dropdown>

                          <Button
                            size="sm"
                            variant="outline-danger"
                            disabled={!cancellable}
                            title={
                              cancellable
                                ? "Cancel order & restock items"
                                : "Shipped, delivered, or cancelled orders cannot be cancelled"
                            }
                            aria-label={`Cancel order ${order.id}`}
                            onClick={() => setCancelTarget(order)}
                          >
                            <FiXCircle size={14} />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Pagination */}
        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            Showing <strong>{firstItem}</strong>–<strong>{lastItem}</strong> of{" "}
            <strong>{total}</strong> orders
            {statusFilter !== "All" && (
              <span className="ms-1">({filteredOrders.length} {statusFilter.toLowerCase()} on this page)</span>
            )}
          </small>

          <Pagination className="mb-0" size="sm">
            <Pagination.First disabled={page === 1} onClick={() => setPage(1)} />
            <Pagination.Prev
              disabled={page === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            />
            <Pagination.Item active>{page}</Pagination.Item>
            <Pagination.Next
              disabled={page === totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            />
            <Pagination.Last
              disabled={page === totalPages}
              onClick={() => setPage(totalPages)}
            />
          </Pagination>
        </div>
      </div>

      {/* Order Detail Modal */}
      <Modal
        show={!!selectedOrder}
        onHide={() => setSelectedOrder(null)}
        size="lg"
        centered
      >
        {selectedOrder && (
          <>
            <Modal.Header closeButton>
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <Modal.Title>Order #{selectedOrder.id}</Modal.Title>
                <span className={getStatusPillClass(selectedOrder.status)}>
                  <span className="adm-pill-dot" />
                  {selectedOrder.status}
                </span>
              </div>
            </Modal.Header>

            <Modal.Body>
              <div className="adm-detail-grid mb-4">
                <div className="adm-detail-box">
                  <div className="adm-detail-label d-flex align-items-center gap-1">
                    <FiUser size={12} /> Customer
                  </div>
                  <div className="adm-detail-value fw-semibold">
                    {selectedOrder.customerName}
                  </div>
                  <div className="small text-muted mt-1 d-flex align-items-center gap-1">
                    <FiMail size={12} /> {selectedOrder.customerEmail}
                  </div>
                  <div className="small text-muted mt-1 d-flex align-items-center gap-1">
                    <FiPhone size={12} /> {selectedOrder.customerPhone}
                  </div>
                </div>

                <div className="adm-detail-box">
                  <div className="adm-detail-label d-flex align-items-center gap-1">
                    <FiMapPin size={12} /> Delivery Address
                  </div>
                  <div className="adm-detail-value">{selectedOrder.deliveryAddress}</div>
                  <div className="small text-muted mt-2">
                    Customer ID: <span className="adm-code-chip">#{selectedOrder.customerId}</span>
                  </div>
                </div>
              </div>

              <div className="adm-card">
                <div className="adm-card-header py-2">
                  <span className="fw-semibold small text-uppercase text-muted">
                    Order Items ({selectedOrder.items.length})
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>Part</th>
                        <th>SKU</th>
                        <th className="text-center">Qty</th>
                        <th className="text-end">Unit Price</th>
                        <th className="text-end">Line Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items.map((item, idx) => (
                        <tr key={`${item.partId ?? item.sku}-${idx}`}>
                          <td className="fw-medium">{item.partName}</td>
                          <td>
                            <span className="adm-code-chip">{item.sku}</span>
                          </td>
                          <td className="text-center tabular-nums">{item.quantity}</td>
                          <td className="text-end tabular-nums">
                            ${formatMoney(item.unitPrice)}
                          </td>
                          <td className="text-end fw-semibold tabular-nums">
                            ${formatMoney(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="adm-card-footer d-flex justify-content-end">
                  <div style={{ minWidth: 230 }} className="d-flex flex-column gap-1 small">
                    {selectedOrder.subtotal > 0 && (
                      <div className="d-flex justify-content-between text-muted">
                        <span>Subtotal</span>
                        <span className="tabular-nums">${formatMoney(selectedOrder.subtotal)}</span>
                      </div>
                    )}
                    {selectedOrder.tax > 0 && (
                      <div className="d-flex justify-content-between text-muted">
                        <span>Tax</span>
                        <span className="tabular-nums">${formatMoney(selectedOrder.tax)}</span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between fw-bold fs-6 pt-1 border-top">
                      <span>Total</span>
                      <span className="tabular-nums">${formatMoney(selectedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </Modal.Body>

            <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2">
                {canChangeStatus(selectedOrder.status) && (
                  <Dropdown
                    onSelect={(status) => handleStatusChange(selectedOrder.id, status)}
                  >
                    <Dropdown.Toggle size="sm" variant="outline-primary">
                      Update Status
                    </Dropdown.Toggle>
                    <Dropdown.Menu>
                      {STATUS_OPTIONS.map((s) => (
                        <Dropdown.Item
                          key={s}
                          eventKey={s}
                          active={selectedOrder.status === s}
                          disabled={s === "Cancelled" && !canCancel(selectedOrder.status)}
                        >
                          {s}
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Menu>
                  </Dropdown>
                )}

                {canCancel(selectedOrder.status) && (
                  <Button
                    size="sm"
                    variant="outline-danger"
                    onClick={() => setCancelTarget(selectedOrder)}
                  >
                    Cancel Order
                  </Button>
                )}
              </div>

              <Button variant="secondary" size="sm" onClick={() => setSelectedOrder(null)}>
                Close
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>

      {/* Confirm Cancel Modal */}
      <ConfirmModal
        show={!!cancelTarget}
        title="Cancel order"
        message={
          cancelTarget
            ? `Are you sure you want to cancel Order #${cancelTarget.id}? Items will be restocked automatically and this cannot be undone.`
            : ""
        }
        confirmLabel="Yes, Cancel Order"
        variant="danger"
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelOrder}
      />
    </div>
  );
}
