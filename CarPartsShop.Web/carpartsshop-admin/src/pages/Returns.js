import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Modal, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import {
  FiRotateCcw,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiDownload,
  FiCheckCircle,
  FiClock,
  FiXCircle,
  FiEye,
  FiDollarSign,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ToastBar, { useToasts } from "../components/ToastBar";

const STATUS_FILTERS = ["All", "Pending", "Approved", "Rejected", "Refunded"];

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

function mapReturn(r) {
  return {
    id: r.id ?? r.Id,
    orderId: r.orderId ?? r.OrderId,
    customerEmail: r.customerEmail ?? r.CustomerEmail ?? "—",
    orderTotal: Number(r.orderTotal ?? r.OrderTotal ?? 0),
    reason: r.reason ?? r.Reason ?? "—",
    details: r.details ?? r.Details ?? "",
    status: r.status ?? r.Status ?? "Pending",
    adminNote: r.adminNote ?? r.AdminNote ?? "",
    createdAt: r.createdAt ?? r.CreatedAt ?? null,
    resolvedAt: r.resolvedAt ?? r.ResolvedAt ?? null,
  };
}

function getStatusPillClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "pending") return "adm-pill adm-pill-amber";
  if (k === "approved") return "adm-pill adm-pill-sky";
  if (k === "refunded") return "adm-pill adm-pill-emerald";
  if (k === "rejected") return "adm-pill adm-pill-rose";
  return "adm-pill adm-pill-neutral";
}

