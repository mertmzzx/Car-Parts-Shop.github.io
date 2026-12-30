import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Modal, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import {
  FiLayers,
  FiPlus,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiTrash2,
  FiDownload,
  FiToggleLeft,
  FiToggleRight,
  FiCheckCircle,
  FiPercent,
  FiPackage,
} from "react-icons/fi";
import { FaCarSide } from "react-icons/fa";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";
import ProductThumb from "../components/ProductThumb";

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

function formatCompatibility(bundle, universalLabel) {
  const make = (bundle.vehicleMake || "").trim();
  const model = (bundle.vehicleModel || "").trim();
  const from = bundle.vehicleYearFrom;
  const to = bundle.vehicleYearTo;

  const namePart = [make, model].filter(Boolean).join(" ");
  let yearPart = "";
  if (from && to) yearPart = from === to ? `${from}` : `${from}–${to}`;
  else if (from) yearPart = `${from}+`;
  else if (to) yearPart = `≤${to}`;

  if (!namePart && !yearPart) return { label: universalLabel, isUniversal: true };
  return {
    label: [namePart, yearPart ? `(${yearPart})` : ""].filter(Boolean).join(" "),
    isUniversal: false,
  };
}

function mapBundle(b, partsById = {}) {
  const rawItems = Array.isArray(b.items ?? b.Items) ? (b.items ?? b.Items) : [];
  const items = rawItems.map((it) => {
    const partId = Number(it.partId ?? it.PartId ?? 0);
    const catalogPart = partsById[partId];
    const quantity = Number(it.quantity ?? it.Quantity ?? 1);
    const unitPrice = Number(it.unitPrice ?? it.UnitPrice ?? it.price ?? it.Price ?? catalogPart?.price ?? 0);
    return {
      partId,
      partName: it.partName ?? it.PartName ?? it.name ?? it.Name ?? catalogPart?.name ?? `#${partId}`,
      sku: it.sku ?? it.Sku ?? it.partSku ?? it.PartSku ?? catalogPart?.sku ?? "",
      imageUrl: it.imageUrl ?? it.ImageUrl ?? catalogPart?.imageUrl ?? "",
      categoryName:
        it.categoryName ??
        it.CategoryName ??
        it.category?.name ??
        it.Category?.Name ??
        catalogPart?.categoryName ??
        "",
      quantity,
      unitPrice,
    };
  });

  const discountPercent = Number(b.discountPercent ?? b.DiscountPercent ?? 0);
  const computedOriginal = items.reduce((sum, it) => sum + it.unitPrice * it.quantity, 0);
  const originalPrice = Number(
    b.originalPrice ?? b.OriginalPrice ?? b.originalTotal ?? b.OriginalTotal ?? computedOriginal
  );
  const computedDiscounted = originalPrice * (1 - Math.min(Math.max(discountPercent, 0), 100) / 100);
  const bundlePrice = Number(
    b.bundlePrice ?? b.BundlePrice ?? b.discountedPrice ?? b.DiscountedPrice ?? b.price ?? b.Price ?? computedDiscounted
  );
  const savingsAmount = Math.max(0, originalPrice - bundlePrice);

  return {
    id: b.id ?? b.Id,
    name: b.name ?? b.Name ?? "",
    description: b.description ?? b.Description ?? "",
    discountPercent,
    vehicleMake: b.vehicleMake ?? b.VehicleMake ?? "",
    vehicleModel: b.vehicleModel ?? b.VehicleModel ?? "",
    vehicleYearFrom: b.vehicleYearFrom ?? b.VehicleYearFrom ?? null,
    vehicleYearTo: b.vehicleYearTo ?? b.VehicleYearTo ?? null,
    isActive: Boolean(b.isActive ?? b.IsActive ?? true),
    items,
    originalPrice,
    bundlePrice,
    savingsAmount,
    createdAt: b.createdAt ?? b.CreatedAt ?? null,
  };
}

function mapCatalogPart(p) {
  return {
    id: Number(p.id ?? p.Id),
    name: p.name ?? p.Name ?? "",
    sku: p.sku ?? p.Sku ?? "",
    price: Number(p.price ?? p.Price ?? 0),
    quantityInStock: Number(p.quantityInStock ?? p.QuantityInStock ?? 0),
    imageUrl: p.imageUrl ?? p.ImageUrl ?? "",
    categoryName:
      p.categoryName ?? p.CategoryName ?? p.category?.name ?? p.Category?.Name ?? "",
  };
}

