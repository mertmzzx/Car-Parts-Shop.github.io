import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Modal, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import {
  FiMail,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiDownload,
  FiTrash2,
  FiCheckCircle,
  FiArchive,
  FiInbox,
  FiEye,
  FiRotateCcw,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const STATUS_FILTERS = ["All", "New", "Replied", "Archived"];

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

function mapMessage(m) {
  return {
    id: m.id ?? m.Id,
    name: m.name ?? m.Name ?? "—",
    email: m.email ?? m.Email ?? "—",
    subject: m.subject ?? m.Subject ?? "",
    message: m.message ?? m.Message ?? "",
    status: m.status ?? m.Status ?? "New",
    createdAt: m.createdAt ?? m.CreatedAt ?? null,
    updatedAt: m.updatedAt ?? m.UpdatedAt ?? null,
  };
}

function getStatusPillClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "new") return "adm-pill adm-pill-primary";
  if (k === "replied") return "adm-pill adm-pill-emerald";
  if (k === "archived") return "adm-pill adm-pill-neutral";
  return "adm-pill adm-pill-neutral";
}

export default function Inbox() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [statusFilter, setStatusFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/contact");
      const items = Array.isArray(res.data?.items)
        ? res.data.items
        : Array.isArray(res.data)
        ? res.data
        : [];
      setMessages(items.map(mapMessage));
    } catch (err) {
      setError(t("inbox.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadMessages();
  }, [loadMessages]);

  const stats = useMemo(() => {
    let newCount = 0;
    let replied = 0;
    let archived = 0;
    for (const m of messages) {
      const s = String(m.status).toLowerCase();
      if (s === "new") newCount += 1;
      else if (s === "replied") replied += 1;
      else if (s === "archived") archived += 1;
    }
    return { total: messages.length, newCount, replied, archived };
  }, [messages]);

  const filteredMessages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return messages.filter((m) => {
      if (statusFilter !== "All" && String(m.status).toLowerCase() !== statusFilter.toLowerCase()) {
        return false;
      }
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        m.subject.toLowerCase().includes(q) ||
        m.message.toLowerCase().includes(q)
      );
    });
  }, [messages, statusFilter, search]);

  const handleStatusUpdate = async (item, nextStatus) => {
    if (!isAdmin || !item || updatingStatus) return;
    setUpdatingStatus(nextStatus);
    try {
      const res = await http.patch(`/api/admin/contact/${item.id}`, { status: nextStatus });
      const updatedAt = res.data?.updatedAt ?? res.data?.UpdatedAt ?? new Date().toISOString();
      setMessages((prev) =>
        prev.map((m) => (m.id === item.id ? { ...m, status: nextStatus, updatedAt } : m))
      );
      if (selected?.id === item.id) {
        setSelected((prev) => (prev ? { ...prev, status: nextStatus, updatedAt } : null));
      }
      notify(
        t("inbox.updatedToast", { status: t(`inbox.status.${nextStatus}`) || nextStatus }),
        "success"
      );
    } catch (err) {
      notify(t("inbox.updateFailed", { error: readApiError(err) }), "error");
    } finally {
      setUpdatingStatus(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/admin/contact/${deleteTarget.id}`);
      setMessages((prev) => prev.filter((m) => m.id !== deleteTarget.id));
      if (selected?.id === deleteTarget.id) setSelected(null);
      notify(t("inbox.deletedToast"), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("inbox.deleteFailed", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (!filteredMessages.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("common.id") },
      { key: "name", label: t("inbox.colSender") },
      { key: "email", label: t("auth.emailLabel") },
      { key: "subject", label: t("inbox.colSubject") },
      { key: "message", label: t("inbox.messageLabel") },
      { key: "status", label: t("orders.colStatus"), format: (v) => t(`inbox.status.${v}`) || v },
      { key: "createdAt", label: t("inbox.colReceived") },
    ];
    downloadCsv(`contact-inbox-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredMessages);
    notify(t("common.exportedCsv", { count: filteredMessages.length }), "success");
  };

  const kpiCards = [
    {
      key: "total",
      label: t("inbox.kpiTotal"),
      value: stats.total,
      meta: t("inbox.kpiTotalMeta"),
      tone: "primary",
      Icon: FiInbox,
    },
    {
      key: "new",
      label: t("inbox.kpiNew"),
      value: stats.newCount,
      meta: t("inbox.kpiNewMeta"),
      tone: stats.newCount > 0 ? "sky" : "emerald",
      Icon: FiMail,
    },
    {
      key: "replied",
      label: t("inbox.kpiReplied"),
      value: stats.replied,
      meta: t("inbox.kpiRepliedMeta"),
      tone: "emerald",
      Icon: FiCheckCircle,
    },
    {
      key: "archived",
      label: t("inbox.kpiArchived"),
      value: stats.archived,
      meta: t("inbox.kpiArchivedMeta"),
      tone: "amber",
      Icon: FiArchive,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("inbox.title")}</h1>
          <p className="adm-page-subtitle">{t("inbox.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredMessages.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadMessages}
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
          <div className="adm-filter-chips" role="group" aria-label={t("inbox.filterAria")}>
            {STATUS_FILTERS.map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-filter-chip${statusFilter === st ? " is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {st === "All" ? t("status.All") : t(`inbox.status.${st}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("inbox.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("inbox.searchAria")}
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
                <th>{t("inbox.colSender")}</th>
                <th style={{ minWidth: 240 }}>{t("inbox.colSubject")}</th>
                <th className="text-nowrap">{t("orders.colStatus")}</th>
                <th className="text-nowrap">{t("inbox.colReceived")}</th>
                <th className="text-end text-nowrap" style={{ width: isAdmin ? 140 : 90 }}>
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 120, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: 165, height: 12 }} />
                    </td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 180, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: "85%", height: 12 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 76, height: 22, borderRadius: 999 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 16 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 78, height: 28 }} /></td>
                  </tr>
                ))
              ) : filteredMessages.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiMail />
                      </div>
                      <div className="adm-empty-title">{t("inbox.emptyTitle")}</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "All" || search.trim()
                          ? t("inbox.emptyFilterDesc")
                          : t("inbox.emptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredMessages.map((msg) => (
                  <tr
                    key={msg.id}
                    className="adm-row-clickable"
                    onClick={() => setSelected(msg)}
                  >
                    <td>
                      <div className="fw-semibold">{msg.name}</div>
                      <div className="small text-muted">{msg.email}</div>
                    </td>
                    <td>
                      <div className="fw-semibold" style={{ fontSize: "0.86rem" }}>
                        {msg.subject || t("inbox.noSubject")}
                      </div>
                      {msg.message && (
                        <div className="small text-muted text-truncate" style={{ maxWidth: 340 }}>
                          {msg.message}
                        </div>
                      )}
                    </td>
                    <td className="text-nowrap">
                      <span className={getStatusPillClass(msg.status)}>
                        <span className="adm-pill-dot" />
                        {t(`inbox.status.${msg.status}`) || msg.status}
                      </span>
                    </td>
                    <td className="small text-muted text-nowrap">
                      {msg.createdAt
                        ? new Date(msg.createdAt).toLocaleDateString(locale, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </td>
                    <td className="text-end" onClick={(e) => e.stopPropagation()}>
                      <div className="d-inline-flex align-items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline-primary"
                          title={t("inbox.readBtn")}
                          aria-label={`${t("inbox.readBtn")} #${msg.id}`}
                          onClick={() => setSelected(msg)}
                        >
                          <FiEye size={14} />
                        </Button>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="outline-danger"
                            title={t("inbox.deleteTitle")}
                            aria-label={`${t("inbox.deleteTitle")} #${msg.id}`}
                            onClick={() => setDeleteTarget(msg)}
                          >
                            <FiTrash2 size={14} />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{filteredMessages.length}</strong>{" "}
            {t("common.of")} <strong>{messages.length}</strong> {t("inbox.showingSummary")}
          </small>
        </div>
      </div>

      {/* Read / Status Modal */}
      <Modal
        show={!!selected}
        onHide={() => !updatingStatus && setSelected(null)}
        centered
        size="lg"
      >
        {selected && (
          <>
            <Modal.Header closeButton={!updatingStatus}>
              <div className="d-flex align-items-center gap-3 flex-wrap">
                <Modal.Title>{selected.subject || t("inbox.noSubject")}</Modal.Title>
                <span className={getStatusPillClass(selected.status)}>
                  <span className="adm-pill-dot" />
                  {t(`inbox.status.${selected.status}`) || selected.status}
                </span>
              </div>
            </Modal.Header>

            <Modal.Body>
              <div className="adm-detail-grid mb-3">
                <div className="adm-detail-box">
                  <div className="adm-detail-label">{t("inbox.colSender")}</div>
                  <div className="adm-detail-value fw-semibold">{selected.name}</div>
                  <div className="small text-muted mt-1">{selected.email}</div>
                </div>
                <div className="adm-detail-box">
                  <div className="adm-detail-label">{t("inbox.colReceived")}</div>
                  <div className="adm-detail-value">
                    {selected.createdAt ? new Date(selected.createdAt).toLocaleString(locale) : "—"}
                  </div>
                  {selected.updatedAt && (
                    <div className="small text-muted mt-1">
                      {t("inbox.updatedAt")}: {new Date(selected.updatedAt).toLocaleString(locale)}
                    </div>
                  )}
                </div>
              </div>

              <div className="adm-detail-box">
                <div className="adm-detail-label">{t("inbox.messageLabel")}</div>
                <div className="adm-detail-value" style={{ whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
                  {selected.message}
                </div>
              </div>
            </Modal.Body>

            <Modal.Footer className="d-flex justify-content-between flex-wrap gap-2">
              {isAdmin ? (
                <div className="d-flex align-items-center gap-2 flex-wrap">
                  <Button
                    size="sm"
                    variant="outline-success"
                    className="d-inline-flex align-items-center gap-1"
                    disabled={!!updatingStatus || selected.status === "Replied"}
                    onClick={() => handleStatusUpdate(selected, "Replied")}
                  >
                    {updatingStatus === "Replied" ? (
                      <Spinner size="sm" animation="border" />
                    ) : (
                      <FiCheckCircle size={14} aria-hidden="true" />
                    )}
                    <span>{t("inbox.markReplied")}</span>
                  </Button>

                  <Button
                    size="sm"
                    variant="outline-secondary"
                    className="d-inline-flex align-items-center gap-1"
                    disabled={!!updatingStatus || selected.status === "Archived"}
                    onClick={() => handleStatusUpdate(selected, "Archived")}
                  >
                    {updatingStatus === "Archived" ? (
                      <Spinner size="sm" animation="border" />
                    ) : (
                      <FiArchive size={14} aria-hidden="true" />
                    )}
                    <span>{t("inbox.archive")}</span>
                  </Button>

                  {selected.status !== "New" && (
                    <Button
                      size="sm"
                      variant="outline-primary"
                      className="d-inline-flex align-items-center gap-1"
                      disabled={!!updatingStatus}
                      onClick={() => handleStatusUpdate(selected, "New")}
                    >
                      {updatingStatus === "New" ? (
                        <Spinner size="sm" animation="border" />
                      ) : (
                        <FiRotateCcw size={14} aria-hidden="true" />
                      )}
                      <span>{t("inbox.reopen")}</span>
                    </Button>
                  )}

                  <Button
                    size="sm"
                    variant="outline-danger"
                    className="d-inline-flex align-items-center gap-1"
                    disabled={!!updatingStatus}
                    onClick={() => setDeleteTarget(selected)}
                  >
                    <FiTrash2 size={14} aria-hidden="true" />
                    <span>{t("inbox.deleteTitle")}</span>
                  </Button>
                </div>
              ) : (
                <div />
              )}

              <Button variant="secondary" size="sm" onClick={() => setSelected(null)} disabled={!!updatingStatus}>
                {t("common.close")}
              </Button>
            </Modal.Footer>
          </>
        )}
      </Modal>

      {/* Delete Confirm Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("inbox.deleteModalTitle")}
        message={
          deleteTarget
            ? t("inbox.deleteModalMessage", { email: deleteTarget.email })
            : ""
        }
        confirmLabel={t("inbox.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
