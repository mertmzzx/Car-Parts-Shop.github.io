import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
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
  BsCarFront,
} from "react-icons/bs";
import { getProductById, getProducts } from "../../services/productService";
import { useCart } from "../../context/CartContext";
import { useI18n } from "../../context/I18nContext";
import ProductCard from "../../components/ProductCard";
import { flyToCart } from "../../utilities/flyToCart";
import { resolveImageUrl, handleImageError } from "../../utilities/image";
import { formatMoney, formatVehicleFitment } from "../../utilities/format";

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { add } = useCart();
  const { t, lang } = useI18n();

  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const imgRef = useRef(null);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const {
    data: p,
    isLoading: loading,
    isError,
  } = useQuery({
    queryKey: ["part", id],
    queryFn: () => getProductById(id),
    enabled: !!id,
  });

  useEffect(() => {
    setQty(1);
  }, [id]);

  const { data: relatedData } = useQuery({
    queryKey: ["related-parts", p?.categoryId],
    queryFn: () =>
      getProducts({
        page: 1,
        size: 8,
        categoryId: p.categoryId,
        sort: "newest",
      }),
    enabled: !!p?.categoryId,
  });

  const related = useMemo(
    () => (relatedData?.items || []).filter((it) => it.id !== p?.id),
    [relatedData?.items, p?.id]
  );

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
  const fitment = useMemo(() => formatVehicleFitment(p), [p]);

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

  if (isError) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-5">
        <Alert variant="danger" className="d-flex align-items-center justify-content-between">
          <span>{t("product.loadError")}</span>
          <Button as={Link} to="/products" variant="outline-danger" size="sm">
            {t("product.backToCatalog")}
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
            {t("nav.home")}
          </Breadcrumb.Item>
          <Breadcrumb.Item linkAs={Link} linkProps={{ to: "/products" }}>
            {t("nav.catalog")}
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
          <BsArrowLeft size={14} /> {t("common.back")}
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
                  {lowStock
                    ? t("product.lowStock", { count: stockCount })
                    : t("product.inStockCount", { count: stockCount })}
                </span>
              ) : (
                <span className="pill-badge out-stock">
                  <BsXCircleFill size={11} /> {t("product.outOfStock")}
                </span>
              )}
            </div>

            <h1 className="h2 fw-bold mb-1">{p.name}</h1>
            <div className="text-muted small fw-semibold mb-3" style={{ letterSpacing: "0.04em" }}>
              {t("common.sku")}: <span className="text-dark">{p.sku || "—"}</span>
            </div>

            {/* Compatibility Row */}
            <div className={`pd-compat-row mb-3${fitment ? " is-specific" : " is-universal"}`}>
              <BsCarFront size={16} className="flex-shrink-0" />
              <div className="small">
                <span className="text-muted fw-medium me-1">{t("vehicle.compatibility")}:</span>
                <span className="fw-bold text-dark">
                  {fitment || t("vehicle.universalFit")}
                </span>
              </div>
            </div>

            <div className="d-flex align-items-baseline gap-2 mb-3">
              <div className="pd-price">{formatMoney(p.price, lang)}</div>
              <span className="text-muted small">{t("common.currencyNote")}</span>
            </div>

            <p className="text-secondary mb-4" style={{ lineHeight: 1.65 }}>
              {p.description || t("product.defaultDesc")}
            </p>

            {/* Qty + Add */}
            <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
              <div className="qty-stepper" aria-label={t("product.quantity")}>
                <button
                  type="button"
                  disabled={!inStock || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  aria-label={t("product.decreaseQty")}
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
                  aria-label={t("product.quantity")}
                />
                <button
                  type="button"
                  disabled={!inStock || qty >= maxQty}
                  onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                  aria-label={t("product.increaseQty")}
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
                    <BsCheck2 size={20} /> {t("product.addedToCart")}
                  </>
                ) : inStock ? (
                  <>
                    <BsCartPlus size={18} /> {t("product.addToCart")}
                  </>
                ) : (
                  t("common.unavailable")
                )}
              </Button>
            </div>

            {/* Perks */}
            <div className="pd-perks-grid pt-3 border-top">
              <div className="pd-perk">
                <BsTruck className="text-primary flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">{t("product.perkDeliveryTitle")}</div>
                  <div className="text-muted">{t("product.perkDeliverySub")}</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsArrowRepeat className="text-success flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">{t("product.perkReturnsTitle")}</div>
                  <div className="text-muted">{t("product.perkReturnsSub")}</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsShieldCheck className="text-warning flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold text-dark">{t("product.perkSupportTitle")}</div>
                  <div className="text-muted">{t("product.perkSupportSub")}</div>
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
              <div className="section-eyebrow">
                {t("product.relatedEyebrow", { category: p.categoryName || t("product.thisCategory") })}
              </div>
              <h2 className="h4 fw-bold mb-0">{t("product.relatedTitle")}</h2>
            </div>
            <Link to={`/products?category=${p.categoryId}`} className="small fw-semibold">
              {t("common.viewAll")} →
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
