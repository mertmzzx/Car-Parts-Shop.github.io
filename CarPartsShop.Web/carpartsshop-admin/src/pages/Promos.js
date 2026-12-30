import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Modal, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import {
  FiTag,
  FiPlus,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiTrash2,
  FiDownload,
  FiToggleLeft,
  FiToggleRight,
  FiCopy,
  FiCheckCircle,
  FiClock,
  FiTrendingUp,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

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

function mapPromo(p) {
  const expiresAt = p.expiresAt ?? p.ExpiresAt ?? null;
  const maxUsesRaw = p.maxUses ?? p.MaxUses;
  const maxUses = maxUsesRaw !== null && maxUsesRaw !== undefined && Number(maxUsesRaw) > 0
    ? Number(maxUsesRaw)
    : null;
  return {
    id: p.id ?? p.Id,
    code: String(p.code ?? p.Code ?? "").toUpperCase(),
    description: p.description ?? p.Description ?? "",
    discountPercent: Number(p.discountPercent ?? p.DiscountPercent ?? 0),
    minOrderAmount: Number(p.minOrderAmount ?? p.MinOrderAmount ?? 0),
    maxUses,
    timesUsed: Number(p.timesUsed ?? p.TimesUsed ?? 0),
    expiresAt,
    isActive: Boolean(p.isActive ?? p.IsActive ?? true),
    createdAt: p.createdAt ?? p.CreatedAt ?? null,
  };
}

function getPromoStatus(promo) {
  const now = Date.now();
  const expired = promo.expiresAt && new Date(promo.expiresAt).getTime() < now;
  const maxed = promo.maxUses !== null && promo.timesUsed >= promo.maxUses;
  if (expired) return { key: "expired", cls: "adm-pill adm-pill-rose" };
  if (maxed) return { key: "maxed", cls: "adm-pill adm-pill-amber" };
  if (!promo.isActive) return { key: "inactive", cls: "adm-pill adm-pill-neutral" };
  return { key: "active", cls: "adm-pill adm-pill-emerald" };
}

export default function Promos() {
  const { user } = useAuth();
  const { t, locale, formatCurrency } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [promos, setPromos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");

  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [formState, setFormState] = useState({
    code: "",
    description: "",
    discountPercent: "10",
    minOrderAmount: "0",
    maxUses: "",
    expiresAt: "",
  });

  const loadPromos = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/promos");
      const items = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
        ? res.data.items
        : [];
      setPromos(items.map(mapPromo));
    } catch (err) {
      setError(t("promos.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadPromos();
  }, [loadPromos]);

  const stats = useMemo(() => {
    let active = 0;
    let expired = 0;
    let totalUses = 0;
    for (const p of promos) {
      const st = getPromoStatus(p).key;
      if (st === "active") active += 1;
      if (st === "expired" || st === "maxed") expired += 1;
      totalUses += p.timesUsed;
    }
    return { total: promos.length, active, expired, totalUses };
  }, [promos]);

  const filteredPromos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return promos.filter((p) => {
      const st = getPromoStatus(p).key;
      if (statusFilter === "active" && st !== "active") return false;
      if (statusFilter === "inactive" && st !== "inactive") return false;
      if (statusFilter === "expired" && st !== "expired" && st !== "maxed") return false;
      if (!q) return true;
      return (
        p.code.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    });
  }, [promos, statusFilter, search]);

  const openCreateModal = () => {
    setFormError("");
    setFormState({
      code: "",
      description: "",
      discountPercent: "10",
      minOrderAmount: "0",
      maxUses: "",
      expiresAt: "",
    });
    setShowCreate(true);
  };

  const handleField = (field) => (e) => {
    const value = field === "code" ? e.target.value.toUpperCase() : e.target.value;
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");

    const code = formState.code.trim().toUpperCase();
    const discountPercent = Number(formState.discountPercent);
    const minOrderAmount = Number(formState.minOrderAmount || 0);
    const maxUsesRaw = formState.maxUses.trim();
    const maxUses = maxUsesRaw ? Number(maxUsesRaw) : null;

    if (!code || code.length < 3) {
      setFormError(t("promos.validationCode"));
      return;
    }
    if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > 100) {
      setFormError(t("promos.validationDiscount"));
      return;
    }
    if (!Number.isFinite(minOrderAmount) || minOrderAmount < 0) {
      setFormError(t("promos.validationMinOrder"));
      return;
    }
    if (maxUsesRaw && (!Number.isInteger(maxUses) || maxUses < 1)) {
      setFormError(t("promos.validationMaxUses"));
      return;
    }

    const payload = {
      code,
      description: formState.description.trim() || null,
      discountPercent,
      minOrderAmount,
      maxUses,
      expiresAt: formState.expiresAt ? new Date(`${formState.expiresAt}T23:59:59Z`).toISOString() : null,
      isActive: true,
    };

    setSaving(true);
    try {
      const res = await http.post("/api/admin/promos", payload);
      const created = mapPromo(res.data && typeof res.data === "object" ? { ...payload, ...res.data } : payload);
      setPromos((prev) => [created, ...prev]);
      notify(t("promos.createdSuccess", { code: created.code }), "success");
      setShowCreate(false);
    } catch (err) {
      setFormError(t("promos.createFailed", { error: readApiError(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (promo) => {
    setTogglingId(promo.id);
    try {
      const res = await http.patch(`/api/admin/promos/${promo.id}/toggle`);
      const nextActive =
        res.data?.isActive !== undefined
          ? Boolean(res.data.isActive)
          : res.data?.IsActive !== undefined
          ? Boolean(res.data.IsActive)
          : !promo.isActive;
      setPromos((prev) =>
        prev.map((p) => (p.id === promo.id ? { ...p, isActive: nextActive } : p))
      );
      notify(
        nextActive
          ? t("promos.activatedToast", { code: promo.code })
          : t("promos.pausedToast", { code: promo.code }),
        nextActive ? "success" : "warning"
      );
    } catch (err) {
      notify(t("promos.toggleFailed", { error: readApiError(err) }), "error");
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/admin/promos/${deleteTarget.id}`);
      setPromos((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      notify(t("promos.deletedSuccess", { code: deleteTarget.code }), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("promos.deleteFailed", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleCopyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      notify(t("promos.copiedToast", { code }), "info", 2400);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleExportCsv = () => {
    if (!filteredPromos.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "code", label: t("promos.colCode") },
      { key: "description", label: t("products.fieldDesc") },
      { key: "discountPercent", label: `${t("promos.colDiscount")} (%)` },
      {
        key: "minOrderAmount",
        label: `${t("promos.colMinOrder")} (EUR)`,
        format: (v) => Number(v || 0).toFixed(2),
      },
      { key: "timesUsed", label: t("promos.colUsed") },
      { key: "maxUses", label: t("promos.fieldMaxUses"), format: (v) => v ?? "∞" },
      {
        key: "isActive",
        label: t("orders.colStatus"),
        format: (_, row) => t(`promos.status.${getPromoStatus(row).key}`),
      },
      { key: "expiresAt", label: t("promos.colExpires") },
    ];
    downloadCsv(`promos-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredPromos);
    notify(t("common.exportedCsv", { count: filteredPromos.length }), "success");
  };

  const kpiCards = [
    {
      key: "total",
      label: t("promos.kpiTotal"),
      value: stats.total,
      meta: t("promos.kpiTotalMeta"),
      tone: "primary",
      Icon: FiTag,
    },
    {
      key: "active",
      label: t("promos.kpiActive"),
      value: stats.active,
      meta: t("promos.kpiActiveMeta"),
      tone: "emerald",
      Icon: FiCheckCircle,
    },
    {
      key: "uses",
      label: t("promos.kpiUses"),
      value: stats.totalUses,
      meta: t("promos.kpiUsesMeta"),
      tone: "sky",
      Icon: FiTrendingUp,
    },
    {
      key: "expired",
      label: t("promos.kpiExpired"),
      value: stats.expired,
      meta: t("promos.kpiExpiredMeta"),
      tone: stats.expired > 0 ? "amber" : "emerald",
      Icon: FiClock,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("promos.title")}</h1>
          <p className="adm-page-subtitle">{t("promos.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredPromos.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadPromos}
            disabled={loading}
          >
            <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
            <span>{t("common.refresh")}</span>
          </Button>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-adm-primary btn-sm"
              onClick={openCreateModal}
            >
              <FiPlus size={16} aria-hidden="true" />
              <span>{t("promos.newPromo")}</span>
            </button>
          )}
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
                {loading ? <span className="adm-skeleton" style={{ width: 76, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("promos.filterAria")}>
            {["all", "active", "inactive", "expired"].map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-filter-chip${statusFilter === st ? " is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {t(`promos.filters.${st}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 290 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("promos.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("promos.searchAria")}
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
                <th>{t("promos.colCode")}</th>
                <th>{t("promos.colDiscount")}</th>
                <th className="text-end">{t("promos.colMinOrder")}</th>
                <th style={{ minWidth: 165 }}>{t("promos.colUsage")}</th>
                <th>{t("promos.colExpires")}</th>
                <th>{t("orders.colStatus")}</th>
                {isAdmin && (
                  <th className="text-end" style={{ width: 130 }}>
                    {t("common.actions")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td><span className="adm-skeleton" style={{ width: 112, height: 22 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 62, height: 22, borderRadius: 999 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 70, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 130, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 16 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 78, height: 22, borderRadius: 999 }} /></td>
                    {isAdmin && (
                      <td className="text-end"><span className="adm-skeleton" style={{ width: 76, height: 28 }} /></td>
                    )}
                  </tr>
                ))
              ) : filteredPromos.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiTag />
                      </div>
                      <div className="adm-empty-title">{t("promos.noPromosTitle")}</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "all" || search.trim()
                          ? t("promos.noPromosFilterDesc")
                          : t("promos.noPromosEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredPromos.map((promo) => {
                  const status = getPromoStatus(promo);
                  const pct =
                    promo.maxUses && promo.maxUses > 0
                      ? Math.min(100, Math.round((promo.timesUsed / promo.maxUses) * 100))
                      : 0;
                  const isToggling = togglingId === promo.id;

                  return (
                    <tr key={promo.id}>
                      <td>
                        <div className="d-flex flex-column gap-1">
                          <div className="d-flex align-items-center gap-2">
                            <span className="adm-code-chip adm-promo-code">{promo.code}</span>
                            <button
                              type="button"
                              className="adm-copy-icon-btn"
                              onClick={() => handleCopyCode(promo.code)}
                              title={t("promos.copyCode")}
                              aria-label={`${t("promos.copyCode")} ${promo.code}`}
                            >
                              <FiCopy size={13} />
                            </button>
                          </div>
                          {promo.description && (
                            <span className="small text-muted text-truncate" style={{ maxWidth: 220 }}>
                              {promo.description}
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <span className="adm-pill adm-pill-primary tabular-nums">
                          -{promo.discountPercent}%
                        </span>
                      </td>

                      <td className="text-end tabular-nums fw-medium">
                        {promo.minOrderAmount > 0 ? formatCurrency(promo.minOrderAmount) : "—"}
                      </td>

                      <td>
                        <div className="d-flex justify-content-between align-items-center small mb-1 tabular-nums">
                          <span className="fw-semibold">
                            {promo.timesUsed} / {promo.maxUses ?? "∞"}
                          </span>
                          {promo.maxUses && (
                            <span className="text-muted">{pct}%</span>
                          )}
                        </div>
                        <div className="adm-progress-track">
                          <div
                            className="adm-progress-fill"
                            style={{
                              width: promo.maxUses ? `${pct}%` : promo.timesUsed > 0 ? "18%" : "0%",
                              background:
                                pct >= 100
                                  ? "var(--adm-rose)"
                                  : pct >= 75
                                  ? "var(--adm-amber)"
                                  : "var(--adm-primary)",
                            }}
                          />
                        </div>
                      </td>

                      <td className="small text-muted text-nowrap">
                        {promo.expiresAt
                          ? new Date(promo.expiresAt).toLocaleDateString(locale, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : t("promos.neverExpires")}
                      </td>

                      <td>
                        <span className={status.cls}>
                          <span className="adm-pill-dot" />
                          {t(`promos.status.${status.key}`)}
                        </span>
                      </td>

                      {isAdmin && (
                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2">
                            <Button
                              size="sm"
                              variant={promo.isActive ? "outline-warning" : "outline-success"}
                              disabled={isToggling}
                              title={promo.isActive ? t("promos.pauseTitle") : t("promos.activateTitle")}
                              aria-label={promo.isActive ? t("promos.pauseTitle") : t("promos.activateTitle")}
                              onClick={() => handleToggle(promo)}
                            >
                              {isToggling ? (
                                <Spinner size="sm" animation="border" />
                              ) : promo.isActive ? (
                                <FiToggleRight size={15} />
                              ) : (
                                <FiToggleLeft size={15} />
                              )}
                            </Button>

                            <Button
                              size="sm"
                              variant="outline-danger"
                              title={t("promos.deleteTitle")}
                              aria-label={`${t("promos.deleteTitle")} ${promo.code}`}
                              onClick={() => setDeleteTarget(promo)}
                            >
                              <FiTrash2 size={14} />
                            </Button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{filteredPromos.length}</strong>{" "}
            {t("common.of")} <strong>{promos.length}</strong> {t("promos.showingSummary")}
          </small>
        </div>
      </div>

      {/* Create Promo Modal */}
      <Modal show={showCreate} onHide={() => !saving && setShowCreate(false)} centered>
        <Form onSubmit={handleCreate}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>{t("promos.createModalTitle")}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {formError && (
              <Alert variant="danger" className="py-2 small">
                {formError}
              </Alert>
            )}

            <Row className="g-3">
              <Col sm={7}>
                <Form.Group controlId="promo-code">
                  <Form.Label className="small fw-semibold">{t("promos.fieldCode")} *</Form.Label>
                  <Form.Control
                    value={formState.code}
                    onChange={handleField("code")}
                    placeholder="SPRING15"
                    className="font-mono text-uppercase"
                    required
                  />
                </Form.Group>
              </Col>
              <Col sm={5}>
                <Form.Group controlId="promo-discount">
                  <Form.Label className="small fw-semibold">
                    {t("promos.fieldDiscount")} *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    value={formState.discountPercent}
                    onChange={handleField("discountPercent")}
                    required
                  />
                </Form.Group>
              </Col>

              <Col sm={12}>
                <Form.Group controlId="promo-desc">
                  <Form.Label className="small fw-semibold">{t("products.fieldDesc")}</Form.Label>
                  <Form.Control
                    value={formState.description}
                    onChange={handleField("description")}
                    placeholder={t("promos.fieldDescPlaceholder")}
                  />
                </Form.Group>
              </Col>

              <Col sm={6}>
                <Form.Group controlId="promo-min">
                  <Form.Label className="small fw-semibold">{t("promos.fieldMinOrder")}</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    value={formState.minOrderAmount}
                    onChange={handleField("minOrderAmount")}
                    placeholder="0.00"
                  />
                </Form.Group>
              </Col>

              <Col sm={6}>
                <Form.Group controlId="promo-max">
                  <Form.Label className="small fw-semibold">{t("promos.fieldMaxUses")}</Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    step="1"
                    value={formState.maxUses}
                    onChange={handleField("maxUses")}
                    placeholder={t("promos.fieldMaxUsesPlaceholder")}
                  />
                </Form.Group>
              </Col>

              <Col sm={12}>
                <Form.Group controlId="promo-exp">
                  <Form.Label className="small fw-semibold">{t("promos.fieldExpires")}</Form.Label>
                  <Form.Control
                    type="date"
                    value={formState.expiresAt}
                    onChange={handleField("expiresAt")}
                  />
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="outline-secondary"
              onClick={() => setShowCreate(false)}
              disabled={saving}
            >
              {t("common.cancel")}
            </Button>
            <button type="submit" className="btn btn-adm-primary" disabled={saving}>
              {saving ? (
                <>
                  <Spinner size="sm" animation="border" />
                  <span>{t("common.saving")}</span>
                </>
              ) : (
                t("promos.createBtn")
              )}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Confirm Delete Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("promos.deleteModalTitle")}
        message={
          deleteTarget
            ? t("promos.deleteModalMessage", { code: deleteTarget.code })
            : ""
        }
        confirmLabel={t("promos.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
