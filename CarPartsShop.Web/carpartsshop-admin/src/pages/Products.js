import { useCallback, useEffect, useMemo, useState } from "react";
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
} from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import http from "../api/http";
import ProductThumb from "../components/ProductThumb";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

function readApiError(err) {
  const r = err?.response;
  if (!r) return err?.message || "Network error";
  if (typeof r.data === "string") return r.data;
  if (r.data?.message) return r.data.message;
  if (r.data?.title) return r.data.title;
  try {
    return JSON.stringify(r.data);
  } catch {
    return `HTTP ${r.status}`;
  }
}

function getStockMeta(qty) {
  const n = Number(qty ?? 0);
  if (n <= 0) return { label: "Out of stock", cls: "adm-pill adm-pill-rose" };
  if (n <= 5) return { label: `Low (${n})`, cls: "adm-pill adm-pill-amber" };
  return { label: `${n} in stock`, cls: "adm-pill adm-pill-emerald" };
}

export default function Products() {
  const { user } = useAuth();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");
  const canEdit = isAdmin || roles.includes("SalesAssistant");

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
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
  });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    (async () => {
      try {
        const res = await http.get("/api/categories");
        const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
        setCategories(items.map((c) => ({ id: c.id ?? c.Id, name: c.name ?? c.Name })));
      } catch (err) {
        notify("Could not load product categories.", "warning");
      }
    })();
  }, [notify]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/parts", {
        params: {
          page,
          pageSize,
          q: debouncedSearch || undefined,
          categoryId: categoryFilter || undefined,
          sort: sort || undefined,
        },
      });

      let totalCount = Number(res.headers?.["x-total-count"]);
      if (!Number.isFinite(totalCount) || totalCount <= 0) {
        const bodyTotal = res.data?.total ?? res.data?.Total;
        totalCount = Number(bodyTotal) || 0;
      }
      setTotal(totalCount);

      const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
      const mapped = items.map((p) => ({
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
      }));
      setProducts(mapped);
    } catch (err) {
      setError(`Failed to load products: ${readApiError(err)}`);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, categoryFilter, sort]);

  useEffect(() => {
    loadProducts();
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
    setFormState({
      name: product?.name ?? "",
      sku: product?.sku ?? "",
      description: product?.description ?? "",
      imageUrl: product?.imageUrl ?? "",
      categoryId: product?.categoryId !== undefined && product?.categoryId !== "" ? String(product.categoryId) : "",
      price: product?.price !== undefined ? String(product.price) : "",
      stock: product?.quantityInStock !== undefined ? String(product.quantityInStock) : "",
    });
    setShowModal(true);
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditingProduct(null);
    setFormError("");
  };

  const handleField = (field) => (e) => {
    const value = e.target.value;
    setFormState((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");

    const payload = {
      name: formState.name.trim(),
      sku: formState.sku.trim(),
      description: formState.description.trim(),
      imageUrl: formState.imageUrl.trim() || null,
      price: Number(formState.price),
      quantityInStock: Number(formState.stock),
      categoryId: Number(formState.categoryId),
    };

    if (!payload.name || (!editingProduct && !payload.sku)) {
      setFormError("Product name and SKU are required.");
      return;
    }
    if (!Number.isFinite(payload.price) || payload.price < 0) {
      setFormError("Please enter a valid non-negative price.");
      return;
    }
    if (!Number.isInteger(payload.quantityInStock) || payload.quantityInStock < 0) {
      setFormError("Stock quantity must be a whole number (0 or greater).");
      return;
    }
    if (!Number.isInteger(payload.categoryId) || payload.categoryId <= 0) {
      setFormError("Please select a category.");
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
                }
              : p
          )
        );
        notify(`Updated "${payload.name}".`, "success");
      } else {
        const { data: created } = await http.post("/api/parts", payload);
        const mapped = {
          id: created?.id ?? created?.Id,
          name: created?.name ?? created?.Name ?? payload.name,
          sku: created?.sku ?? created?.Sku ?? payload.sku,
          description: created?.description ?? created?.Description ?? payload.description,
          imageUrl: created?.imageUrl ?? created?.ImageUrl ?? payload.imageUrl ?? "",
          price: Number(created?.price ?? created?.Price ?? payload.price),
          quantityInStock: Number(
            created?.quantityInStock ?? created?.QuantityInStock ?? payload.quantityInStock
          ),
          categoryId: created?.categoryId ?? created?.CategoryId ?? payload.categoryId,
          categoryName:
            created?.categoryName ??
            created?.CategoryName ??
            resolvedCategoryName,
        };
        setProducts((prev) => [mapped, ...prev]);
        setTotal((t) => t + 1);
        notify(`Created "${mapped.name}".`, "success");
      }
      setShowModal(false);
      setEditingProduct(null);
    } catch (err) {
      setFormError(`Error saving product: ${readApiError(err)}`);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/parts/${deleteTarget.id}`);
      setProducts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
      setTotal((t) => Math.max(0, t - 1));
      notify(`Deleted "${deleteTarget.name}".`, "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(`Error deleting product: ${readApiError(err)}`, "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">Product Catalog</h1>
          <p className="adm-page-subtitle">
            Manage automotive parts inventory, pricing, categories, and product imagery.
          </p>
        </div>

        <div className="d-flex gap-2">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 bg-white"
            onClick={loadProducts}
            disabled={loading}
          >
            <FiRefreshCw size={14} aria-hidden="true" />
            <span>Refresh</span>
          </Button>
          {isAdmin && (
            <button
              type="button"
              className="btn btn-adm-primary btn-sm"
              onClick={() => openModal()}
            >
              <FiPlus size={16} aria-hidden="true" />
              <span>New Product</span>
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
        <div className="adm-toolbar">
          <InputGroup style={{ maxWidth: 340 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder="Search name, SKU, or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search products"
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

          <div className="d-flex gap-2 flex-wrap">
            <Form.Select
              size="sm"
              style={{ width: 175 }}
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by category"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Form.Select>

            <Form.Select
              size="sm"
              style={{ width: 160 }}
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              aria-label="Sort products"
            >
              <option value="">Sort: Default</option>
              <option value="name">Name (A–Z)</option>
              <option value="price">Price (Low–High)</option>
              <option value="price_desc">Price (High–Low)</option>
              <option value="newest">Newest First</option>
            </Form.Select>
          </div>
        </div>

        {/* Table */}
        <div className="table-responsive">
          <table className="adm-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th className="text-end">Price</th>
                <th>Stock</th>
                {(canEdit || isAdmin) && (
                  <th className="text-end" style={{ width: 150 }}>
                    Actions
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <span className="adm-skeleton" style={{ width: 44, height: 44, borderRadius: 10 }} />
                        <div>
                          <div className="adm-skeleton mb-1" style={{ width: 150, height: 15 }} />
                          <div className="adm-skeleton" style={{ width: 90, height: 12 }} />
                        </div>
                      </div>
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 80, height: 20 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 100, height: 20 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 62, height: 18 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 24, borderRadius: 999 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 90, height: 28 }} /></td>
                  </tr>
                ))
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={canEdit || isAdmin ? 6 : 5}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon"><FiPackage /></div>
                      <div className="adm-empty-title">No products found</div>
                      <div className="adm-empty-desc">
                        {debouncedSearch || categoryFilter
                          ? "Try adjusting your search query or category filter."
                          : "Add your first automotive part to start building the catalog."}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const stock = getStockMeta(p.quantityInStock);
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <ProductThumb src={p.imageUrl} alt={p.name} size={44} />
                          <div className="adm-min-w-0">
                            <div className="fw-semibold text-truncate" style={{ maxWidth: 280 }}>
                              {p.name}
                            </div>
                            <div className="small text-muted text-truncate" style={{ maxWidth: 280 }}>
                              ID #{p.id}
                              {p.description ? ` · ${p.description}` : ""}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="adm-code-chip">{p.sku}</span>
                      </td>
                      <td>
                        <span className="adm-pill adm-pill-neutral">
                          {p.categoryName || categoryMap[String(p.categoryId)] || "—"}
                        </span>
                      </td>
                      <td className="text-end fw-bold tabular-nums">
                        ${Number(p.price).toFixed(2)}
                      </td>
                      <td>
                        <span className={stock.cls}>
                          <span className="adm-pill-dot" />
                          {stock.label}
                        </span>
                      </td>
                      {(canEdit || isAdmin) && (
                        <td className="text-end">
                          <div className="d-inline-flex align-items-center gap-2">
                            {canEdit && (
                              <Button
                                size="sm"
                                variant="outline-primary"
                                aria-label={`Edit ${p.name}`}
                                title="Edit product"
                                onClick={() => openModal(p)}
                              >
                                <FiEdit2 size={14} />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                size="sm"
                                variant="outline-danger"
                                aria-label={`Delete ${p.name}`}
                                title="Delete product"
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
          <small className="text-muted">
            Showing <strong>{firstItem}</strong>–<strong>{lastItem}</strong> of{" "}
            <strong>{total}</strong> products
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

      {/* Create / Edit Modal */}
      <Modal show={showModal} onHide={closeModal} centered size="lg">
        <Form onSubmit={handleSave}>
          <Modal.Header closeButton={!saving}>
            <Modal.Title>
              {editingProduct ? `Edit Product · #${editingProduct.id}` : "New Product"}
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
                  <Form.Label className="small fw-semibold">Product Name *</Form.Label>
                  <Form.Control
                    value={formState.name}
                    onChange={handleField("name")}
                    placeholder="e.g. Ceramic Brake Pad Set"
                    required
                  />
                </Form.Group>
              </Col>

              <Col md={5}>
                <Form.Group controlId="prod-sku">
                  <Form.Label className="small fw-semibold">
                    SKU *{" "}
                    {editingProduct && (
                      <span className="text-muted fw-normal">(read-only)</span>
                    )}
                  </Form.Label>
                  <Form.Control
                    value={formState.sku}
                    onChange={handleField("sku")}
                    placeholder="e.g. BRK-1042"
                    disabled={!!editingProduct}
                    required={!editingProduct}
                  />
                </Form.Group>
              </Col>

              <Col md={12}>
                <Form.Group controlId="prod-desc">
                  <Form.Label className="small fw-semibold">Description</Form.Label>
                  <Form.Control
                    as="textarea"
                    rows={2}
                    value={formState.description}
                    onChange={handleField("description")}
                    placeholder="Compatibility notes, material specs, or fitment info (optional)"
                  />
                </Form.Group>
              </Col>

              <Col md={5}>
                <Form.Group controlId="prod-cat">
                  <Form.Label className="small fw-semibold">Category *</Form.Label>
                  <Form.Select
                    value={formState.categoryId}
                    onChange={handleField("categoryId")}
                    required
                  >
                    <option value="" disabled>
                      Select a category…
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
                  <Form.Label className="small fw-semibold">Price ($) *</Form.Label>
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
                  <Form.Label className="small fw-semibold">Stock Qty *</Form.Label>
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

              <Col md={12}>
                <Form.Group controlId="prod-img">
                  <Form.Label className="small fw-semibold">Image URL</Form.Label>
                  <div className="d-flex align-items-center gap-3">
                    <ProductThumb
                      src={formState.imageUrl}
                      alt={formState.name || "Preview"}
                      size={52}
                    />
                    <Form.Control
                      type="url"
                      value={formState.imageUrl}
                      onChange={handleField("imageUrl")}
                      placeholder="https://… (optional)"
                    />
                  </div>
                </Form.Group>
              </Col>
            </Row>
          </Modal.Body>

          <Modal.Footer>
            <Button variant="outline-secondary" onClick={closeModal} disabled={saving}>
              Cancel
            </Button>
            <button type="submit" className="btn btn-adm-primary" disabled={saving}>
              {saving ? (
                <>
                  <Spinner size="sm" animation="border" />
                  <span>Saving…</span>
                </>
              ) : editingProduct ? (
                "Save Changes"
              ) : (
                "Create Product"
              )}
            </button>
          </Modal.Footer>
        </Form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title="Delete product"
        message={
          deleteTarget
            ? `Delete "${deleteTarget.name}" (SKU: ${deleteTarget.sku}) from the catalog? This action cannot be undone.`
            : ""
        }
        confirmLabel="Delete Product"
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
