import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { Container, Row, Col, Button, Breadcrumb, Alert } from "react-bootstrap";
import {
  BsArrowLeft,
  BsCartPlus,
  BsCheck2,
  BsTruck,
  BsShieldCheck,
  BsArrowRepeat,
  BsCheckCircleFill,
  BsXCircleFill,
} from "react-icons/bs";
import { getProductById, getProducts } from "../../services/productService";
import { useCart } from "../../context/CartContext";
import ProductCard from "../../components/ProductCard";
import { flyToCart } from "../../utilities/flyToCart";
import { resolveImageUrl, handleImageError } from "../../utilities/image";
import { formatMoney } from "../../utilities/format";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();

  const [p, setP] = useState(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [related, setRelated] = useState([]);
  const [added, setAdded] = useState(false);

  const imgRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  useEffect(() => {
    let ignore = false;

    (async () => {
      setLoading(true);
      setError("");
      try {
        const data = await getProductById(id);
        if (ignore) return;
        setP(data);
        setQty(1);

        if (data?.categoryId) {
          try {
            const rel = await getProducts({
              page: 1,
              size: 8,
              categoryId: data.categoryId,
              sort: "newest",
            });
            if (!ignore) {
              setRelated((rel.items || []).filter((it) => it.id !== data.id));
            }
          } catch {
            if (!ignore) setRelated([]);
          }
        } else {
          setRelated([]);
        }
      } catch (e) {
        console.error("Product detail error:", e?.response?.status, e?.response?.data || e?.message);
        if (!ignore) setError("Failed to load product details.");
      } finally {
        if (!ignore) setLoading(false);
      }
    })();

    return () => {
      ignore = true;
    };
  }, [id]);

  useEffect(() => {
    if (p?.name) {
      document.title = `${p.name} • Silver Star Parts`;
    }
    return () => {
      document.title = "Silver Star Parts — Precision Auto Parts";
    };
  }, [p?.name]);

  const imageUrl = useMemo(() => resolveImageUrl(p?.imageUrl, p?.name), [p?.imageUrl, p?.name]);
  const onError = useMemo(() => handleImageError(p?.name), [p?.name]);

  const stockCount = p?.quantityInStock ?? 0;
  const inStock = stockCount > 0;
  const lowStock = inStock && stockCount <= 5;
  const maxQty = Math.max(0, Math.min(99, stockCount));

  function handleAddToCart() {
    if (!p || !inStock) return;
    add(p, qty);
    setAdded(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAdded(false), 1400);

    if (imgRef.current) {
      flyToCart(imageUrl, imgRef.current);
    }
  }

  if (loading) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-4">
        <div className="skeleton skeleton-text mb-4" style={{ width: 240 }} />
        <Row className="g-4">
          <Col md={6} lg={5}>
            <div className="skeleton" style={{ aspectRatio: "4 / 3", borderRadius: 20 }} />
          </Col>
          <Col md={6} lg={7}>
            <div className="pd-info-card vstack gap-3">
              <div className="skeleton skeleton-text" style={{ width: "30%" }} />
              <div className="skeleton skeleton-text lg" style={{ width: "80%", height: 32 }} />
              <div className="skeleton skeleton-text lg" style={{ width: "28%", height: 36 }} />
              <div className="skeleton skeleton-text" style={{ width: "100%" }} />
              <div className="skeleton skeleton-text" style={{ width: "90%" }} />
              <div className="skeleton" style={{ width: 220, height: 46, borderRadius: 10 }} />
            </div>
          </Col>
        </Row>
      </Container>
    );
  }

  if (error) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-5">
        <Alert variant="danger" className="d-flex align-items-center justify-content-between">
          <span>{error}</span>
          <Button as={Link} to="/products" variant="outline-danger" size="sm">
            Back to catalog
          </Button>
        </Alert>
      </Container>
    );
  }
  if (!p) return null;

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Breadcrumb + Back */}
      <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-4">
        <Breadcrumb className="product-breadcrumb mb-0">
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: "/" }}>
            Home
          </Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: "/products" }}>
            Catalog
          </Breadcrumb.Item>
          {p.categoryName && (
            <Breadcrumb.Item linkAs={Link} linkProps={{ to: `/products?category=${p.categoryId}` }}>
              {p.categoryName}
            </Breadcrumb.Item>
          )}
          <Breadcrumb.Item active className="text-truncate" style={{ maxWidth: 240 }}>
            {p.name}
          </Breadcrumb.Item>
        </Breadcrumb>

        <Button
          variant="outline-secondary"
          size="sm"
          className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
          onClick={() => navigate(-1)}
        >
          <BsArrowLeft size={14} /> Back
        </Button>
      </div>

      <Row className="g-4 align-items-start">
        {/* Image gallery */}
        <Col md={6} lg={5} className="animate-fade-up">
          <div className="pd-gallery-card">
            <div className="pd-image-wrapper">
              <img
                ref={imgRef}
                src={imageUrl}
                alt={p.name}
                decoding="async"
                className="pd-image"
                onError={onError}
              />
            </div>
          </div>
        </Col>

        {/* Details panel */}
        <Col md={6} lg={7} className="animate-fade-up animate-delay-1">
          <div className="pd-info-card">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              {p.categoryName && (
                <Link
                  to={`/products?category=${p.categoryId}`}
                  className="pill-badge cat text-decoration-none"
                  style={{ background: "var(--ssp-primary-soft)", color: "var(--ssp-primary)" }}
                >
                  {p.categoryName}
                </Link>
              )}
              {inStock ? (
                <span className={`pill-badge ${lowStock ? "low-stock" : "in-stock"}`}>
                  <BsCheckCircleFill size={11} />
                  {lowStock ? `Low stock (${stockCount} left)` : `In stock (${stockCount} available)`}
                </span>
              ) : (
                <span className="pill-badge out-stock">
                  <BsXCircleFill size={11} /> Out of stock
                </span>
              )}
            </div>

            <h1 className="h2 fw-bold mb-1">{p.name}</h1>
            <div className="text-muted small fw-semibold mb-3" style={{ letterSpacing: "0.04em" }}>
              SKU: <span className="text-dark">{p.sku || "—"}</span>
            </div>

            <div className="d-flex align-items-baseline gap-2 mb-3">
              <div className="pd-price">{formatMoney(p.price)}</div>
              <span className="text-muted small">incl. VAT where applicable</span>
            </div>

            <p className="text-secondary mb-4" style={{ lineHeight: 1.65 }}>
              {p.description || "Precision-engineered replacement part ready for fast dispatch from our warehouse."}
            </p>

            {/* Qty + Add */}
            <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
              <div className="qty-stepper" aria-label="Quantity selector">
                <button
                  type="button"
                  disabled={!inStock || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                >
                  −
                </button>
                <input
                  type="number"
                  min={inStock ? 1 : 0}
                  max={maxQty}
                  value={qty}
                  disabled={!inStock}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isNaN(v)) return;
                    setQty(Math.min(Math.max(Math.round(v), inStock ? 1 : 0), maxQty));
                  }}
                  aria-label="Quantity"
                />
                <button
                  type="button"
                  disabled={!inStock || qty >= maxQty}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  aria-label="Increase quantity"
                >
                  +
                </button>
              </div>

              <Button
                size="lg"
                onClick={handleAddToCart}
                disabled={!inStock}
                className={`${added ? "btn-success" : "btn-brand"} px-4 d-inline-flex align-items-center gap-2`}
              >
                {added ? (
                  <>
                    <BsCheck2 size={20} /> Added to Cart
                  </>
                ) : inStock ? (
                  <>
                    <BsCartPlus size={18} /> Add to Cart
                  </>
                ) : (
                  "Unavailable"
                )}
              </Button>
            </div>

            {/* Perks */}
            <div className="pd-perks-grid pt-3 border-top">
              <div className="pd-perk">
                <BsTruck className="text-primary flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">Fast Delivery</div>
                  <div className="text-muted">Express 1–2 days</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsArrowRepeat className="text-success flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">Easy Returns</div>
                  <div className="text-muted">14-day window</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsShieldCheck className="text-warning flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">Fitment Support</div>
                  <div className="text-muted">Ask before you buy</div>
                </div>
              </div>
            </div>
          </div>
        </Col>
      </Row>

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-5 pt-3">
          <div className="d-flex justify-content-between align-items-end mb-3">
            <div>
              <div className="section-eyebrow">More in {p.categoryName || "this category"}</div>
              <h2 className="h4 fw-bold mb-0">Related parts</h2>
            </div>
            <Link to={`/products?category=${p.categoryId}`} className="small fw-semibold">
              View all →
            </Link>
          </div>
          <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
            {related.slice(0, 4).map((rp, idx) => (
              <Col key={rp.id}>
                <ProductCard product={rp} onAdd={add} staggerIndex={idx} />
              </Col>
            ))}
          </Row>
        </section>
      )}
    </Container>
  );
}
