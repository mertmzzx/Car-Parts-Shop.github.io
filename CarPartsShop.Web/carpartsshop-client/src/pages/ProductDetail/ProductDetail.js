import { useEffect, useMemo, useState, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Container,
  Row,
  Col,
  Button,
  Breadcrumb,
  Alert,
  Table,
  Form,
  Badge,
  Spinner,
} from "react-bootstrap";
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
  BsHeart,
  BsHeartFill,
  BsStarFill,
  BsStar,
  BsPatchCheckFill,
  BsTrash,
  BsArrowLeftRight,
  BsBell,
  BsChatDots,
  BsSend,
} from "react-icons/bs";
import {
  getProductById,
  getProducts,
  getPartReviews,
  getPartRecommendations,
  getPartQuestions,
  askPartQuestion,
  createPartReview,
  deletePartReview,
  subscribeStockAlert,
} from "../../services/productService";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useWishlist } from "../../context/WishlistContext";
import { useCompare } from "../../context/CompareContext";
import { useGarage } from "../../context/GarageContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../context/I18nContext";
import { translateCategoryName } from "../../i18n/translations";
import ProductCard from "../../components/ProductCard";
import RecentlyViewedStrip from "../../components/RecentlyViewedStrip";
import { flyToCart } from "../../utilities/flyToCart";
import { resolveImageUrl, handleImageError } from "../../utilities/image";
import { formatMoney, formatDateShort, formatVehicleFitment } from "../../utilities/format";
import { recordRecentlyViewed } from "../../utilities/recentlyViewed";

