import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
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
  FiPrinter,
  FiStar,
  FiDownload,
  FiCopy,
  FiLink,
  FiTag,
  FiCheck,
} from "react-icons/fi";
import http from "../api/http";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const STATUS_OPTIONS = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"];

function formatStatusLabel(status, t) {
  const raw = String(status || "Unknown");
  const key = `status.${raw}`;
  const translated = t(key);
  if (translated && translated !== key) return translated;
  const lowerKey = `status.${raw.toLowerCase()}`;
  const lowerTranslated = t(lowerKey);
  if (lowerTranslated && lowerTranslated !== lowerKey) return lowerTranslated;
  return raw;
}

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
  if (k === "processing") return "adm-pill adm-pill-primary";
  if (k === "shipped") return "adm-pill adm-pill-shipped";
  if (k === "delivered") return "adm-pill adm-pill-delivered";
  if (k === "cancelled" || k === "canceled") return "adm-pill adm-pill-cancelled";
  return "adm-pill adm-pill-neutral";
}

const STEPPER_STEPS = ["Pending", "Processing", "Shipped", "Delivered"];

function OrderStatusStepper({ status, t }) {
  const norm = String(status || "").toLowerCase();
  const isCancelled = norm === "cancelled" || norm === "canceled";

  if (isCancelled) {
    return (
      <div className="adm-stepper-cancelled mb-4" role="status">
        <FiXCircle size={17} aria-hidden="true" />
        <span>{t("orders.stepper.cancelledNotice")}</span>
      </div>
    );
  }

  let activeIdx = 0;
  if (norm === "processing") activeIdx = 1;
  else if (norm === "shipped") activeIdx = 2;
  else if (norm === "delivered") activeIdx = 3;

  return (
    <div className="adm-stepper mb-4" role="list" aria-label={t("orders.stepper.label")}>
      {STEPPER_STEPS.map((step, idx) => {
        const done = idx < activeIdx || (norm === "delivered" && idx === 3);
        const current = idx === activeIdx && norm !== "delivered";
        return (
          <div
            key={step}
            role="listitem"
            className={`adm-step${done ? " is-done" : ""}${current ? " is-current" : ""}`}
          >
            {idx > 0 && <span className="adm-step-line" aria-hidden="true" />}
            <span className="adm-step-node" aria-hidden="true">
              {done ? <FiCheck size={13} /> : idx + 1}
            </span>
            <span className="adm-step-label">{t(`orders.stepper.${step}`)}</span>
          </div>
        );
      })}
    </div>
  );
}