export default function Returns() {
  const { user } = useAuth();
  const { t, locale, formatCurrency } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [returnsList, setReturnsList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState(null);
  const [adminNote, setAdminNote] = useState("");
  const [updatingStatus, setUpdatingStatus] = useState(null);

  const loadReturns = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/returns");
      const items = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
        ? res.data.items
        : [];
      setReturnsList(items.map(mapReturn));
    } catch (err) {
      setError(t("returns.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  const stats = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let refunded = 0;
    for (const r of returnsList) {
      const s = String(r.status).toLowerCase();
      if (s === "pending") pending += 1;
      else if (s === "approved") approved += 1;
      else if (s === "refunded") refunded += 1;
    }
    return { total: returnsList.length, pending, approved, refunded };
  }, [returnsList]);

  const filteredReturns = useMemo(() => {
    const q = search.trim().toLowerCase();
    return returnsList.filter((r) => {
      if (statusFilter !== "All" && String(r.status).toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.id).includes(q) ||
        String(r.orderId).includes(q) ||
        r.customerEmail.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q) ||
        r.details.toLowerCase().includes(q) ||
        r.adminNote.toLowerCase().includes(q)
      );
    });
  }, [returnsList, statusFilter, search]);

  const openModal = (item) => {
    setSelected(item);
    setAdminNote(item.adminNote || "");
  };

  const closeModal = () => {
    if (updatingStatus) return;
    setSelected(null);
    setAdminNote("");
  };

  const handleDecision = async (nextStatus) => {
    if (!isAdmin || !selected || updatingStatus) return;
    setUpdatingStatus(nextStatus);
    try {
      const noteTrimmed = adminNote.trim();
      const res = await http.patch(`/api/admin/returns/${selected.id}`, {
        status: nextStatus,
        adminNote: noteTrimmed || undefined,
      });

      const resolvedAt =
        res.data?.resolvedAt ?? res.data?.ResolvedAt ?? new Date().toISOString();
      const updatedNote = res.data?.adminNote ?? res.data?.AdminNote ?? noteTrimmed;

      setReturnsList((prev) =>
        prev.map((item) =>
          item.id === selected.id
            ? { ...item, status: nextStatus, adminNote: updatedNote, resolvedAt }
            : item
        )
      );
      setSelected((prev) =>
        prev ? { ...prev, status: nextStatus, adminNote: updatedNote, resolvedAt } : null
      );

      notify(
        t("returns.updatedToast", {
          id: selected.id,
          status: t(`returns.status.${nextStatus}`) || nextStatus,
        }),
        nextStatus === "Rejected" ? "warning" : "success"
      );
      setSelected(null);
      setAdminNote("");
    } catch (err) {
      notify(t("returns.updateFailed", { error: readApiError(err) }), "error");
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleExportCsv = () => {
    if (!filteredReturns.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("returns.colRma") },
      { key: "orderId", label: t("orders.colOrderId") },
      { key: "customerEmail", label: t("auth.emailLabel") },
      { key: "orderTotal", label: `${t("orders.colTotal")} (EUR)`, format: (v) => Number(v || 0).toFixed(2) },
      { key: "reason", label: t("returns.colReason") },
      { key: "details", label: t("returns.detailsLabel") },
      { key: "status", label: t("orders.colStatus"), format: (v) => t(`returns.status.${v}`) || v },
      { key: "adminNote", label: t("returns.adminNoteLabel") },
      { key: "createdAt", label: t("returns.colRequested") },
      { key: "resolvedAt", label: t("returns.resolvedLabel") },
    ];
    downloadCsv(`returns-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredReturns);
    notify(t("common.exportedCsv", { count: filteredReturns.length }), "success");
  };

  const kpiCards = [
    {
      key: "total",
      label: t("returns.kpiTotal"),
      value: stats.total,
      meta: t("returns.kpiTotalMeta"),
      tone: "primary",
      Icon: FiRotateCcw,
    },
    {
      key: "pending",
      label: t("returns.kpiPending"),
      value: stats.pending,
      meta: t("returns.kpiPendingMeta"),
      tone: stats.pending > 0 ? "amber" : "emerald",
      Icon: FiClock,
    },
    {
      key: "approved",
      label: t("returns.kpiApproved"),
      value: stats.approved,
      meta: t("returns.kpiApprovedMeta"),
      tone: "sky",
      Icon: FiCheckCircle,
    },
    {
      key: "refunded",
      label: t("returns.kpiRefunded"),
      value: stats.refunded,
      meta: t("returns.kpiRefundedMeta"),
      tone: "emerald",
      Icon: FiDollarSign,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("returns.title")}</h1>
          <p className="adm-page-subtitle">{t("returns.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredReturns.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadReturns}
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

      {/* KPI Row */}
      <Row className="g-3 mb-4 adm-stagger">
        {kpiCards.map(({ key, label, value, meta, tone, Icon }) => (
          <Col key={key} xs={12} sm={6} xl={3}>
            <div className={`adm-kpi-card adm-kpi-${tone}`}>
              <div className="adm-kpi-top">
                <div className="adm-kpi-label">{label}</div>
                <div className="adm-kpi-icon" aria-hidden="true">
                  <Icon />
                </div>
              </div>
              <div className="adm-kpi-value">
                {loading ? <span className="adm-skeleton" style={{ width: 72, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("returns.filterAria")}>
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-filter-chip${statusFilter === st ? " is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "All" ? t("status.All") : t(`returns.status.${st}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("returns.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("returns.searchAria")}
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
                <th className="text-nowrap">{t("returns.colRma")}</th>
                <th className="text-nowrap">{t("orders.colOrderId")}</th>
                <th>{t("orders.colCustomer")}</th>
                <th style={{ minWidth: 200 }}>{t("returns.colReason")}</th>
                <th className="text-end text-nowrap">{t("orders.colTotal")}</th>
                <th className="text-nowrap">{t("orders.colStatus")}</th>
                <th className="text-nowrap">{t("returns.colRequested")}</th>
                <th className="text-end text-nowrap" style={{ width: 110 }}>
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td><span className="adm-skeleton" style={{ width: 68, height: 20 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 58, height: 20 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 150, height: 16 }} /></td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 140, height: 14 }} />
                      <div className="adm-skeleton" style={{ width: 180, height: 12 }} />
                    </td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 66, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 82, height: 22, borderRadius: 999 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 16 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 72, height: 28 }} /></td>
                  </tr>
                ))
              ) : filteredReturns.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiRotateCcw />
                      </div>
                      <div className="adm-empty-title">{t("returns.noReturnsTitle")}</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "All" || search.trim()
                          ? t("returns.noReturnsFilterDesc")
                          : t("returns.noReturnsEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredReturns.map((item) => (
                  <tr
                    key={item.id}
                    className="adm-row-clickable"
                    onClick={() => openModal(item)}
                  >
                    <td className="text-nowrap">
                      <span className="adm-code-chip">RMA-{item.id}</span>
                    </td>
                    <td className="text-nowrap">
                      <span className="adm-code-chip">#{item.orderId}</span>
                    </td>
                    <td>
                      <div className="fw-medium">{item.customerEmail}</div>
                    </td>
                    <td>
                      <div className="fw-semibold" style={{ fontSize: "0.86rem" }}>
                        {item.reason}
                      </div>
                      {item.details && (
                        <div className="small text-muted text-truncate" style={{ maxWidth: 240 }}>
                          {item.details}
                        </div>
                      )}
                    </td>
                    <td className="text-end fw-bold tabular-nums text-nowrap">
                      {formatCurrency(item.orderTotal)}
                    </td>
                    <td className="text-nowrap">
                      <span className={getStatusPillClass(item.status)}>
                        <span className="adm-pill-dot" />
                        {t(`returns.status.${item.status}`) || item.status}
                      </span>
                    </td>
                    <td className="small text-muted text-nowrap">
                      {item.createdAt
                        ? new Date(item.createdAt).toLocaleDateString(locale, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <Button
                        size="sm"
                        variant="outline-primary"
                        className="d-inline-flex align-items-center gap-1"
                        onClick={() => openModal(item)}
                      >
                        <FiEye size={13} aria-hidden="true" />
                        <span>{t("returns.reviewBtn")}</span>
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{filteredReturns.length}</strong>{" "}
            {t("common.of")} <strong>{returnsList.length}</strong> {t("returns.showingSummary")}
          </small>
        </div>
      </div>

      {/* Review / Decision Modal */}
      <Modal show={!!selected} onHide={closeModal} centered size="lg">
        {selected && (
          <>
            <Modal.Header closeButton={!updatingStatus}>
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <Modal.Title>RMA-{selected.id} · #{selected.orderId}</Modal.Title>
                <span className={getStatusPillClass(selected.status)}>
                  <span className="adm-pill-dot" />
                  {t(`returns.status.${selected.status}`) || selected.status}
                </span>
              </div>
            </Modal.Header>

            <Modal.Body>
              <div className="adm-detail-grid mb-3">
                <div className="adm-detail-box">
                  <div className="adm-detail-label">{t("orders.colCustomer")}</div>
                  <div className="adm-detail-value fw-semibold">{selected.customerEmail}</div>
                  <div className="small text-muted mt-1">
                    {t("orders.colOrderId")}:{" "}
                    <span className="adm-code-chip">#{selected.orderId}</span>
                  </div>
                </div>
                <div className="adm-detail-box">
                  <div className="adm-detail-label">{t("orders.colTotal")}</div>
                  <div className="adm-detail-value fw-bold fs-5 tabular-nums">
                    {formatCurrency(selected.orderTotal)}
                  </div>
                  <div className="small text-muted mt-1">
                    {selected.resolvedAt
                      ? `${t("returns.resolvedLabel")}: ${new Date(selected.resolvedAt).toLocaleString(locale)}`
                      : `${t("returns.colRequested")}: ${
                          selected.createdAt ? new Date(selected.createdAt).toLocaleString(locale) : "—"
                        }`}
                  </div>
                </div>
              </div>

              <div className="adm-detail-box mb-3">
                <div className="adm-detail-label">{t("returns.colReason")}</div>
                <div className="adm-detail-value fw-semibold mb-2">{selected.reason}</div>
                {selected.details && (
                  <>
                    <div className="adm-detail-label">{t("returns.detailsLabel")}</div>
                    <div className="adm-detail-value" style={{ whiteSpace: "pre-wrap" }}>
                      {selected.details}
                    </div>
                  </>
                )}
              </div>

              <Form.Group controlId="rma-admin-note">
                <Form.Label className="small fw-semibold">{t("returns.adminNoteLabel")}</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={3}
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder={t("returns.adminNotePlaceholder")}
                  disabled={!isAdmin || !!updatingStatus}
                />
              </Form.Group>
            </Modal.Body>

            <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
              {isAdmin ? (
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline-success"
                    className="d-inline-flex align-items-center gap-1"
                    disabled={!!updatingStatus}
                    onClick={() => handleDecision("Approved")}
                  >
                    {updatingStatus === "Approved" ? (
                      <Spinner size="sm" animation="border" />
                    ) : (
                      <FiCheckCircle size={14} aria-hidden="true" />
                    )}
                    <span>{t("returns.actionApprove")}</span>
                  </Button>

                  <Button
                    size="sm"
                    variant="outline-danger"
                    className="d-inline-flex align-items-center gap-1"
                    disabled={!!updatingStatus}
                    onClick={() => handleDecision("Rejected")}
                  >
                    {updatingStatus === "Rejected" ? (
                      <Spinner size="sm" animation="border" />
                    ) : (
                      <FiXCircle size={14} aria-hidden="true" />
                    )}
                    <span>{t("returns.actionReject")}</span>
                  </Button>

                  <button
                    type="button"
                    className="btn btn-adm-primary btn-sm"
                    disabled={!!updatingStatus}
                    onClick={() => handleDecision("Refunded")}
                  >
                    {updatingStatus === "Refunded" ? (
                      <Spinner size="sm" animation="border" />
                    ) : (
                      <FiDollarSign size={14} aria-hidden="true" />
                    )}
                    <span>{t("returns.actionRefund")}</span>
                  </button>
                </div>
              ) : (
                <div />
              )}

              <Button variant="secondary" size="sm" onClick={closeModal} disabled={!!updatingStatus}>
                {t("common.close")}
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>
    </div>
  );
}