export default function Bundles() {
  const { user } = useAuth();
  const { t, formatCurrency } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [rawBundles, setRawBundles] = useState([]);
  const [catalogParts, setCatalogParts] = useState([]);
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
    name: "",
    description: "",
    discountPercent: "15",
    vehicleMake: "",
    vehicleModel: "",
    vehicleYearFrom: "",
    vehicleYearTo: "",
    items: [{ partId: "", quantity: 1 }],
  });

  const partsById = useMemo(() => {
    const map = {};
    catalogParts.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [catalogParts]);

  const bundles = useMemo(
    () => rawBundles.map((b) => mapBundle(b, partsById)),
    [rawBundles, partsById]
  );

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [bundlesRes, partsRes] = await Promise.all([
        http.get("/api/admin/bundles"),
        http.get("/api/parts", { params: { page: 1, pageSize: 100 } }).catch(() => ({ data: [] })),
      ]);

      const bItems = Array.isArray(bundlesRes.data)
        ? bundlesRes.data
        : Array.isArray(bundlesRes.data?.items)
        ? bundlesRes.data.items
        : [];
      setRawBundles(bItems);

      const pItems = Array.isArray(partsRes.data)
        ? partsRes.data
        : Array.isArray(partsRes.data?.items)
        ? partsRes.data.items
        : [];
      setCatalogParts(pItems.map(mapCatalogPart));
    } catch (err) {
      setError(t("bundles.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stats = useMemo(() => {
    const total = bundles.length;
    const active = bundles.filter((b) => b.isActive).length;
    const avgDiscount =
      total > 0 ? bundles.reduce((sum, b) => sum + b.discountPercent, 0) / total : 0;
    const totalSavings = bundles.reduce((sum, b) => sum + b.savingsAmount, 0);
    return { total, active, avgDiscount, totalSavings };
  }, [bundles]);

  const filteredBundles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bundles.filter((b) => {
      if (statusFilter === "active" && !b.isActive) return false;
      if (statusFilter === "inactive" && b.isActive) return false;
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.description.toLowerCase().includes(q) ||
        b.vehicleMake.toLowerCase().includes(q) ||
        b.vehicleModel.toLowerCase().includes(q) ||
        b.items.some(
          (it) =>
            it.partName.toLowerCase().includes(q) || it.sku.toLowerCase().includes(q)
        )
      );
    });
  }, [bundles, statusFilter, search]);

  const openCreateModal = () => {
    setFormError("");
    setFormState({
      name: "",
      description: "",
      discountPercent: "15",
      vehicleMake: "",
      vehicleModel: "",
      vehicleYearFrom: "",
      vehicleYearTo: "",
      items: [{ partId: catalogParts[0]?.id ? String(catalogParts[0].id) : "", quantity: 1 }],
    });
    setShowCreate(true);
  };

  const handleField = (field) => (e) => {
    setFormState((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const updateItemRow = (index, field, value) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.map((row, idx) =>
        idx === index ? { ...row, [field]: value } : row
      ),
    }));
  };

  const addItemRow = () => {
    setFormState((prev) => ({
      ...prev,
      items: [...prev.items, { partId: "", quantity: 1 }],
    }));
  };

  const removeItemRow = (index) => {
    setFormState((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((_, idx) => idx !== index) : prev.items,
    }));
  };

  // Live preview calculations inside Create modal
  const livePreview = useMemo(() => {
    const discountPct = Math.min(Math.max(Number(formState.discountPercent || 0), 0), 100);
    let original = 0;
    let totalUnits = 0;
    for (const row of formState.items) {
      const part = partsById[Number(row.partId)];
      const qty = Math.max(0, Number(row.quantity || 0));
      if (part && qty > 0) {
        original += part.price * qty;
        totalUnits += qty;
      }
    }
    const finalPrice = original * (1 - discountPct / 100);
    const savings = Math.max(0, original - finalPrice);
    return { original, finalPrice, savings, discountPct, totalUnits };
  }, [formState.items, formState.discountPercent, partsById]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");

    const name = formState.name.trim();
    const discountPercent = Number(formState.discountPercent);
    const yearFromRaw = formState.vehicleYearFrom.trim();
    const yearToRaw = formState.vehicleYearTo.trim();
    const vehicleYearFrom = yearFromRaw ? Number(yearFromRaw) : null;
    const vehicleYearTo = yearToRaw ? Number(yearToRaw) : null;

    if (!name) {
      setFormError(t("bundles.validationName"));
      return;
    }
    if (!Number.isFinite(discountPercent) || discountPercent <= 0 || discountPercent > 90) {
      setFormError(t("bundles.validationDiscount"));
      return;
    }
    if (
      (yearFromRaw && (!Number.isInteger(vehicleYearFrom) || vehicleYearFrom < 1950 || vehicleYearFrom > 2035)) ||
      (yearToRaw && (!Number.isInteger(vehicleYearTo) || vehicleYearTo < 1950 || vehicleYearTo > 2035))
    ) {
      setFormError(t("products.validationYearRange"));
      return;
    }
    if (vehicleYearFrom && vehicleYearTo && vehicleYearFrom > vehicleYearTo) {
      setFormError(t("products.validationYears"));
      return;
    }

    // Merge duplicate partIds cleanly
    const mergedMap = new Map();
    for (const row of formState.items) {
      const partId = Number(row.partId);
      const qty = Number(row.quantity);
      if (!Number.isInteger(partId) || partId <= 0) continue;
      if (!Number.isInteger(qty) || qty < 1) {
        setFormError(t("bundles.validationQuantity"));
        return;
      }
      mergedMap.set(partId, (mergedMap.get(partId) || 0) + qty);
    }

    const items = Array.from(mergedMap.entries()).map(([partId, quantity]) => ({
      partId,
      quantity,
    }));

    if (items.length === 0) {
      setFormError(t("bundles.validationItems"));
      return;
    }

    const payload = {
      name,
      description: formState.description.trim() || "",
      discountPercent,
      vehicleMake: formState.vehicleMake.trim() || null,
      vehicleModel: formState.vehicleModel.trim() || null,
      vehicleYearFrom,
      vehicleYearTo,
      items,
    };

    setSaving(true);
    try {
      const res = await http.post("/api/admin/bundles", payload);
      const created = res.data && typeof res.data === "object" ? { ...payload, ...res.data } : payload;
      setRawBundles((prev) => [created, ...prev]);
      notify(t("bundles.createdSuccess", { name }), "success");
      setShowCreate(false);
    } catch (err) {
      setFormError(t("bundles.createFailed", { error: readApiError(err) }));
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (bundle) => {
    setTogglingId(bundle.id);
    try {
      const res = await http.patch(`/api/admin/bundles/${bundle.id}/toggle`);
      const nextActive =
        res.data?.isActive !== undefined
          ? Boolean(res.data.isActive)
          : res.data?.IsActive !== undefined
          ? Boolean(res.data.IsActive)
          : !bundle.isActive;
      setRawBundles((prev) =>
        prev.map((b) =>
          (b.id ?? b.Id) === bundle.id ? { ...b, isActive: nextActive, IsActive: nextActive } : b
        )
      );
      notify(
        nextActive
          ? t("bundles.activatedToast", { name: bundle.name })
          : t("bundles.pausedToast", { name: bundle.name }),
        nextActive ? "success" : "warning"
      );
    } catch (err) {
      notify(t("bundles.toggleFailed", { error: readApiError(err) }), "error");
    } finally {
      setTogglingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/admin/bundles/${deleteTarget.id}`);
      setRawBundles((prev) => prev.filter((b) => (b.id ?? b.Id) !== deleteTarget.id));
      notify(t("bundles.deletedSuccess", { name: deleteTarget.name }), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("bundles.deleteFailed", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (!filteredBundles.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("common.id") },
      { key: "name", label: t("bundles.colBundle") },
      { key: "description", label: t("products.fieldDesc") },
      {
        key: "vehicleMake",
        label: t("products.colCompatibility"),
        format: (_, row) => formatCompatibility(row, t("common.universal")).label,
      },
      {
        key: "items",
        label: t("bundles.colParts"),
        format: (its) =>
          (its || [])
            .map((it) => `${it.quantity}x ${it.sku || it.partName}`)
            .join("; "),
      },
      { key: "originalPrice", label: `${t("bundles.originalTotal")} (EUR)`, format: (v) => Number(v || 0).toFixed(2) },
      { key: "discountPercent", label: `${t("bundles.colSavings")} (%)` },
      { key: "bundlePrice", label: `${t("bundles.bundlePrice")} (EUR)`, format: (v) => Number(v || 0).toFixed(2) },
      {
        key: "isActive",
        label: t("orders.colStatus"),
        format: (v) => (v ? t("bundles.status.active") : t("bundles.status.inactive")),
      },
    ];
    downloadCsv(`bundles-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredBundles);
    notify(t("common.exportedCsv", { count: filteredBundles.length }), "success");
  };

  const kpiCards = [
    {
      key: "total",
      label: t("bundles.kpiTotal"),
      value: stats.total,
      meta: t("bundles.kpiTotalMeta"),
      tone: "primary",
      Icon: FiLayers,
    },
    {
      key: "active",
      label: t("bundles.kpiActive"),
      value: stats.active,
      meta: t("bundles.kpiActiveMeta"),
      tone: "emerald",
      Icon: FiCheckCircle,
    },
    {
      key: "avg-disc",
      label: t("bundles.kpiAvgDiscount"),
      value: stats.total > 0 ? `${stats.avgDiscount.toFixed(1)}%` : "—",
      meta: t("bundles.kpiAvgDiscountMeta"),
      tone: "sky",
      Icon: FiPercent,
    },
    {
      key: "savings",
      label: t("bundles.kpiTotalSavings"),
      value: formatCurrency(stats.totalSavings),
      meta: t("bundles.kpiTotalSavingsMeta"),
      tone: "amber",
      Icon: FiPackage,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("bundles.title")}</h1>
          <p className="adm-page-subtitle">{t("bundles.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredBundles.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadData}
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
              <span>{t("bundles.newBundle")}</span>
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
                {loading ? <span className="adm-skeleton" style={{ width: 84, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("bundles.filterAria")}>
            {["all", "active", "inactive"].map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-filter-chip${statusFilter === st ? " is-active" : ""}`}
                onClick={() => setStatusFilter(st)}
              >
                {t(`bundles.filters.${st}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("bundles.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("bundles.searchAria")}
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
                <th style={{ minWidth: 230 }}>{t("bundles.colBundle")}</th>
                <th style={{ minWidth: 220 }}>{t("bundles.colParts")}</th>
                <th style={{ minWidth: 160 }}>{t("products.colCompatibility")}</th>
                <th className="text-end text-nowrap">{t("bundles.colPricing")}</th>
                <th className="text-nowrap">{t("orders.colStatus")}</th>
                {isAdmin && (
                  <th className="text-end text-nowrap" style={{ width: 120 }}>
                    {t("common.actions")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 180, height: 16 }} />
                      <div className="adm-skeleton" style={{ width: 130, height: 12 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 180, height: 22 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 120, height: 22, borderRadius: 999 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 96, height: 24 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 76, height: 22, borderRadius: 999 }} /></td>
                    {isAdmin && (
                      <td className="text-end"><span className="adm-skeleton" style={{ width: 76, height: 28 }} /></td>
                    )}
                  </tr>
                ))
              ) : filteredBundles.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiLayers />
                      </div>
                      <div className="adm-empty-title">{t("bundles.noBundlesTitle")}</div>
                      <div className="adm-empty-desc">
                        {statusFilter !== "all" || search.trim()
                          ? t("bundles.noBundlesFilterDesc")
                          : t("bundles.noBundlesEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredBundles.map((bundle) => {
                  const compat = formatCompatibility(bundle, t("common.universal"));
                  const isToggling = togglingId === bundle.id;

                  return (
                    <tr key={bundle.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <ProductThumb
                            src={bundle.items[0]?.imageUrl || ""}
                            alt={bundle.name}
                            categoryName={
                              bundle.items[0]?.categoryName || bundle.items[0]?.partName || bundle.name
                            }
                            size={40}
                          />
                          <div className="adm-min-w-0">
                            <div className="fw-semibold">{bundle.name}</div>
                            {bundle.description && (
                              <div className="small text-muted text-truncate" style={{ maxWidth: 230 }}>
                                {bundle.description}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <div className="d-flex flex-wrap gap-1">
                          {bundle.items.map((it, idx) => (
                            <span
                              key={`${it.partId}-${idx}`}
                              className="adm-code-chip"
                              title={it.partName}
                            >
                              {it.quantity}× {it.sku || it.partName}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`adm-compat-pill ${
                            compat.isUniversal ? "is-universal" : "is-specific"
                          }`}
                          title={compat.label}
                        >
                          <FaCarSide size={11} aria-hidden="true" />
                          <span>{compat.label}</span>
                        </span>
                      </td>

                      <td className="text-end text-nowrap">
                        <div className="d-flex flex-column align-items-end gap-1">
                          <div className="d-flex align-items-center gap-2">
                            {bundle.originalPrice > bundle.bundlePrice && (
                              <span className="small text-muted text-decoration-line-through tabular-nums">
                                {formatCurrency(bundle.originalPrice)}
                              </span>
                            )}
                            <span className="fw-bold tabular-nums">
                              {formatCurrency(bundle.bundlePrice)}
                            </span>
                          </div>
                          <span
                            className="adm-pill adm-pill-emerald tabular-nums"
                            style={{ padding: "1px 8px", fontSize: "0.7rem" }}
                          >
                            -{bundle.discountPercent}%
                          </span>
                        </div>
                      </td>

                      <td>
                        <span
                          className={`adm-pill ${
                            bundle.isActive ? "adm-pill-emerald" : "adm-pill-neutral"
                          }`}
                        >
                          <span className="adm-pill-dot" />
                          {bundle.isActive
                            ? t("bundles.status.active")
                            : t("bundles.status.inactive")}
                        </span>
                      </td>

                      {isAdmin && (
                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2">
                            <Button
                              size="sm"
                              variant={bundle.isActive ? "outline-warning" : "outline-success"}
                              disabled={isToggling}
                              title={
                                bundle.isActive
                                  ? t("bundles.pauseTitle")
                                  : t("bundles.activateTitle")
                              }
                              aria-label={
                                bundle.isActive
                                  ? t("bundles.pauseTitle")
                                  : t("bundles.activateTitle")
                              }
                              onClick={() => handleToggle(bundle)}
                            >
                              {isToggling ? (
                                <Spinner size="sm" animation="border" />
                              ) : bundle.isActive ? (
                                <FiToggleRight size={15} />
                              ) : (
                                <FiToggleLeft size={15} />
                              )}
                            </Button>

                            <Button
                              size="sm"
                              variant="outline-danger"
                              title={t("bundles.deleteTitle")}
                              aria-label={`${t("bundles.deleteTitle")} ${bundle.name}`}
                              onClick={() => setDeleteTarget(bundle)}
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
            {t("common.showing")} <strong>{filteredBundles.length}</strong>{" "}
            {t("common.of")} <strong>{bundles.length}</strong> {t("bundles.showingSummary")}
          </small>
        </div>
      </div>

      {/* Create Bundle Modal */}
      <Modal
        show={showCreate}
        onHide={() => !saving && setShowCreate(false)}
        centered
        size="lg"
      >
        <Form onSubmit={handleCreate}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>{t("bundles.createModalTitle")}</Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {formError && (
              <Alert variant="danger" className="py-2 small">
                {formError}
              </Alert>
            )}

            <Row className="g-3">
              <Col md={8}>
                <Form.Group controlId="bundle-name">
                  <Form.Label className="small fw-semibold">{t("bundles.fieldName")} *</Form.Label>
                  <Form.Control
                    value={formState.name}
                    onChange={handleField("name")}
                    placeholder={t("bundles.fieldNamePlaceholder")}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={4}>
                <Form.Group controlId="bundle-discount">
                  <Form.Label className="small fw-semibold">
                    {t("bundles.fieldDiscount")} *
                  </Form.Label>
                  <Form.Control
                    type="number"
                    min="1"
                    max="90"
                    step="1"
                    value={formState.discountPercent}
                    onChange={handleField("discountPercent")}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group controlId="bundle-desc">
                  <Form.Label className="small fw-semibold">{t("products.fieldDesc")}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={formState.description}
                    onChange={handleField("description")}
                    placeholder={t("bundles.fieldDescPlaceholder")}
                  />
                </Form.Group>
              </Col>

              {/* Vehicle Compatibility */}
              <Col md={12}>
                <div className="adm-compat-section">
                  <div className="d-flex align-items-center justify-content-between flex-wrap gap-1 mb-2">
                    <div className="small fw-semibold d-flex align-items-center gap-2">
                      <FaCarSide size={13} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                      <span>{t("products.compatibilityHeading")}</span>
                    </div>
                    <span className="text-muted" style={{ fontSize: "0.75rem" }}>
                      {t("products.compatibilityHint")}
                    </span>
                  </div>
                  <Row className="g-2">
                    <Col sm={6} md={4}>
                      <Form.Control
                        size="sm"
                        value={formState.vehicleMake}
                        onChange={handleField("vehicleMake")}
                        placeholder={t("products.fieldVehicleMakePlaceholder")}
                        aria-label={t("products.fieldVehicleMake")}
                      />
                    </Col>
                    <Col sm={6} md={4}>
                      <Form.Control
                        size="sm"
                        value={formState.vehicleModel}
                        onChange={handleField("vehicleModel")}
                        placeholder={t("products.fieldVehicleModelPlaceholder")}
                        aria-label={t("products.fieldVehicleModel")}
                      />
                    </Col>
                    <Col xs={6} md={2}>
                      <Form.Control
                        size="sm"
                        type="number"
                        min="1950"
                        max="2035"
                        value={formState.vehicleYearFrom}
                        onChange={handleField("vehicleYearFrom")}
                        placeholder={t("products.fieldYearFrom")}
                        aria-label={t("products.fieldYearFrom")}
                      />
                    </Col>
                    <Col xs={6} md={2}>
                      <Form.Control
                        size="sm"
                        type="number"
                        min="1950"
                        max="2035"
                        value={formState.vehicleYearTo}
                        onChange={handleField("vehicleYearTo")}
                        placeholder={t("products.fieldYearTo")}
                        aria-label={t("products.fieldYearTo")}
                      />
                    </Col>
                  </Row>
                </div>
              </Col>

              {/* Dynamic Part + Quantity Picker */}
              <Col md={12}>
                <div className="d-flex align-items-center justify-content-between mb-2">
                  <div className="small fw-semibold">{t("bundles.itemsHeading")} *</div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline-primary"
                    className="d-inline-flex align-items-center gap-1"
                    onClick={addItemRow}
                  >
                    <FiPlus size={14} aria-hidden="true" />
                    <span>{t("bundles.addPart")}</span>
                  </Button>
                </div>

                <div className="d-flex flex-column gap-2">
                  {formState.items.map((row, idx) => (
                    <div className="adm-bundle-picker-row" key={idx}>
                      <Form.Select
                        size="sm"
                        value={row.partId}
                        onChange={(e) => updateItemRow(idx, "partId", e.target.value)}
                        aria-label={t("bundles.selectPart")}
                        className="flex-grow-1"
                      >
                        <option value="">{t("bundles.selectPart")}</option>
                        {catalogParts.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.sku} — {p.name} ({formatCurrency(p.price)})
                          </option>
                        ))}
                      </Form.Select>

                      <Form.Control
                        size="sm"
                        type="number"
                        min="1"
                        step="1"
                        style={{ width: 82 }}
                        value={row.quantity}
                        onChange={(e) => updateItemRow(idx, "quantity", e.target.value)}
                        aria-label={t("orders.colQty")}
                      />

                      <Button
                        type="button"
                        size="sm"
                        variant="outline-danger"
                        disabled={formState.items.length === 1}
                        onClick={() => removeItemRow(idx)}
                        aria-label={t("bundles.removePart")}
                      >
                        <FiTrash2 size={14} />
                      </Button>
                    </div>
                  ))}
                </div>
              </Col>

              {/* Live Price & Savings Preview */}
              <Col md={12}>
                <div className="adm-bundle-preview">
                  <div className="adm-bundle-preview-item">
                    <span className="adm-bundle-preview-label">{t("bundles.originalTotal")}</span>
                    <span className="adm-bundle-preview-val text-muted text-decoration-line-through tabular-nums">
                      {formatCurrency(livePreview.original)}
                    </span>
                  </div>
                  <div className="adm-bundle-preview-item">
                    <span className="adm-bundle-preview-label">{t("bundles.savingsLabel")}</span>
                    <span className="adm-bundle-preview-val text-success tabular-nums">
                      -{formatCurrency(livePreview.savings)} ({livePreview.discountPct}%)
                    </span>
                  </div>
                  <div className="adm-bundle-preview-item">
                    <span className="adm-bundle-preview-label">{t("bundles.bundlePrice")}</span>
                    <span className="adm-bundle-preview-val is-final tabular-nums">
                      {formatCurrency(livePreview.finalPrice)}
                    </span>
                  </div>
                </div>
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
                t("bundles.createBtn")
              )}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Confirm Delete Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("bundles.deleteModalTitle")}
        message={
          deleteTarget
            ? t("bundles.deleteModalMessage", { name: deleteTarget.name })
            : ""
        }
        confirmLabel={t("bundles.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