function PrintableInvoice({ order, formatCurrency, locale, t }) {
  if (!order || typeof document === "undefined") return null;

  const orderDateText = order.createdAt
    ? new Date(order.createdAt).toLocaleString(locale, {
        year: "numeric",
        month: "long",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

  const printedAtText = new Date().toLocaleString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return createPortal(
    <div className="adm-print-invoice" aria-hidden="true">
      <div className="inv-header">
        <div className="inv-brand">
          <div className="inv-brand-mark">
            <FiStar />
          </div>
          <div>
            <div className="inv-brand-name">{t("brand.name")}</div>
            <div className="inv-brand-sub">{t("brand.console")}</div>
          </div>
        </div>

        <div className="inv-meta-right">
          <div className="inv-doc-title">{t("orders.invoice.title")}</div>
          <div className="inv-meta-line">
            <span>{t("orders.invoice.invoiceNumber")}:</span>{" "}
            <strong>#{order.id}</strong>
          </div>
          <div className="inv-meta-line">
            <span>{t("orders.invoice.orderDate")}:</span>{" "}
            <strong>{orderDateText}</strong>
          </div>
          <div className="inv-meta-line">
            <span>{t("orders.invoice.status")}:</span>{" "}
            <strong>{formatStatusLabel(order.status, t)}</strong>
          </div>
        </div>
      </div>

      <div className="inv-addresses">
        <div className="inv-box">
          <div className="inv-box-label">{t("orders.invoice.billTo")}</div>
          <div className="inv-box-strong">{order.customerName}</div>
          <div>{order.customerEmail}</div>
          <div>{order.customerPhone}</div>
          <div className="inv-box-muted">
            {t("orders.customerIdLabel")} #{order.customerId}
          </div>
        </div>
        <div className="inv-box">
          <div className="inv-box-label">{t("orders.invoice.shipTo")}</div>
          <div>{order.deliveryAddress}</div>
        </div>
      </div>

      <table className="inv-table">
        <thead>
          <tr>
            <th>{t("orders.colPart")}</th>
            <th>{t("orders.colSku")}</th>
            <th className="text-center">{t("orders.colQty")}</th>
            <th className="text-end">{t("orders.colUnitPrice")}</th>
            <th className="text-end">{t("orders.colLineTotal")}</th>
          </tr>
        </thead>
        <tbody>
          {order.items.map((item, idx) => (
            <tr key={`${item.partId ?? item.sku}-${idx}`}>
              <td>{item.partName}</td>
              <td className="inv-mono">{item.sku}</td>
              <td className="text-center">{item.quantity}</td>
              <td className="text-end">{formatCurrency(item.unitPrice)}</td>
              <td className="text-end inv-bold">{formatCurrency(item.lineTotal)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="inv-totals-wrap">
        <div className="inv-totals">
          {order.subtotal > 0 && (
            <div className="inv-total-row">
              <span>{t("common.subtotal")}</span>
              <span>{formatCurrency(order.subtotal)}</span>
            </div>
          )}
          {order.tax > 0 && (
            <div className="inv-total-row">
              <span>{t("common.tax")}</span>
              <span>{formatCurrency(order.tax)}</span>
            </div>
          )}
          {(order.discountAmount > 0 || order.promoCode) && (
            <div className="inv-total-row" style={{ color: "#047857" }}>
              <span>
                {t("orders.promoDiscount")}
                {order.promoCode ? ` (${order.promoCode})` : ""}
              </span>
              <span>-{formatCurrency(order.discountAmount || 0)}</span>
            </div>
          )}
          <div className="inv-total-row inv-grand-total">
            <span>{t("common.total")}</span>
            <span>{formatCurrency(order.total)}</span>
          </div>
        </div>
      </div>

      <div className="inv-footer">
        <div>{t("orders.invoice.footerNote")}</div>
        <div>{t("orders.invoice.generatedOn", { date: printedAtText })}</div>
      </div>
    </div>,
    document.body
  );
}

export default function Orders() {
  const { t, locale, formatCurrency } = useI18n();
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
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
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
          discountAmount: Number(o.discountAmount ?? o.DiscountAmount ?? 0),
          promoCode: o.promoCode ?? o.PromoCode ?? "",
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
      setError(t("orders.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, t]);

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
      notify(
        t("orders.statusUpdated", { id: orderId, status: t(`status.${newStatus}`) }),
        "success"
      );
    } catch (err) {
      setOrders(prevOrders);
      const original = prevOrders.find((o) => o.id === orderId);
      if (selectedOrder?.id === orderId && original) {
        setSelectedOrder(original);
      }
      notify(t("orders.statusUpdateFailed", { error: readApiError(err) }), "error");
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
      notify(t("orders.cancelledSuccess", { id: cancelTarget.id }), "success");
      setCancelTarget(null);
    } catch (err) {
      notify(t("orders.cancelFailed", { error: readApiError(err) }), "error");
    } finally {
      setCancelling(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyText = async (text, toastMsg) => {
    if (!text || text === "—") return;
    try {
      await navigator.clipboard.writeText(String(text));
      notify(toastMsg, "info", 2600);
    } catch {
      notify(toastMsg, "warning", 2600);
    }
  };

  const handleExportCsv = () => {
    if (!filteredOrders.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("orders.colOrderId") },
      { key: "customerName", label: t("orders.colCustomer") },
      { key: "customerEmail", label: t("auth.emailLabel") },
      { key: "customerPhone", label: "Phone" },
      { key: "deliveryAddress", label: t("orders.deliveryAddressLabel") },
      { key: "status", label: t("orders.colStatus"), format: (v) => formatStatusLabel(v, t) },
      {
        key: "items",
        label: t("orders.colItems"),
        format: (items) => (items || []).reduce((sum, i) => sum + Number(i.quantity || 0), 0),
      },
      { key: "subtotal", label: t("common.subtotal"), format: (v) => Number(v || 0).toFixed(2) },
      { key: "tax", label: t("common.tax"), format: (v) => Number(v || 0).toFixed(2) },
      { key: "total", label: `${t("orders.colTotal")} (EUR)`, format: (v) => Number(v || 0).toFixed(2) },
      { key: "createdAt", label: t("orders.colPlaced") },
    ];
    downloadCsv(`orders-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredOrders);
    notify(t("common.exportedCsv", { count: filteredOrders.length }), "success");
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("orders.title")}</h1>
          <p className="adm-page-subtitle">{t("orders.subtitle")}</p>
        </div>
        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredOrders.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadOrders}
            disabled={loading}
          >
            <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
            <span>{t("common.refresh")}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("orders.filterAria")}>
            {["All", ...STATUS_OPTIONS].map((s) => (
              <button
                key={s}
                type="button"
                className={`adm-filter-chip${statusFilter === s ? " is-active" : ""}`}
                onClick={() => setStatusFilter(s)}
              >
                {formatStatusLabel(s, t)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 290 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("orders.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("orders.searchAria")}
            />
            {search && (
              <Button
                variant="outline-secondary"
                onClick={() => setSearch("")}
                aria-label={t("common.clearSearch")}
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
                <th>{t("orders.colOrderId")}</th>
                <th>{t("orders.colCustomer")}</th>
                <th>{t("orders.colStatus")}</th>
                <th className="text-center">{t("orders.colItems")}</th>
                <th className="text-end">{t("orders.colTotal")}</th>
                <th>{t("orders.colPlaced")}</th>
                <th className="text-end" style={{ minWidth: 215 }}>{t("orders.colActions")}</th>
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
                      <div className="adm-empty-title">{t("orders.noOrdersTitle")}</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "All"
                          ? t("orders.noOrdersFilterDesc", { status: t(`status.${statusFilter}`).toLowerCase() })
                          : debouncedSearch
                          ? t("orders.noOrdersSearchDesc", { query: debouncedSearch })
                          : t("orders.noOrdersEmptyDesc")}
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
                          {formatStatusLabel(order.status, t)}
                        </span>
                      </td>
                      <td className="text-center tabular-nums">
                        <span className="adm-pill adm-pill-neutral">{itemCount}</span>
                      </td>
                      <td className="text-end fw-bold tabular-nums">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="text-muted small text-nowrap">
                        {order.createdAt
                          ? new Date(order.createdAt).toLocaleString(locale, {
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
                            title={t("orders.viewDetails")}
                            aria-label={`${t("orders.viewDetails")} #${order.id}`}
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
                                  ? t("orders.updateStatus")
                                  : t("orders.cannotChangeStatus", { status: t(`status.${order.status}`) })
                              }
                            >
                              {t("orders.statusBtn")}
                            </Dropdown.Toggle>
                            <Dropdown.Menu>
                              {STATUS_OPTIONS.map((s) => (
                                <Dropdown.Item
                                  key={s}
                                  eventKey={s}
                                  active={order.status === s}
                                  disabled={s === "Cancelled" && !cancellable}
                                >
                                  {formatStatusLabel(s, t)}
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
                                ? t("orders.cancelOrderTitle")
                                : t("orders.cannotCancelTitle")
                            }
                            aria-label={`${t("orders.cancelOrder")} #${order.id}`}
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
            {t("common.showing")} <strong>{firstItem}</strong>–<strong>{lastItem}</strong>{" "}
            {t("common.of")} <strong>{total}</strong> {t("orders.showingSummary")}
            {statusFilter !== "All" && (
              <span className="ms-1">
                {t("orders.onThisPage", {
                  count: filteredOrders.length,
                  status: t(`status.${statusFilter}`).toLowerCase(),
                })}
              </span>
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
                <Modal.Title>{t("orders.detailOrderTitle", { id: selectedOrder.id })}</Modal.Title>
                <span className={getStatusPillClass(selectedOrder.status)}>
                  <span className="adm-pill-dot" />
                  {formatStatusLabel(selectedOrder.status, t)}
                </span>
              </div>
            </Modal.Header>

            <Modal.Body>
              {/* Visual Status Timeline Stepper */}
              <OrderStatusStepper status={selectedOrder.status} t={t} />

              {/* Quick-Copy Strip */}
              <div className="adm-quick-copy-strip mb-3">
                <button
                  type="button"
                  className="adm-copy-pill"
                  onClick={() =>
                    handleCopyText(
                      `#${selectedOrder.id}`,
                      t("orders.quickCopy.copiedId", { id: selectedOrder.id })
                    )
                  }
                >
                  <FiCopy size={12} aria-hidden="true" />
                  <span>{t("orders.quickCopy.copyId")}</span>
                </button>

                {selectedOrder.customerEmail && selectedOrder.customerEmail !== "—" && (
                  <>
                    <button
                      type="button"
                      className="adm-copy-pill"
                      onClick={() =>
                        handleCopyText(
                          selectedOrder.customerEmail,
                          t("orders.quickCopy.copiedEmail")
                        )
                      }
                    >
                      <FiCopy size={12} aria-hidden="true" />
                      <span>{t("orders.quickCopy.copyEmail")}</span>
                    </button>

                    <button
                      type="button"
                      className="adm-copy-pill is-primary"
                      onClick={() => {
                        const trackingUrl = `https://mertmzzx.github.io/Car-Parts-Shop.github.io/track?orderId=${encodeURIComponent(
                          selectedOrder.id
                        )}&email=${encodeURIComponent(selectedOrder.customerEmail)}`;
                        handleCopyText(trackingUrl, t("orders.quickCopy.copiedTrackingUrl"));
                      }}
                    >
                      <FiLink size={12} aria-hidden="true" />
                      <span>{t("orders.quickCopy.copyTrackingUrl")}</span>
                    </button>
                  </>
                )}
              </div>

              <div className="adm-detail-grid mb-4">
                <div className="adm-detail-box">
                  <div className="adm-detail-label d-flex align-items-center gap-1">
                    <FiUser size={12} /> {t("orders.customerLabel")}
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
                    <FiMapPin size={12} /> {t("orders.deliveryAddressLabel")}
                  </div>
                  <div className="adm-detail-value">{selectedOrder.deliveryAddress}</div>
                  <div className="small text-muted mt-2">
                    {t("orders.customerIdLabel")}{" "}
                    <span className="adm-code-chip">#{selectedOrder.customerId}</span>
                  </div>
                </div>
              </div>

              <div className="adm-card">
                <div className="adm-card-header py-2">
                  <span className="fw-semibold small text-uppercase text-muted">
                    {t("orders.orderItemsTitle", { count: selectedOrder.items.length })}
                  </span>
                </div>
                <div className="table-responsive">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>{t("orders.colPart")}</th>
                        <th>{t("orders.colSku")}</th>
                        <th className="text-center">{t("orders.colQty")}</th>
                        <th className="text-end">{t("orders.colUnitPrice")}</th>
                        <th className="text-end">{t("orders.colLineTotal")}</th>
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
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="text-end fw-semibold tabular-nums">
                            {formatCurrency(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="adm-card-footer d-flex justify-content-end">
                  <div style={{ minWidth: 240 }} className="d-flex flex-column gap-1 small">
                    {selectedOrder.subtotal > 0 && (
                      <div className="d-flex justify-content-between text-muted">
                        <span>{t("common.subtotal")}</span>
                        <span className="tabular-nums">
                          {formatCurrency(selectedOrder.subtotal)}
                        </span>
                      </div>
                    )}
                    {selectedOrder.tax > 0 && (
                      <div className="d-flex justify-content-between text-muted">
                        <span>{t("common.tax")}</span>
                        <span className="tabular-nums">{formatCurrency(selectedOrder.tax)}</span>
                      </div>
                    )}
                    {(selectedOrder.discountAmount > 0 || selectedOrder.promoCode) && (
                      <div className="d-flex justify-content-between align-items-center text-success">
                        <span className="d-inline-flex align-items-center gap-1">
                          <FiTag size={12} aria-hidden="true" />
                          {t("orders.promoDiscount")}
                          {selectedOrder.promoCode && (
                            <span className="adm-code-chip ms-1" style={{ fontSize: "0.7rem" }}>
                              {selectedOrder.promoCode}
                            </span>
                          )}
                        </span>
                        <span className="tabular-nums fw-semibold">
                          -{formatCurrency(selectedOrder.discountAmount || 0)}
                        </span>
                      </div>
                    )}
                    <div className="d-flex justify-content-between fw-bold fs-6 pt-1 border-top">
                      <span>{t("common.total")}</span>
                      <span className="tabular-nums">{formatCurrency(selectedOrder.total)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </Modal.Body>

            <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
              <div className="d-flex align-items-center gap-2 flex-wrap">
                {canChangeStatus(selectedOrder.status) && (
                  <Dropdown
                    onSelect={(status) => handleStatusChange(selectedOrder.id, status)}
                  >
                    <Dropdown.Toggle size="sm" variant="outline-primary">
                      {t("orders.updateStatus")}
                    </Dropdown.Toggle>
                    <Dropdown.Menu>
                      {STATUS_OPTIONS.map((s) => (
                        <Dropdown.Item
                          key={s}
                          eventKey={s}
                          active={selectedOrder.status === s}
                          disabled={s === "Cancelled" && !canCancel(selectedOrder.status)}
                        >
                          {formatStatusLabel(s, t)}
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
                    {t("orders.cancelOrder")}
                  </Button>
                )}

                <Button
                  size="sm"
                  variant="outline-secondary"
                  className="d-inline-flex align-items-center gap-2"
                  onClick={handlePrint}
                >
                  <FiPrinter size={14} aria-hidden="true" />
                  <span>{t("orders.printInvoice")}</span>
                </Button>
              </div>

              <Button variant="secondary" size="sm" onClick={() => setSelectedOrder(null)}>
                {t("common.close")}
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>

      {/* Dedicated Printable Invoice rendered via portal into document.body */}
      <PrintableInvoice
        order={selectedOrder}
        formatCurrency={formatCurrency}
        locale={locale}
        t={t}
      />

      {/* Confirm Cancel Modal */}
      <ConfirmModal
        show={!!cancelTarget}
        title={t("orders.cancelModalTitle")}
        message={
          cancelTarget
            ? t("orders.cancelModalMessage", { id: cancelTarget.id })
            : ""
        }
        confirmLabel={t("orders.cancelModalConfirm")}
        variant="danger"
        busy={cancelling}
        onCancel={() => setCancelTarget(null)}
        onConfirm={confirmCancelOrder}
      />
    </div>
  );
}
