import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Button,
  Modal,
  Form,
  InputGroup,
  Pagination,
  Alert,
  Spinner,
  Row,
  Col,
} from "react-bootstrap";
import {
  FiPlus,
  FiSearch,
  FiEdit2,
  FiTrash2,
  FiPackage,
  FiX,
  FiRefreshCw,
  FiUploadCloud,
  FiInfo,
  FiDownload,
  FiStar,
  FiCheck,
} from "react-icons/fi";
import { FaCarSide } from "react-icons/fa";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import http from "../api/http";
import ProductThumb from "../components/ProductThumb";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

function readApiError(err) {
  const r = err?.response;
  if (!r) return err?.message || "Network error";
  if (typeof r.data === "string") return r.data;
  if (r.data?.message) return r.data.message;
  if (r.data?.detail) return r.data.detail;
  if (r.data?.title) return r.data.title;
  try {
    return JSON.stringify(r.data);
  } catch {
    return `HTTP ${r.status}`;
  }
}

function formatCompatibility(part, universalLabel) {
  const make = (part.vehicleMake || "").trim();
  const model = (part.vehicleModel || "").trim();
  const from = part.vehicleYearFrom;
  const to = part.vehicleYearTo;

  const namePart = [make, model].filter(Boolean).join(" ");
  let yearPart = "";
  if (from && to) yearPart = from === to ? `${from}` : `${from}–${to}`;
  else if (from) yearPart = `${from}+`;
  else if (to) yearPart = `≤${to}`;

  if (!namePart && !yearPart) {
    return { label: universalLabel, isUniversal: true };
  }
  return {
    label: [namePart, yearPart ? `(${yearPart})` : ""].filter(Boolean).join(" "),
    isUniversal: false,
  };
}

function mapProduct(p) {
  return {
    id: p.id ?? p.Id,
    name: p.name ?? p.Name ?? "",
    sku: p.sku ?? p.Sku ?? "",
    description: p.description ?? p.Description ?? "",
    imageUrl: p.imageUrl ?? p.ImageUrl ?? "",
    price: Number(p.price ?? p.Price ?? 0),
    quantityInStock: Number(p.quantityInStock ?? p.QuantityInStock ?? 0),
    categoryId: p.categoryId ?? p.CategoryId ?? "",
    categoryName:
      p.categoryName ?? p.CategoryName ?? p.category?.name ?? p.Category?.Name ?? "",
    vehicleMake: p.vehicleMake ?? p.VehicleMake ?? "",
    vehicleModel: p.vehicleModel ?? p.VehicleModel ?? "",
    vehicleYearFrom: p.vehicleYearFrom ?? p.VehicleYearFrom ?? null,
    vehicleYearTo: p.vehicleYearTo ?? p.VehicleYearTo ?? null,
    brand: p.brand ?? p.Brand ?? "",
    oemNumber: p.oemNumber ?? p.OemNumber ?? "",
    warrantyMonths: p.warrantyMonths ?? p.WarrantyMonths ?? null,
    averageRating: Number(p.averageRating ?? p.AverageRating ?? 0),
    reviewCount: Number(p.reviewCount ?? p.ReviewCount ?? 0),
  };
}