function StarDisplay({ rating, size = 14 }) {
  const rounded = Math.round(Number(rating) || 0);
  return (
    <span className="star-row" aria-label={`${Number(rating || 0).toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) =>
        n <= rounded ? (
          <BsStarFill key={n} size={size} className="star-filled" />
        ) : (
          <BsStar key={n} size={size} className="star-empty" />
        )
      )}
    </span>
  );
}

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { add } = useCart();
  const { isAuthenticated, user } = useAuth() ?? {};
  const { has: inWishlist, toggle: toggleWishlist } = useWishlist();
  const { has: inCompare, toggle: toggleCompare, isFull: compareFull, max: compareMax } = useCompare();
  const { activeVehicle, checkFitment } = useGarage();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [heartPop, setHeartPop] = useState(false);

  // Back-in-stock alert state
  const [alertEmail, setAlertEmail] = useState(user?.email || "");
  const [alertLoading, setAlertLoading] = useState(false);
  const [alertDone, setAlertDone] = useState("");
  const [alertErr, setAlertErr] = useState("");

  // Q&A state
  const defaultAuthor = useMemo(() => {
    if (user?.firstName && user?.lastName) return `${user.firstName} ${user.lastName}`;
    if (user?.firstName) return user.firstName;
    if (user?.email) return user.email.split("@")[0];
    return "";
  }, [user]);
  const [qaAuthor, setQaAuthor] = useState(defaultAuthor);
  const [qaText, setQaText] = useState("");
  const [qaSubmitting, setQaSubmitting] = useState(false);
  const [qaErr, setQaErr] = useState("");

  useEffect(() => {
    if (defaultAuthor && !qaAuthor) setQaAuthor(defaultAuthor);
  }, [defaultAuthor, qaAuthor]);

  useEffect(() => {
    if (user?.email && !alertEmail) setAlertEmail(user.email);
  }, [user?.email, alertEmail]);

  // Review form state
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [revTitle, setRevTitle] = useState("");
  const [revComment, setRevComment] = useState("");
  const [submittingRev, setSubmittingRev] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [revError, setRevError] = useState("");
  const [revOk, setRevOk] = useState("");

  const imgRef = useRef(null);
  const timerRef = useRef(null);
  const popRef = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      clearTimeout(popRef.current);
    },
    []
  );

  const {
    data: p,
    isLoading: loading,
    isError,
  } = useQuery({
    queryKey: ["part", id],
    queryFn: () => getProductById(id),
    enabled: !!id,
  });

  const { data: reviewsData, isLoading: loadingReviews } = useQuery({
    queryKey: ["part-reviews", id],
    queryFn: () => getPartReviews(id),
    enabled: !!id,
  });

  const { data: qaData, isLoading: loadingQa } = useQuery({
    queryKey: ["part-questions", id],
    queryFn: () => getPartQuestions(id),
    enabled: !!id,
  });

  useEffect(() => {
    setQty(1);
    setRevError("");
    setRevOk("");
    setAlertDone("");
    setAlertErr("");
  }, [id]);

  // Record recently viewed snapshot
  useEffect(() => {
    if (p && (p.id ?? p.Id) != null) {
      recordRecentlyViewed(p);
    }
  }, [p]);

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

  const { data: recommendations = [] } = useQuery({
    queryKey: ["part-recommendations", id],
    queryFn: () => getPartRecommendations(id, 4),
    enabled: !!id,
    staleTime: 2 * 60_000,
  });

  useEffect(() => {
    if (p?.name) {
      document.title = `${p.name} • Silver Star Parts`;
    }
    return () => {
      document.title = "Silver Star Parts — Precision Auto Parts";
    };
  }, [p?.name]);

  const imageUrl = useMemo(
    () => resolveImageUrl(p?.imageUrl, p?.name, p?.categoryName),
    [p?.imageUrl, p?.name, p?.categoryName]
  );
  const onError = useMemo(() => handleImageError(p?.name), [p?.name]);
  const fitment = useMemo(() => formatVehicleFitment(p), [p]);
  const garageMatch = useMemo(() => checkFitment(p), [checkFitment, p]);

  const stockCount = p?.quantityInStock ?? 0;
  const inStock = stockCount > 0;
  const lowStock = inStock && stockCount <= 5;
  const maxQty = Math.max(0, Math.min(99, stockCount));
  const isSaved = p ? inWishlist(p.id ?? p.Id) : false;
  const isComparing = p ? inCompare(p.id ?? p.Id) : false;
  const displayCategory = translateCategoryName(p?.categoryName, lang);

  const avgRating = reviewsData?.averageRating ?? Number(p?.averageRating ?? 0);
  const reviewCount = reviewsData?.reviewCount ?? Number(p?.reviewCount ?? 0);
  const distribution = reviewsData?.distribution ?? {};
  const reviewItems = reviewsData?.items ?? [];

  function handleAddToCart() {
    if (!p || !inStock) return;
    add(p, qty);
    toast.success(t("toasts.addedToCart", { name: p.name }));
    setAdded(true);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setAdded(false), 1400);

    if (imgRef.current) {
      flyToCart(imageUrl, imgRef.current);
    }
  }

  function handleWishlistToggle() {
    if (!p) return;
    const saved = toggleWishlist(p);
    toast.info(t(saved ? "toasts.wishlistAdded" : "toasts.wishlistRemoved", { name: p.name }));
    setHeartPop(true);
    clearTimeout(popRef.current);
    popRef.current = setTimeout(() => setHeartPop(false), 360);
  }

  async function handleStockAlert(e) {
    e.preventDefault();
    setAlertErr("");
    setAlertDone("");
    const email = alertEmail.trim();
    if (!email || !email.includes("@")) {
      setAlertErr(t("stockAlert.invalidEmail"));
      return;
    }
    setAlertLoading(true);
    try {
      await subscribeStockAlert(id, email);
      setAlertDone(t("stockAlert.success", { email }));
      toast.success(t("toasts.stockAlertOk"));
    } catch {
      setAlertErr(t("stockAlert.error"));
    } finally {
      setAlertLoading(false);
    }
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    setRevError("");
    setRevOk("");

    if (!rating || rating < 1 || rating > 5) {
      setRevError(t("reviews.ratingRequired"));
      return;
    }
    if (!revTitle.trim()) {
      setRevError(t("reviews.titleRequired"));
      return;
    }

    setSubmittingRev(true);
    try {
      await createPartReview(id, {
        rating,
        title: revTitle,
        comment: revComment,
      });
      setRevTitle("");
      setRevComment("");
      setRating(5);
      setRevOk(t("reviews.submitted"));
      await queryClient.invalidateQueries({ queryKey: ["part-reviews", id] });
      await queryClient.invalidateQueries({ queryKey: ["part", id] });
    } catch (err) {
      if (err?.response?.status === 409) {
        setRevError(t("reviews.alreadyReviewed"));
      } else {
        const msg = err?.response?.data?.message || err?.response?.data;
        setRevError(typeof msg === "string" ? msg : t("reviews.submitError"));
      }
    } finally {
      setSubmittingRev(false);
    }
  }

  async function handleDeleteReview(reviewId) {
    setDeletingId(reviewId);
    setRevError("");
    setRevOk("");
    try {
      await deletePartReview(id, reviewId);
      setRevOk(t("reviews.deleted"));
      await queryClient.invalidateQueries({ queryKey: ["part-reviews", id] });
      await queryClient.invalidateQueries({ queryKey: ["part", id] });
    } catch {
      setRevError(t("reviews.submitError"));
    } finally {
      setDeletingId(null);
    }
  }

  async function handleAskQuestion(e) {
    e.preventDefault();
    setQaErr("");
    if (!qaAuthor.trim() || !qaText.trim()) {
      setQaErr(t("qa.validation"));
      return;
    }
    setQaSubmitting(true);
    try {
      await askPartQuestion(id, { authorName: qaAuthor, question: qaText });
      setQaText("");
      toast.success(t("qa.submitted"));
      await queryClient.invalidateQueries({ queryKey: ["part-questions", id] });
    } catch {
      setQaErr(t("qa.error"));
    } finally {
      setQaSubmitting(false);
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

  const brand = p.brand ?? p.Brand ?? "";
  const oemNumber = p.oemNumber ?? p.OemNumber ?? "";
  const warrantyMonths = p.warrantyMonths ?? p.WarrantyMonths ?? null;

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
              {displayCategory}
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
          <div className="pd-gallery-card position-relative">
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
            <button
              type="button"
              className={`wishlist-fab lg${isSaved ? " is-saved" : ""}${heartPop ? " is-popping" : ""}`}
              onClick={handleWishlistToggle}
              aria-label={isSaved ? t("wishlist.removeFromWishlist") : t("wishlist.addToWishlist")}
              aria-pressed={isSaved}
            >
              {isSaved ? <BsHeartFill size={18} /> : <BsHeart size={18} />}
            </button>
          </div>
        </Col>

        {/* Details panel */}
        <Col md={6} lg={7} className="animate-fade-up animate-delay-1">
          <div className="pd-info-card">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              {brand && <span className="brand-pill lg">{brand}</span>}
              {p.categoryName && (
                <Link
                  to={`/products?category=${p.categoryId}`}
                  className="pill-badge cat text-decoration-none"
                  style={{ background: "var(--ssp-primary-soft)", color: "var(--ssp-primary)" }}
                >
                  {displayCategory}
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

            <div className="d-flex flex-wrap align-items-center gap-3 mb-3">
              <div className="text-muted small fw-semibold" style={{ letterSpacing: "0.04em" }}>
                {t("common.sku")}: <span className="pd-sku-value">{p.sku || "—"}</span>
              </div>
              {reviewCount > 0 && (
                <a href="#reviews" className="d-inline-flex align-items-center gap-2 text-decoration-none small">
                  <StarDisplay rating={avgRating} size={13} />
                  <span className="fw-bold tabular-nums">{avgRating.toFixed(1)}</span>
                  <span className="text-muted">({reviewCount})</span>
                </a>
              )}
            </div>

            {/* Compatibility Row (garage-aware when active vehicle is set) */}
            <div
              className={`pd-compat-row mb-3${
                activeVehicle && garageMatch === "fits"
                  ? " is-garage-fit"
                  : activeVehicle && garageMatch === "mismatch"
                  ? " is-garage-mismatch"
                  : fitment
                  ? " is-specific"
                  : " is-universal"
              }`}
            >
              <BsCarFront size={16} className="flex-shrink-0" />
              <div className="small">
                <span className="text-muted fw-medium me-1">{t("vehicle.compatibility")}:</span>
                <span className="fw-bold">
                  {activeVehicle && garageMatch === "fits"
                    ? t("garage.fitsYour", { make: activeVehicle.make, model: activeVehicle.model })
                    : activeVehicle && garageMatch === "mismatch"
                    ? `${t("garage.differentModel")}${fitment ? ` · ${fitment}` : ""}`
                    : fitment || t("vehicle.universalFit")}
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

            {/* Qty + Add + Wishlist OR Back-in-Stock Notify Me */}
            {inStock ? (
              <div className="d-flex flex-wrap align-items-center gap-3 mb-4">
                <div className="qty-stepper" aria-label={t("product.quantity")}>
                  <button
                    type="button"
                    disabled={qty <= 1}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    aria-label={t("product.decreaseQty")}
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={maxQty}
                    value={qty}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (Number.isNaN(v)) return;
                      setQty(Math.min(Math.max(Math.round(v), 1), maxQty));
                    }}
                    aria-label={t("product.quantity")}
                  />
                  <button
                    type="button"
                    disabled={qty >= maxQty}
                    onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
                    aria-label={t("product.increaseQty")}
                  >
                    +
                  </button>
                </div>

                <Button
                  size="lg"
                  onClick={handleAddToCart}
                  className={`${added ? "btn-success" : "btn-brand"} px-4 d-inline-flex align-items-center gap-2`}
                >
                  {added ? (
                    <>
                      <BsCheck2 size={20} /> {t("product.addedToCart")}
                    </>
                  ) : (
                    <>
                      <BsCartPlus size={18} /> {t("product.addToCart")}
                    </>
                  )}
                </Button>

                <Button
                  size="lg"
                  variant={isSaved ? "danger" : "outline-secondary"}
                  onClick={handleWishlistToggle}
                  className={`d-inline-flex align-items-center gap-2${heartPop ? " is-popping" : ""}`}
                  aria-pressed={isSaved}
                >
                  {isSaved ? <BsHeartFill size={17} /> : <BsHeart size={17} />}
                  <span>{isSaved ? t("wishlist.saved") : t("wishlist.addToWishlist")}</span>
                </Button>

                <Button
                  size="lg"
                  variant={isComparing ? "primary" : "outline-secondary"}
                  disabled={!isComparing && compareFull}
                  onClick={() => {
                    toggleCompare(p);
                    toast.info(t(isComparing ? "toasts.compareRemoved" : "toasts.compareAdded"));
                  }}
                  className="d-inline-flex align-items-center gap-2"
                  aria-pressed={isComparing}
                  title={
                    !isComparing && compareFull
                      ? t("compare.maxReached", { max: compareMax })
                      : undefined
                  }
                >
                  <BsArrowLeftRight size={16} />
                  <span>{isComparing ? t("compare.added") : t("compare.add")}</span>
                </Button>
              </div>
            ) : (
              <div className="stock-alert-card mb-4">
                <div className="d-flex align-items-center gap-2 fw-bold mb-1">
                  <BsBell className="text-warning" size={16} />
                  <span>{t("stockAlert.title")}</span>
                </div>
                <p className="small text-muted mb-3">{t("stockAlert.subtitle")}</p>

                {alertDone ? (
                  <Alert variant="success" className="py-2 small mb-0 d-flex align-items-center gap-2">
                    <BsCheckCircleFill /> {alertDone}
                  </Alert>
                ) : (
                  <Form onSubmit={handleStockAlert} className="d-flex flex-wrap gap-2">
                    <Form.Control
                      type="email"
                      value={alertEmail}
                      onChange={(e) => setAlertEmail(e.target.value)}
                      placeholder="you@example.com"
                      required
                      style={{ maxWidth: 280 }}
                    />
                    <Button type="submit" className="btn-brand px-4" disabled={alertLoading}>
                      {alertLoading ? (
                        <>
                          <Spinner as="span" animation="border" size="sm" className="me-2" />
                          {t("stockAlert.submitting")}
                        </>
                      ) : (
                        t("stockAlert.button")
                      )}
                    </Button>
                  </Form>
                )}
                {alertErr && <div className="small text-danger mt-2">{alertErr}</div>}

                <div className="d-flex flex-wrap gap-2 mt-3 pt-3 border-top">
                  <Button
                    size="sm"
                    variant={isSaved ? "danger" : "outline-secondary"}
                    onClick={handleWishlistToggle}
                    className="d-inline-flex align-items-center gap-1"
                  >
                    {isSaved ? <BsHeartFill size={13} /> : <BsHeart size={13} />}
                    <span>{isSaved ? t("wishlist.saved") : t("wishlist.addToWishlist")}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant={isComparing ? "primary" : "outline-secondary"}
                    disabled={!isComparing && compareFull}
                    onClick={() => toggleCompare(p)}
                    className="d-inline-flex align-items-center gap-1"
                  >
                    <BsArrowLeftRight size={13} />
                    <span>{isComparing ? t("compare.added") : t("compare.add")}</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Perks */}
            <div className="pd-perks-grid pt-3 border-top">
              <div className="pd-perk">
                <BsTruck className="text-primary flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold">{t("product.perkDeliveryTitle")}</div>
                  <div className="text-muted">{t("product.perkDeliverySub")}</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsArrowRepeat className="text-success flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold">{t("product.perkReturnsTitle")}</div>
                  <div className="text-muted">{t("product.perkReturnsSub")}</div>
                </div>
              </div>
              <div className="pd-perk">
                <BsShieldCheck className="text-warning flex-shrink-0" size={18} />
                <div>
                  <div className="fw-semibold">{t("product.perkSupportTitle")}</div>
                  <div className="text-muted">{t("product.perkSupportSub")}</div>
                </div>
              </div>
            </div>
          </div>
        </Col>
      </Row>

      {/* Specs Table */}
      <section className="mt-5">
        <div className="surface-card p-4">
          <div className="section-eyebrow">{t("specs.heading")}</div>
          <h2 className="h4 fw-bold mb-3">{t("specs.heading")}</h2>
          <Table responsive className="specs-table mb-0 align-middle">
            <tbody>
              <tr>
                <th>{t("specs.brand")}</th>
                <td>{brand || "—"}</td>
              </tr>
              <tr>
                <th>{t("specs.oemNumber")}</th>
                <td className="tabular-nums">{oemNumber || "—"}</td>
              </tr>
              <tr>
                <th>{t("specs.sku")}</th>
                <td className="tabular-nums">{p.sku || "—"}</td>
              </tr>
              <tr>
                <th>{t("specs.warranty")}</th>
                <td>
                  {warrantyMonths ? t("specs.warrantyMonths", { months: warrantyMonths }) : "—"}
                </td>
              </tr>
              <tr>
                <th>{t("specs.compatibility")}</th>
                <td>{fitment || t("vehicle.universalFit")}</td>
              </tr>
            </tbody>
          </Table>
        </div>
      </section>

      {/* Customer Reviews Section */}
      <section id="reviews" className="mt-5">
        <div className="surface-card p-4">
          <div className="section-eyebrow">{t("reviews.heading")}</div>
          <h2 className="h4 fw-bold mb-4">{t("reviews.heading")}</h2>

          <Row className="g-4">
            {/* Summary + Distribution */}
            <Col lg={4}>
              <div className="review-summary-card h-100">
                <div className="d-flex align-items-center gap-3 mb-3">
                  <div className="review-avg-score tabular-nums">
                    {reviewCount > 0 ? avgRating.toFixed(1) : "—"}
                  </div>
                  <div>
                    <StarDisplay rating={avgRating} size={17} />
                    <div className="text-muted small mt-1">
                      {reviewCount === 1
                        ? t("reviews.basedOn", { count: reviewCount })
                        : t("reviews.basedOnPlural", { count: reviewCount })}
                    </div>
                  </div>
                </div>

                <div className="vstack gap-2">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const cnt = Number(distribution[String(star)] ?? distribution[star] ?? 0);
                    const pct = reviewCount > 0 ? (cnt / reviewCount) * 100 : 0;
                    return (
                      <div key={star} className="review-dist-row">
                        <span className="small fw-semibold tabular-nums d-inline-flex align-items-center gap-1" style={{ width: 34 }}>
                          {star} <BsStarFill size={10} className="star-filled" />
                        </span>
                        <div className="review-dist-track">
                          <div className="review-dist-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="small text-muted tabular-nums text-end" style={{ width: 28 }}>
                          {cnt}
                        </span>
                      </div>
                    );
                  })}
                </div>

                {/* Write review box */}
                <div className="mt-4 pt-4 border-top">
                  <h3 className="h6 fw-bold mb-2">{t("reviews.writeTitle")}</h3>
                  {!isAuthenticated ? (
                    <div className="small text-muted">
                      <p className="mb-2">{t("reviews.signInPrompt")}</p>
                      <Button as={Link} to={`/login?returnUrl=${encodeURIComponent(`/products/${id}`)}`} size="sm" variant="outline-primary">
                        {t("nav.signIn")}
                      </Button>
                    </div>
                  ) : (
                    <Form onSubmit={handleSubmitReview} noValidate>
                      {revError && <Alert variant="danger" className="py-2 small">{revError}</Alert>}
                      {revOk && <Alert variant="success" className="py-2 small">{revOk}</Alert>}

                      <Form.Group className="mb-2">
                        <Form.Label className="small mb-1">{t("reviews.yourRating")}</Form.Label>
                        <div className="d-flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              className="star-picker-btn"
                              onMouseEnter={() => setHoverRating(n)}
                              onMouseLeave={() => setHoverRating(0)}
                              onClick={() => setRating(n)}
                              aria-label={`${n} stars`}
                            >
                              {n <= (hoverRating || rating) ? (
                                <BsStarFill size={20} className="star-filled" />
                              ) : (
                                <BsStar size={20} className="star-empty" />
                              )}
                            </button>
                          ))}
                        </div>
                      </Form.Group>

                      <Form.Group className="mb-2" controlId="revTitle">
                        <Form.Label className="small mb-1">{t("reviews.titleLabel")}</Form.Label>
                        <Form.Control
                          size="sm"
                          value={revTitle}
                          onChange={(e) => setRevTitle(e.target.value)}
                          placeholder={t("reviews.titlePlaceholder")}
                          maxLength={120}
                          required
                        />
                      </Form.Group>

                      <Form.Group className="mb-3" controlId="revComment">
                        <Form.Label className="small mb-1">{t("reviews.commentLabel")}</Form.Label>
                        <Form.Control
                          as="textarea"
                          rows={3}
                          size="sm"
                          value={revComment}
                          onChange={(e) => setRevComment(e.target.value)}
                          placeholder={t("reviews.commentPlaceholder")}
                          maxLength={1000}
                        />
                      </Form.Group>

                      <Button type="submit" size="sm" className="btn-brand w-100" disabled={submittingRev}>
                        {submittingRev ? (
                          <>
                            <Spinner as="span" animation="border" size="sm" className="me-2" />
                            {t("reviews.submitting")}
                          </>
                        ) : (
                          t("reviews.submit")
                        )}
                      </Button>
                    </Form>
                  )}
                </div>
              </div>
            </Col>

            {/* Review list */}
            <Col lg={8}>
              {loadingReviews ? (
                <div className="vstack gap-3">
                  {[0, 1].map((i) => (
                    <div key={i} className="skeleton" style={{ height: 110, borderRadius: 12 }} />
                  ))}
                </div>
              ) : reviewItems.length === 0 ? (
                <div className="empty-state py-5 h-100 d-flex flex-column justify-content-center">
                  <div className="fw-bold mb-1">{t("reviews.noReviewsTitle")}</div>
                  <p className="text-muted small mb-0">{t("reviews.noReviewsText")}</p>
                </div>
              ) : (
                <div className="vstack gap-3">
                  {reviewItems.map((rev) => {
                    const revId = rev.id ?? rev.Id;
                    const isOwner = Boolean(rev.isOwner ?? rev.IsOwner);
                    const verified = Boolean(rev.verifiedPurchase ?? rev.VerifiedPurchase);
                    return (
                      <article key={revId} className="review-card">
                        <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                          <div>
                            <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                              <span className="fw-bold">{rev.authorName ?? rev.AuthorName ?? "Customer"}</span>
                              {verified && (
                                <Badge bg="success" pill className="d-inline-flex align-items-center gap-1 fw-semibold" style={{ fontSize: "0.7rem" }}>
                                  <BsPatchCheckFill size={11} /> {t("reviews.verifiedPurchase")}
                                </Badge>
                              )}
                            </div>
                            <div className="d-flex align-items-center gap-2">
                              <StarDisplay rating={rev.rating ?? rev.Rating} size={13} />
                              <span className="text-muted small">
                                {formatDateShort(rev.createdAt ?? rev.CreatedAt, lang)}
                              </span>
                            </div>
                          </div>

                          {isOwner && (
                            <Button
                              type="button"
                              size="sm"
                              variant="outline-danger"
                              className="rounded-pill px-3 py-1 d-inline-flex align-items-center gap-1"
                              disabled={deletingId === revId}
                              onClick={() => handleDeleteReview(revId)}
                            >
                              <BsTrash size={12} />
                              {deletingId === revId ? t("reviews.deleting") : t("reviews.delete")}
                            </Button>
                          )}
                        </div>

                        {(rev.title ?? rev.Title) && (
                          <div className="fw-bold mb-1">{rev.title ?? rev.Title}</div>
                        )}
                        {(rev.comment ?? rev.Comment) && (
                          <p className="text-secondary small mb-0" style={{ lineHeight: 1.6 }}>
                            {rev.comment ?? rev.Comment}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </Col>
          </Row>
        </div>
      </section>

      {/* Product Q&A Section */}
      <section id="qa" className="mt-5">
        <div className="surface-card p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
            <div>
              <div className="section-eyebrow">{t("qa.eyebrow")}</div>
              <h2 className="h4 fw-bold mb-0 d-inline-flex align-items-center gap-2">
                <BsChatDots className="text-primary" size={20} />
                {t("qa.heading")}
                {(qaData?.count ?? 0) > 0 && (
                  <Badge bg="secondary" pill className="fs-6 fw-semibold">
                    {qaData.count}
                  </Badge>
                )}
              </h2>
            </div>
          </div>

          <Row className="g-4">
            <Col lg={4}>
              <div className="review-summary-card h-100">
                <h3 className="h6 fw-bold mb-2">{t("qa.askTitle")}</h3>
                <p className="small text-muted mb-3">{t("qa.askSubtitle")}</p>
                {qaErr && <Alert variant="danger" className="py-2 small">{qaErr}</Alert>}
                <Form onSubmit={handleAskQuestion} noValidate>
                  <Form.Group className="mb-2" controlId="qaAuthor">
                    <Form.Label className="small mb-1">{t("qa.nameLabel")}</Form.Label>
                    <Form.Control
                      size="sm"
                      value={qaAuthor}
                      onChange={(e) => setQaAuthor(e.target.value)}
                      placeholder={t("qa.namePlaceholder")}
                      required
                    />
                  </Form.Group>
                  <Form.Group className="mb-3" controlId="qaQuestion">
                    <Form.Label className="small mb-1">{t("qa.questionLabel")}</Form.Label>
                    <Form.Control
                      as="textarea"
                      rows={3}
                      size="sm"
                      value={qaText}
                      onChange={(e) => setQaText(e.target.value)}
                      placeholder={t("qa.questionPlaceholder")}
                      maxLength={600}
                      required
                    />
                  </Form.Group>
                  <Button type="submit" size="sm" className="btn-brand w-100 d-inline-flex align-items-center justify-content-center gap-2" disabled={qaSubmitting}>
                    {qaSubmitting ? (
                      <>
                        <Spinner as="span" animation="border" size="sm" />
                        {t("qa.submitting")}
                      </>
                    ) : (
                      <>
                        <BsSend size={13} /> {t("qa.submit")}
                      </>
                    )}
                  </Button>
                </Form>
              </div>
            </Col>

            <Col lg={8}>
              {loadingQa ? (
                <div className="skeleton" style={{ height: 110, borderRadius: 12 }} />
              ) : (qaData?.items?.length ?? 0) === 0 ? (
                <div className="empty-state py-5 h-100 d-flex flex-column justify-content-center">
                  <div className="fw-bold mb-1">{t("qa.emptyTitle")}</div>
                  <p className="text-muted small mb-0">{t("qa.emptyText")}</p>
                </div>
              ) : (
                <div className="vstack gap-3">
                  {qaData.items.map((item) => (
                    <article key={item.id} className="review-card">
                      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                        <span className="fw-bold small">{item.authorName}</span>
                        <span className="text-muted" style={{ fontSize: "0.74rem" }}>
                          {formatDateShort(item.createdAt, lang)}
                        </span>
                      </div>
                      <div className="fw-semibold mb-2">
                        Q: {item.question}
                      </div>
                      {item.answer ? (
                        <div className="qa-answer-box">
                          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                            <Badge bg="success" pill style={{ fontSize: "0.68rem" }}>
                              {t("qa.answeredBadge")}
                            </Badge>
                            {item.answeredBy && (
                              <span className="small fw-semibold text-muted">{item.answeredBy}</span>
                            )}
                            {item.answeredAt && (
                              <span className="text-muted ms-auto" style={{ fontSize: "0.72rem" }}>
                                {formatDateShort(item.answeredAt, lang)}
                              </span>
                            )}
                          </div>
                          <div className="small">{item.answer}</div>
                        </div>
                      ) : (
                        <Badge bg="warning" text="dark" pill style={{ fontSize: "0.68rem" }}>
                          {t("qa.pendingBadge")}
                        </Badge>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </Col>
          </Row>
        </div>
      </section>

      {/* Frequently Bought Together Recommendations */}
      {recommendations.length > 0 && (
        <section className="mt-5 pt-3">
          <div className="mb-3">
            <div className="section-eyebrow">{t("product.frequentlyBoughtEyebrow")}</div>
            <h2 className="h4 fw-bold mb-0">{t("product.frequentlyBought")}</h2>
          </div>
          <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
            {recommendations.slice(0, 4).map((rec, idx) => (
              <Col key={rec.id ?? rec.Id ?? idx}>
                <ProductCard product={rec} onAdd={add} staggerIndex={idx} />
              </Col>
            ))}
          </Row>
        </section>
      )}

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-5 pt-3">
          <div className="d-flex justify-content-between align-items-end mb-3">
            <div>
              <div className="section-eyebrow">
                {t("product.relatedEyebrow", { category: displayCategory || t("product.thisCategory") })}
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

      {/* Recently Viewed Strip */}
      <RecentlyViewedStrip excludeId={p.id ?? p.Id} className="mt-5 pt-2" />
    </Container>
  );
}