export default function Products() {
  const { user } = useAuth();
  const { t, formatCurrency } = useI18n();
  const { toasts, notify, dismiss } = useToasts();
  const [searchParams, setSearchParams] = useSearchParams();
  const lowStockOnly = searchParams.get("stock") === "low";

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");
  const canEdit = isAdmin || roles.includes("SalesAssistant");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [uploadStatus, setUploadStatus] = useState({ enabled: false, provider: "none" });
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [formState, setFormState] = useState({
    name: "",
    sku: "",
    description: "",
    imageUrl: "",
    categoryId: "",
    price: "",
    stock: "",
    vehicleMake: "",
    vehicleModel: "",
    vehicleYearFrom: "",
    vehicleYearTo: "",
    brand: "",
    oemNumber: "",
    warrantyMonths: "",
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ done: 0, total: 0 });

  const [inlineStockId, setInlineStockId] = useState(null);
  const [inlineStockVal, setInlineStockVal] = useState("");
  const [inlineSaving, setInlineSaving] = useState(false);

  const getStockMeta = (qty) => {
    const n = Number(qty ?? 0);
    if (n <= 0) return { label: t("products.outOfStock"), cls: "adm-pill adm-pill-rose" };
    if (n <= 5) return { label: t("products.lowStock", { count: n }), cls: "adm-pill adm-pill-amber" };
    return { label: t("products.inStock", { count: n }), cls: "adm-pill adm-pill-emerald" };
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    (async () => {
      try {
        const res = await http.get("/api/categories");
        const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
        setCategories(items.map((c) => ({ id: c.id ?? c.Id, name: c.name ?? c.Name })));
      } catch {
        notify(t("products.categoriesLoadWarn"), "warning");
      }
    })();

    (async () => {
      try {
        const res = await http.get("/api/parts/upload-status");
        setUploadStatus({
          enabled: Boolean(res.data?.enabled),
          provider: res.data?.provider || "none",
        });
      } catch {
        setUploadStatus({ enabled: false, provider: "none" });
      }
    })();
  }, [notify, t]);

  const clearLowStockFilter = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("stock");
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (lowStockOnly) {
        const batchSize = 100;
        const maxPages = 20;
        const allItems = [];
        let fetchedTotal = 0;

        for (let p = 1; p <= maxPages; p += 1) {
          const res = await http.get("/api/parts", {
            params: {
              page: p,
              pageSize: batchSize,
              q: debouncedSearch || undefined,
              categoryId: categoryFilter || undefined,
              sort: sort || undefined,
            },
          });

          const batch = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
          allItems.push(...batch.map(mapProduct));

          let headerTotal = Number(res.headers?.["x-total-count"]);
          if (!Number.isFinite(headerTotal) || headerTotal <= 0) {
            const bodyTotal = res.data?.total ?? res.data?.Total;
            headerTotal = Number(bodyTotal) || 0;
          }
          fetchedTotal = Math.max(fetchedTotal, headerTotal);

          if (batch.length < batchSize || (fetchedTotal > 0 && allItems.length >= fetchedTotal)) {
            break;
          }
        }

        const filtered = allItems
          .filter((item) => item.quantityInStock <= 10)
          .sort((a, b) => a.quantityInStock - b.quantityInStock);
        const start = (page - 1) * pageSize;
        setProducts(filtered.slice(start, start + pageSize));
        setTotal(filtered.length);
      } else {
        const res = await http.get("/api/parts", {
          params: {
            page,
            pageSize,
            q: debouncedSearch || undefined,
            categoryId: categoryFilter || undefined,
            sort: sort || undefined,
          },
        });

        const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
        const mapped = items.map(mapProduct);

        let totalCount = Number(res.headers?.["x-total-count"]);
        if (!Number.isFinite(totalCount) || totalCount <= 0) {
          const bodyTotal = res.data?.total ?? res.data?.Total;
          totalCount = Number(bodyTotal) || 0;
        }
        setTotal(totalCount);
        setProducts(mapped);
      }
    } catch (err) {
      setError(t("products.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, categoryFilter, sort, lowStockOnly, t]);

  useEffect(() => {
    loadProducts();
    setSelectedIds([]);
  }, [loadProducts]);

  const categoryMap = useMemo(() => {
    const map = {};
    categories.forEach((c) => {
      map[String(c.id)] = c.name;
    });
    return map;
  }, [categories]);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const firstItem = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const lastItem = Math.min(page * pageSize, total);

  const openModal = (product = null) => {
    setEditingProduct(product);
    setFormError("");
    setDragActive(false);
    setFormState({
      name: product?.name ?? "",
      sku: product?.sku ?? "",
      description: product?.description ?? "",
      imageUrl: product?.imageUrl ?? "",
      categoryId:
        product?.categoryId !== undefined && product?.categoryId !== ""
          ? String(product.categoryId)
          : "",
      price: product?.price !== undefined ? String(product.price) : "",
      stock: product?.quantityInStock !== undefined ? String(product.quantityInStock) : "",
      vehicleMake: product?.vehicleMake ?? "",
      vehicleModel: product?.vehicleModel ?? "",
      vehicleYearFrom: product?.vehicleYearFrom ? String(product.vehicleYearFrom) : "",
      vehicleYearTo: product?.vehicleYearTo ? String(product.vehicleYearTo) : "",
      brand: product?.brand ?? "",
      oemNumber: product?.oemNumber ?? "",
      warrantyMonths:
        product?.warrantyMonths !== null && product?.warrantyMonths !== undefined
          ? String(product.warrantyMonths)
          : "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving || uploading) return;
    setShowModal(false);
    setEditingProduct(null);
    setFormError("");
  };

  const handleField = (field) => (e) => {
    const value = e.target.value;
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageFile = async (file) => {
    if (!file) return;
    if (!uploadStatus.enabled) {
      notify(t("products.uploadUnavailable"), "warning");
      return;
    }
    if (!file.type?.startsWith("image/")) {
      notify(t("products.uploadInvalidType"), "error");
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      notify(t("products.uploadTooLarge"), "error");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    try {
      const res = await http.post("/api/parts/upload-image", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const uploadedUrl = res.data?.url ?? res.data?.Url;
      if (uploadedUrl) {
        setFormState((prev) => ({ ...prev, imageUrl: uploadedUrl }));
        notify(t("products.uploadSuccess"), "success");
      } else {
        notify(t("products.uploadFailed", { error: "Missing URL in response" }), "error");
      }
    } catch (err) {
      if (err?.response?.status === 503) {
        setUploadStatus({ enabled: false, provider: "none" });
        notify(t("products.uploadUnavailable"), "warning");
      } else {
        notify(t("products.uploadFailed", { error: readApiError(err) }), "error");
      }
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) handleImageFile(file);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");

    const yearFromRaw = formState.vehicleYearFrom.trim();
    const yearToRaw = formState.vehicleYearTo.trim();
    const warrantyRaw = formState.warrantyMonths.trim();
    const vehicleYearFrom = yearFromRaw ? Number(yearFromRaw) : null;
    const vehicleYearTo = yearToRaw ? Number(yearToRaw) : null;
    const warrantyMonths = warrantyRaw ? Number(warrantyRaw) : null;

    const payload = {
      name: formState.name.trim(),
      sku: formState.sku.trim(),
      description: formState.description.trim(),
      imageUrl: formState.imageUrl.trim() || null,
      price: Number(formState.price),
      quantityInStock: Number(formState.stock),
      categoryId: Number(formState.categoryId),
      vehicleMake: formState.vehicleMake.trim() || null,
      vehicleModel: formState.vehicleModel.trim() || null,
      vehicleYearFrom: Number.isInteger(vehicleYearFrom) ? vehicleYearFrom : null,
      vehicleYearTo: Number.isInteger(vehicleYearTo) ? vehicleYearTo : null,
      brand: formState.brand.trim() || null,
      oemNumber: formState.oemNumber.trim() || null,
      warrantyMonths: Number.isInteger(warrantyMonths) ? warrantyMonths : null,
    };

    if (!payload.name || (!editingProduct && !payload.sku)) {
      setFormError(t("products.validationNameSku"));
      return;
    }
    if (!Number.isFinite(payload.price) || payload.price < 0) {
      setFormError(t("products.validationPrice"));
      return;
    }
    if (!Number.isInteger(payload.quantityInStock) || payload.quantityInStock < 0) {
      setFormError(t("products.validationStock"));
      return;
    }
    if (!Number.isInteger(payload.categoryId) || payload.categoryId <= 0) {
      setFormError(t("products.validationCategory"));
      return;
    }
    if (
      (yearFromRaw && (!Number.isInteger(vehicleYearFrom) || vehicleYearFrom < 1950 || vehicleYearFrom > 2035)) ||
      (yearToRaw && (!Number.isInteger(vehicleYearTo) || vehicleYearTo < 1950 || vehicleYearTo > 2035))
    ) {
      setFormError(t("products.validationYearRange"));
      return;
    }
    if (payload.vehicleYearFrom && payload.vehicleYearTo && payload.vehicleYearFrom > payload.vehicleYearTo) {
      setFormError(t("products.validationYears"));
      return;
    }
    if (
      warrantyRaw &&
      (!Number.isInteger(warrantyMonths) || warrantyMonths < 0 || warrantyMonths > 120)
    ) {
      setFormError(t("products.validationWarranty"));
      return;
    }

    setSaving(true);
    try {
      const resolvedCategoryName = categoryMap[String(payload.categoryId)] || "";

      if (editingProduct) {
        await http.put(`/api/parts/${editingProduct.id}`, {
          name: payload.name,
          description: payload.description,
          imageUrl: payload.imageUrl,
          price: payload.price,
          quantityInStock: payload.quantityInStock,
          categoryId: payload.categoryId,
          vehicleMake: payload.vehicleMake,
          vehicleModel: payload.vehicleModel,
          vehicleYearFrom: payload.vehicleYearFrom,
          vehicleYearTo: payload.vehicleYearTo,
          brand: payload.brand,
          oemNumber: payload.oemNumber,
          warrantyMonths: payload.warrantyMonths,
        });
        setProducts((prev) =>
          prev.map((p) =>
            p.id === editingProduct.id
              ? {
                  ...p,
                  name: payload.name,
                  description: payload.description,
                  imageUrl: payload.imageUrl || "",
                  price: payload.price,
                  quantityInStock: payload.quantityInStock,
                  categoryId: payload.categoryId,
                  categoryName: resolvedCategoryName || p.categoryName,
                  vehicleMake: payload.vehicleMake || "",
                  vehicleModel: payload.vehicleModel || "",
                  vehicleYearFrom: payload.vehicleYearFrom,
                  vehicleYearTo: payload.vehicleYearTo,
                  brand: payload.brand || "",
                  oemNumber: payload.oemNumber || "",
                  warrantyMonths: payload.warrantyMonths,
                }
              : p
          )
        );
        notify(t("products.updatedSuccess", { name: payload.name }), "success");
      } else {
        const { data: created } = await http.post("/api/parts", payload);
        const mapped = mapProduct({
          ...payload,
          ...created,
          categoryName: created?.categoryName ?? created?.CategoryName ?? resolvedCategoryName,
        });
        setProducts((prev) => [mapped, ...prev]);
        setTotal((prev) => prev + 1);
        notify(t("products.createdSuccess", { name: mapped.name }), "success");
      }
      setShowModal(false);
      setEditingProduct(null);
    } catch (err) {
      setFormError(t("products.saveError", { error: readApiError(err) }));
    } finally {
      setSaving(false);
    }
  };

  const startInlineStockEdit = (part) => {
    if (!isAdmin || inlineSaving) return;
    setInlineStockId(part.id);
    setInlineStockVal(String(part.quantityInStock));
  };

  const cancelInlineStockEdit = () => {
    setInlineStockId(null);
    setInlineStockVal("");
  };

  const saveInlineStock = async (part) => {
    if (inlineSaving || inlineStockId !== part.id) return;
    const trimmed = inlineStockVal.trim();
    const nextStock = Number(trimmed);
    if (trimmed === "" || !Number.isInteger(nextStock) || nextStock < 0) {
      notify(t("products.inlineStock.invalid"), "warning");
      return;
    }
    if (nextStock === part.quantityInStock) {
      cancelInlineStockEdit();
      return;
    }

    setInlineSaving(true);
    try {
      await http.put(`/api/parts/${part.id}`, {
        name: part.name,
        description: part.description || "",
        imageUrl: part.imageUrl || null,
        price: part.price,
        quantityInStock: nextStock,
        categoryId: part.categoryId,
        vehicleMake: part.vehicleMake || null,
        vehicleModel: part.vehicleModel || null,
        vehicleYearFrom: part.vehicleYearFrom ?? null,
        vehicleYearTo: part.vehicleYearTo ?? null,
        brand: part.brand || null,
        oemNumber: part.oemNumber || null,
        warrantyMonths: part.warrantyMonths ?? null,
      });
      setProducts((prev) =>
        prev.map((p) => (p.id === part.id ? { ...p, quantityInStock: nextStock } : p))
      );
      notify(t("products.inlineStock.updated", { name: part.name, stock: nextStock }), "success");
      cancelInlineStockEdit();
    } catch (err) {
      notify(t("products.saveError", { error: readApiError(err) }), "error");
    } finally {
      setInlineSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/parts/${deleteTarget.id}`);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setTotal((prev) => Math.max(0, prev - 1));
      notify(t("products.deletedSuccess", { name: deleteTarget.name }), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("products.deleteError", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const allVisibleSelected =
    products.length > 0 && products.every((p) => selectedIds.includes(p.id));
  const someVisibleSelected =
    products.some((p) => selectedIds.includes(p.id)) && !allVisibleSelected;

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectedProducts = useMemo(
    () => products.filter((p) => selectedIds.includes(p.id)),
    [products, selectedIds]
  );

  const buildProductCsvColumns = () => [
    { key: "id", label: t("common.id") },
    { key: "name", label: t("products.colProduct") },
    { key: "sku", label: t("products.colSku") },
    { key: "brand", label: t("products.fieldBrand") },
    { key: "oemNumber", label: t("products.fieldOem") },
    {
      key: "categoryName",
      label: t("products.colCategory"),
      format: (v, row) => v || categoryMap[String(row.categoryId)] || "",
    },
    {
      key: "vehicleMake",
      label: t("products.colCompatibility"),
      format: (_, row) => formatCompatibility(row, t("common.universal")).label,
    },
    { key: "warrantyMonths", label: t("products.fieldWarranty") },
    { key: "averageRating", label: t("products.colRating"), format: (v) => Number(v || 0).toFixed(2) },
    { key: "reviewCount", label: t("nav.reviews") },
    { key: "price", label: `${t("products.colPrice")} (EUR)`, format: (v) => Number(v || 0).toFixed(2) },
    { key: "quantityInStock", label: t("products.colStock") },
  ];

  const handleExportCsv = () => {
    if (!products.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    downloadCsv(`products-${new Date().toISOString().slice(0, 10)}.csv`, buildProductCsvColumns(), products);
    notify(t("common.exportedCsv", { count: products.length }), "success");
  };

  const handleExportSelectedCsv = () => {
    if (!selectedProducts.length) return;
    downloadCsv(
      `products-selected-${new Date().toISOString().slice(0, 10)}.csv`,
      buildProductCsvColumns(),
      selectedProducts
    );
    notify(t("common.exportedCsv", { count: selectedProducts.length }), "success");
  };

  const handleBulkRestock = async () => {
    if (!isAdmin || !selectedProducts.length || bulkBusy) return;
    setBulkBusy(true);
    setBulkProgress({ done: 0, total: selectedProducts.length });

    let succeeded = 0;
    let failed = 0;
    const updatedMap = new Map();

    for (let i = 0; i < selectedProducts.length; i += 1) {
      const part = selectedProducts[i];
      const nextStock = part.quantityInStock + 10;
      try {
        await http.put(`/api/parts/${part.id}`, {
          name: part.name,
          description: part.description || "",
          imageUrl: part.imageUrl || null,
          price: part.price,
          quantityInStock: nextStock,
          categoryId: part.categoryId,
          vehicleMake: part.vehicleMake || null,
          vehicleModel: part.vehicleModel || null,
          vehicleYearFrom: part.vehicleYearFrom ?? null,
          vehicleYearTo: part.vehicleYearTo ?? null,
          brand: part.brand || null,
          oemNumber: part.oemNumber || null,
          warrantyMonths: part.warrantyMonths ?? null,
        });
        updatedMap.set(part.id, nextStock);
        succeeded += 1;
      } catch {
        failed += 1;
      }
      setBulkProgress({ done: i + 1, total: selectedProducts.length });
    }

    if (updatedMap.size > 0) {
      setProducts((prev) =>
        prev.map((p) =>
          updatedMap.has(p.id) ? { ...p, quantityInStock: updatedMap.get(p.id) } : p
        )
      );
    }

    setBulkBusy(false);
    setSelectedIds([]);

    if (failed === 0) {
      notify(t("products.bulk.restockSuccess", { count: succeeded }), "success");
    } else {
      notify(t("products.bulk.restockPartial", { ok: succeeded, fail: failed }), "warning", 5500);
    }
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("products.title")}</h1>
          <p className="adm-page-subtitle">{t("products.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || products.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadProducts}
            disabled={loading}
          >
            <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
            <span>{t("common.refresh")}</span>
          </Button>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-adm-primary btn-sm"
              onClick={() => openModal()}
            >
              <FiPlus size={16} aria-hidden="true" />
              <span>{t("products.newProduct")}</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar adm-toolbar-nowrap">
          <InputGroup className="adm-toolbar-search">
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("products.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("products.searchAria")}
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

          <div className="adm-toolbar-filters">
            {lowStockOnly && (
              <button
                type="button"
                className="adm-pill adm-pill-amber border-0 adm-removable-pill"
                onClick={clearLowStockFilter}
                title={t("products.clearLowStockFilter")}
              >
                <span className="adm-pill-dot" />
                <span>{t("products.lowStockFilterPill")}</span>
                <FiX size={12} aria-hidden="true" />
              </button>
            )}
            <Form.Select
              size="sm"
              className="adm-filter-select"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label={t("products.filterCategoryAria")}
            >
              <option value="">{t("products.allCategories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Form.Select>

            <Form.Select
              size="sm"
              className="adm-filter-select"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label={t("products.sortAria")}
            >
              <option value="">{t("products.sortDefault")}</option>
              <option value="name">{t("products.sortName")}</option>
              <option value="price">{t("products.sortPriceAsc")}</option>
              <option value="price_desc">{t("products.sortPriceDesc")}</option>
              <option value="newest">{t("products.sortNewest")}</option>
            </Form.Select>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {selectedIds.length > 0 && (
          <div className="adm-bulk-bar" role="region" aria-label={t("products.bulk.barLabel")}>
            <div className="d-flex align-items-center gap-2">
              <span className="adm-pill adm-pill-primary tabular-nums">
                {t("products.bulk.selectedCount", { count: selectedIds.length })}
              </span>
              {bulkBusy && (
                <span className="small text-muted tabular-nums">
                  {t("products.bulk.progress", { done: bulkProgress.done, total: bulkProgress.total })}
                </span>
              )}
            </div>
            <div className="d-flex align-items-center gap-2 flex-wrap">
              <Button
                size="sm"
                variant="outline-secondary"
                className="d-inline-flex align-items-center gap-1 adm-btn-surface"
                onClick={handleExportSelectedCsv}
                disabled={bulkBusy}
              >
                <FiDownload size={13} aria-hidden="true" />
                <span>{t("products.bulk.exportSelected")}</span>
              </Button>
              {isAdmin && (
                <button
                  type="button"
                  className="btn btn-adm-primary btn-sm"
                  onClick={handleBulkRestock}
                  disabled={bulkBusy}
                >
                  {bulkBusy ? (
                    <>
                      <Spinner size="sm" animation="border" />
                      <span>{t("common.working")}</span>
                    </>
                  ) : (
                    <span>{t("products.bulk.restock10")}</span>
                  )}
                </button>
              )}
              <Button
                size="sm"
                variant="outline-secondary"
                onClick={() => setSelectedIds([])}
                disabled={bulkBusy}
                aria-label={t("products.bulk.clear")}
              >
                <FiX size={14} />
              </Button>
            </div>
          </div>
        )}

        {/* Table */}
        <div className="table-responsive">
          <table className="adm-table adm-table-products">
            <thead>
              <tr>
                <th style={{ width: 34 }}>
                  <input
                    type="checkbox"
                    className="form-check-input adm-row-check"
                    checked={allVisibleSelected}
                    ref={(el) => {
                      if (el) el.indeterminate = someVisibleSelected;
                    }}
                    onChange={toggleSelectAll}
                    aria-label={t("products.bulk.selectAll")}
                  />
                </th>
                <th style={{ minWidth: 215 }}>{t("products.colProduct")}</th>
                <th className="text-nowrap">{t("products.colSku")}</th>
                <th>{t("products.colCompatibility")}</th>
                <th className="text-nowrap">{t("products.colRating")}</th>
                <th className="text-end text-nowrap">{t("products.colPrice")}</th>
                <th className="text-nowrap">{t("products.colStock")}</th>
                {(canEdit || isAdmin) && (
                  <th className="text-end text-nowrap" style={{ width: 82 }}>
                    {t("products.colActions")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td><span className="adm-skeleton" style={{ width: 16, height: 16 }} /></td>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <span className="adm-skeleton" style={{ width: 44, height: 44, borderRadius: 10 }} />
                        <div>
                          <div className="adm-skeleton mb-1" style={{ width: 150, height: 15 }} />
                          <div className="adm-skeleton" style={{ width: 110, height: 12 }} />
                        </div>
                      </div>
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 74, height: 20 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 100, height: 20, borderRadius: 999 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 64, height: 18 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 58, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 82, height: 24, borderRadius: 999 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 72, height: 28 }} /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={canEdit || isAdmin ? 8 : 7}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon"><FiPackage /></div>
                      <div className="adm-empty-title">{t("products.noProductsTitle")}</div>
                      <div className="adm-empty-desc">
                        {debouncedSearch || categoryFilter
                          ? t("products.noProductsFilterDesc")
                          : t("products.noProductsEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const stock = getStockMeta(p.quantityInStock);
                  const compat = formatCompatibility(p, t("common.universal"));
                  const isSelected = selectedIds.includes(p.id);
                  return (
                    <tr key={p.id} className={isSelected ? "adm-row-selected" : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input adm-row-check"
                          checked={isSelected}
                          onChange={() => toggleSelectOne(p.id)}
                          aria-label={`${t("products.bulk.selectRow")} ${p.name}`}
                        />
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <ProductThumb
                            src={p.imageUrl}
                            alt={p.name}
                            categoryName={p.categoryName || categoryMap[String(p.categoryId)] || ""}
                            size={44}
                          />
                          <div className="adm-min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 225 }} title={p.name}>
                              {p.name}
                            </div>
                            <div className="d-flex align-items-center gap-1 flex-wrap mt-1">
                              <span
                                className="adm-pill adm-pill-neutral"
                                style={{ padding: "1px 6px", fontSize: "0.66rem" }}
                              >
                                {p.categoryName || categoryMap[String(p.categoryId)] || "—"}
                              </span>
                              {(p.brand || p.oemNumber) && (
                                <span
                                  className="text-muted text-truncate"
                                  style={{ fontSize: "0.7rem", maxWidth: 165 }}
                                  title={[p.brand, p.oemNumber ? `OEM: ${p.oemNumber}` : ""].filter(Boolean).join(" · ")}
                                >
                                  {[p.brand, p.oemNumber ? `OEM: ${p.oemNumber}` : ""].filter(Boolean).join(" · ")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="text-nowrap">
                        <span className="adm-code-chip">{p.sku}</span>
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
                      <td className="text-nowrap">
                        {p.reviewCount > 0 ? (
                          <span className="adm-rating-compact" title={`${p.averageRating.toFixed(2)} / 5`}>
                            <FiStar size={13} className="adm-star-filled" aria-hidden="true" />
                            <span className="fw-semibold tabular-nums">
                              {p.averageRating.toFixed(1)}
                            </span>
                            <span className="text-muted small tabular-nums">
                              {t("products.reviewsCount", { count: p.reviewCount })}
                            </span>
                          </span>
                        ) : (
                          <span className="small text-muted">—</span>
                        )}
                      </td>
                      <td className="text-end fw-bold tabular-nums">
                        {formatCurrency(p.price)}
                      </td>
                      <td>
                        {isAdmin && inlineStockId === p.id ? (
                          <div className="adm-inline-stock">
                            <input
                              type="number"
                              min="0"
                              step="1"
                              autoFocus
                              disabled={inlineSaving}
                              className="form-control adm-inline-stock-input"
                              value={inlineStockVal}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => setInlineStockVal(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  saveInlineStock(p);
                                } else if (e.key === "Escape") {
                                  e.preventDefault();
                                  cancelInlineStockEdit();
                                }
                              }}
                              aria-label={t("products.fieldStock")}
                            />
                            <button
                              type="button"
                              className="adm-inline-stock-btn is-save"
                              disabled={inlineSaving}
                              title={t("products.inlineStock.save")}
                              aria-label={t("products.inlineStock.save")}
                              onClick={() => saveInlineStock(p)}
                            >
                              {inlineSaving ? (
                                <Spinner size="sm" animation="border" />
                              ) : (
                                <FiCheck size={13} />
                              )}
                            </button>
                            <button
                              type="button"
                              className="adm-inline-stock-btn is-cancel"
                              disabled={inlineSaving}
                              title={t("products.inlineStock.cancel")}
                              aria-label={t("products.inlineStock.cancel")}
                              onMouseDown={(e) => e.preventDefault()}
                              onClick={cancelInlineStockEdit}
                            >
                              <FiX size={13} />
                            </button>
                          </div>
                        ) : isAdmin ? (
                          <button
                            type="button"
                            className={`${stock.cls} adm-stock-clickable border-0`}
                            style={{ border: "1px solid transparent" }}
                            title={t("products.inlineStock.editHint")}
                            onClick={() => startInlineStockEdit(p)}
                          >
                            <span className="adm-pill-dot" />
                            {stock.label}
                          </button>
                        ) : (
                          <span className={stock.cls}>
                            <span className="adm-pill-dot" />
                            {stock.label}
                          </span>
                        )}
                      </td>
                      {(canEdit || isAdmin) && (
                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2">
                            {canEdit && (
                              <Button
                                size="sm"
                                variant="outline-primary"
                                aria-label={`${t("products.editProduct")} ${p.name}`}
                                title={t("products.editProduct")}
                                onClick={() => openModal(p)}
                              >
                                <FiEdit2 size={14} />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                size="sm"
                                variant="outline-danger"
                                aria-label={`${t("products.deleteProduct")} ${p.name}`}
                                title={t("products.deleteProduct")}
                                onClick={() => setDeleteTarget(p)}
                              >
                                <FiTrash2 size={14} />
                              </Button>
                            )}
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

        {/* Footer Pagination */}
        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <div className="d-flex align-items-center gap-3 flex-wrap">
            <small className="text-muted">
              {t("common.showing")} <strong>{firstItem}</strong>–<strong>{lastItem}</strong>{" "}
              {t("common.of")} <strong>{total}</strong> {t("products.showingSummary")}
            </small>
            <div className="d-flex align-items-center gap-2">
              <span className="small text-muted">{t("common.rows")}</span>
              <Form.Select
                size="sm"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                style={{ width: 82 }}
                aria-label={t("products.perPageAria")}
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </Form.Select>
            </div>
          </div>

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

      {/* Create / Edit Modal */}
      <Modal show={showModal} onHide={closeModal} centered size="lg">
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton={!saving && !uploading}>
            <Modal.Title>
              {editingProduct
                ? t("products.modalEditTitle", { id: editingProduct.id })
                : t("products.modalNewTitle")}
            </Modal.Title>
          </Modal.Header>

          <Modal.Body>
            {formError && (
              <Alert variant="danger" className="py-2 small">
                {formError}
              </Alert>
            )}

            <Row className="g-3">
              <Col md={7}>
                <Form.Group controlId="prod-name">
                  <Form.Label className="small fw-semibold">{t("products.fieldName")}</Form.Label>
                  <Form.Control
                    value={formState.name}
                    onChange={handleField("name")}
                    placeholder={t("products.fieldNamePlaceholder")}
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={5}>
                <Form.Group controlId="prod-sku">
                  <Form.Label className="small fw-semibold">
                    {t("products.fieldSku")}{" "}
                    {editingProduct && (
                      <span className="text-muted fw-normal">{t("products.readOnly")}</span>
                    )}
                  </Form.Label>
                  <Form.Control
                    value={formState.sku}
                    onChange={handleField("sku")}
                    placeholder={t("products.fieldSkuPlaceholder")}
                    disabled={!!editingProduct}
                    required={!editingProduct}
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group controlId="prod-desc">
                  <Form.Label className="small fw-semibold">{t("products.fieldDesc")}</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={formState.description}
                    onChange={handleField("description")}
                    placeholder={t("products.fieldDescPlaceholder")}
                  />
                </Form.Group>
              </Col>

              <Col md={5}>
                <Form.Group controlId="prod-cat">
                  <Form.Label className="small fw-semibold">
                    {t("products.fieldCategory")}
                  </Form.Label>
                  <Form.Select
                    value={formState.categoryId}
                    onChange={handleField("categoryId")}
                    required
                  >
                    <option value="" disabled>
                      {t("products.selectCategory")}
                    </option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>

              <Col sm={6} md={4}>
                <Form.Group controlId="prod-price">
                  <Form.Label className="small fw-semibold">{t("products.fieldPrice")}</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="0.01"
                    value={formState.price}
                    onChange={handleField("price")}
                    placeholder="0.00"
                    required
                  />
                </Form.Group>
              </Col>

              <Col sm={6} md={3}>
                <Form.Group controlId="prod-stock">
                  <Form.Label className="small fw-semibold">{t("products.fieldStock")}</Form.Label>
                  <Form.Control
                    type="number"
                    min="0"
                    step="1"
                    value={formState.stock}
                    onChange={handleField("stock")}
                    placeholder="0"
                    required
                  />
                </Form.Group>
              </Col>

              {/* Product Specifications */}
              <Col md={12}>
                <div className="adm-compat-section">
                  <div className="small fw-semibold mb-2">{t("products.specsHeading")}</div>
                  <Row className="g-2">
                    <Col sm={4}>
                      <Form.Control
                        size="sm"
                        value={formState.brand}
                        onChange={handleField("brand")}
                        placeholder={t("products.fieldBrandPlaceholder")}
                        aria-label={t("products.fieldBrand")}
                      />
                    </Col>
                    <Col sm={5}>
                      <Form.Control
                        size="sm"
                        value={formState.oemNumber}
                        onChange={handleField("oemNumber")}
                        placeholder={t("products.fieldOemPlaceholder")}
                        aria-label={t("products.fieldOem")}
                      />
                    </Col>
                    <Col sm={3}>
                      <Form.Control
                        size="sm"
                        type="number"
                        min="0"
                        max="120"
                        step="1"
                        value={formState.warrantyMonths}
                        onChange={handleField("warrantyMonths")}
                        placeholder={t("products.fieldWarrantyPlaceholder")}
                        aria-label={t("products.fieldWarranty")}
                      />
                    </Col>
                  </Row>
                </div>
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

              {/* Direct Image Upload */}
              <Col md={12}>
                <div className="small fw-semibold mb-2">{t("products.uploadTitle")}</div>
                {uploadStatus.enabled ? (
                  <div
                    role="button"
                    tabIndex={0}
                    className={`adm-upload-zone${dragActive ? " is-drag" : ""}${
                      uploading ? " is-busy" : ""
                    }`}
                    onClick={() => !uploading && fileInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if ((e.key === "Enter" || e.key === " ") && !uploading) {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                    onDragEnter={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(true);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(false);
                    }}
                    onDrop={onDrop}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => handleImageFile(e.target.files?.[0])}
                    />
                    {uploading ? (
                      <div className="d-flex align-items-center justify-content-center gap-2 text-primary fw-semibold small">
                        <Spinner size="sm" animation="border" />
                        <span>{t("products.uploading")}</span>
                      </div>
                    ) : (
                      <>
                        <FiUploadCloud size={22} className="adm-upload-icon" aria-hidden="true" />
                        <div className="small fw-semibold">{t("products.uploadDropPrompt")}</div>
                        <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                          {t("products.uploadConstraints")}
                        </div>
                      </>
                    )}
                  </div>
                ) : (
                  <div className="adm-upload-disabled">
                    <FiInfo size={15} style={{ flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
                    <span>{t("products.uploadDisabledHint")}</span>
                  </div>
                )}
              </Col>

              {/* Direct Image URL + Live Preview */}
              <Col md={12}>
                <Form.Group controlId="prod-img">
                  <Form.Label className="small fw-semibold">
                    {t("products.fieldImageUrl")}
                  </Form.Label>
                  <div className="d-flex align-items-center gap-3">
                    <ProductThumb
                      src={formState.imageUrl}
                      alt={formState.name || "Preview"}
                      categoryName={categoryMap[String(formState.categoryId)] || ""}
                      size={52}
                    />
                    <Form.Control
                      type="url"
                      value={formState.imageUrl}
                      onChange={handleField("imageUrl")}
                      placeholder={t("products.fieldImagePlaceholder")}
                    />
                  </div>
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>

          <Modal.Footer>
            <Button
              variant="outline-secondary"
              onClick={closeModal}
              disabled={saving || uploading}
            >
              {t("common.cancel")}
            </Button>
            <button
              type="submit"
              className="btn btn-adm-primary"
              disabled={saving || uploading}
            >
              {saving ? (
                <>
                  <Spinner size="sm" animation="border" />
                  <span>{t("common.saving")}</span>
                </>
              ) : editingProduct ? (
                t("common.save")
              ) : (
                t("products.createBtn")
              )}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("products.deleteModalTitle")}
        message={
          deleteTarget
            ? t("products.deleteModalMessage", {
                name: deleteTarget.name,
                sku: deleteTarget.sku,
              })
            : ""
        }
        confirmLabel={t("products.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
