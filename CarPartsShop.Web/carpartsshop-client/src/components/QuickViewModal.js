import { useEffect, useMemo, useState } from "react";
import { Modal, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsCartPlus,
  BsCheck2,
  BsHeart,
  BsHeartFill,
  BsStarFill,
  BsStar,
  BsCarFront,
  BsArrowRight,
  BsCheckCircleFill,
  BsXCircleFill,
} from "react-icons/bs";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney, formatVehicleFitment } from "../utilities/format";
import { useCart } from "../context/CartContext";
import { useWishlist } from "../context/WishlistContext";
import { useGarage } from "../context/GarageContext";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../context/I18nContext";
import { translateCategoryName } from "../i18n/translations";

export default function QuickViewModal({ product, show, onHide }) {
  const { add } = useCart();
  const { has: inWishlist, toggle: toggleWishlist } = useWishlist();
  const { activeVehicle, checkFitment } = useGarage();
  const toast = useToast();
  const { t, lang } = useI18n();

  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    setQty(1);
    setAdded(false);
  }, [product?.id, product?.Id, show]);

  const id = product?.id ?? product?.Id;
  const name = product?.name ?? product?.Name ?? "";
  const brand = product?.brand ?? product?.Brand ?? "";
  const sku = product?.sku ?? product?.Sku ?? "";
  const oemNumber = product?.oemNumber ?? product?.OemNumber ?? "";
  const price = Number(product?.price ?? product?.Price ?? 0);
  const averageRating = Number(product?.averageRating ?? product?.AverageRating ?? 0);
  const reviewCount = Number(product?.reviewCount ?? product?.ReviewCount ?? 0);
  const categoryName = translateCategoryName(
    product?.categoryName ?? product?.CategoryName,
    lang
  );
  const stockRaw = product?.quantityInStock ?? product?.QuantityInStock;
  const hasStockField = typeof stockRaw === "number";
  const inStock = !hasStockField || stockRaw > 0;
  const lowStock = hasStockField && stockRaw > 0 && stockRaw <= 5;
  const maxQty = hasStockField ? Math.max(1, Math.min(99, stockRaw)) : 99;

  const fitment = useMemo(() => formatVehicleFitment(product), [product]);
  const garageMatch = useMemo(() => checkFitment(product), [checkFitment, product]);
  const imgSrc = useMemo(
    () =>
      resolveImageUrl(
        product?.imageUrl ?? product?.ImageUrl,
        name,
        product?.categoryName ?? product?.CategoryName
      ),
    [product, name]
  );
  const isSaved = id != null && inWishlist(id);

  if (!product) return null;

  function handleAdd() {
    if (!inStock) return;
    add(product, qty);
    setAdded(true);
    toast.success(t("toasts.addedToCart", { name }));
    window.setTimeout(() => setAdded(false), 1200);
  }

  function handleWishlist() {
    const saved = toggleWishlist(product);
    if (saved) toast.info(t("toasts.wishlistAdded", { name }));
    else toast.info(t("toasts.wishlistRemoved", { name }));
  }

  return (
    <Modal show={show} onHide={onHide} size="lg" centered>
      <Modal.Header closeButton className="border-bottom">
        <Modal.Title className="h6 fw-bold text-uppercase text-muted" style={{ letterSpacing: "0.06em" }}>
          {t("quickView.title")}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="p-4">
        <Row className="g-4 align-items-start">
          <Col md={5}>
            <div className="pd-image-wrapper rounded-3 overflow-hidden border bg-light">
              <img
                src={imgSrc}
                alt={name}
                onError={handleImageError(name)}
                className="w-100 h-100 object-fit-cover"
              />
            </div>
          </Col>

          <Col md={7} className="vstack gap-2">
            <div className="d-flex flex-wrap align-items-center gap-2">
              {brand && <span className="brand-pill lg">{brand}</span>}
              {categoryName && (
                <span className="pill-badge cat" style={{ background: "var(--ssp-primary-soft)", color: "var(--ssp-primary)" }}>
                  {categoryName}
                </span>
              )}
              {hasStockField && (
                <span className={`pill-badge ${!inStock ? "out-stock" : lowStock ? "low-stock" : "in-stock"}`}>
                  {inStock ? <BsCheckCircleFill size={11} /> : <BsXCircleFill size={11} />}
                  {!inStock
                    ? t("product.outOfStock")
                    : lowStock
                    ? t("product.lowStock", { count: stockRaw })
                    : t("product.inStockCount", { count: stockRaw })}
                </span>
              )}
            </div>

            <h2 className="h4 fw-bold mb-0">{name}</h2>

            <div className="d-flex flex-wrap align-items-center gap-3 small text-muted">
              {sku && (
                <span>
                  {t("common.sku")}: <strong className="pd-sku-value tabular-nums">{sku}</strong>
                </span>
              )}
              {oemNumber && (
                <span>
                  {t("specs.oemNumber")}: <strong className="pd-sku-value tabular-nums">{oemNumber}</strong>
                </span>
              )}
            </div>

            {reviewCount > 0 && (
              <div className="d-inline-flex align-items-center gap-2 small">
                <span className="star-row">
                  {[1, 2, 3, 4, 5].map((n) =>
                    n <= Math.round(averageRating) ? (
                      <BsStarFill key={n} size={13} className="star-filled" />
                    ) : (
                      <BsStar key={n} size={13} className="star-empty" />
                    )
                  )}
                </span>
                <span className="fw-bold tabular-nums">{averageRating.toFixed(1)}</span>
                <span className="text-muted">({reviewCount})</span>
              </div>
            )}

            {/* Garage-aware Fitment Badge */}
            <div>
              <span
                className={`vehicle-fit-badge${
                  activeVehicle && garageMatch === "fits"
                    ? " is-garage-fit"
                    : activeVehicle && garageMatch === "mismatch"
                    ? " is-garage-mismatch"
                    : fitment
                    ? " is-specific"
                    : " is-universal"
                }`}
              >
                <BsCarFront size={12} className="flex-shrink-0" />
                <span>
                  {activeVehicle && garageMatch === "fits"
                    ? t("garage.fitsYour", { make: activeVehicle.make, model: activeVehicle.model })
                    : activeVehicle && garageMatch === "mismatch"
                    ? `${t("garage.differentModel")}${fitment ? ` · ${fitment}` : ""}`
                    : fitment || t("vehicle.universalFit")}
                </span>
              </span>
            </div>

            <div className="pd-price fs-3 my-1">{formatMoney(price, lang)}</div>

            <div className="d-flex flex-wrap align-items-center gap-2 pt-2">
              {inStock && (
                <div className="qty-stepper sm" aria-label={t("product.quantity")}>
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
                      if (!Number.isNaN(v)) setQty(Math.min(Math.max(Math.round(v), 1), maxQty));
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
              )}

              <Button
                className={`${added ? "btn-success" : "btn-brand"} px-3 d-inline-flex align-items-center gap-2`}
                disabled={!inStock}
                onClick={handleAdd}
              >
                {added ? (
                  <>
                    <BsCheck2 size={17} /> {t("product.addedToCart")}
                  </>
                ) : inStock ? (
                  <>
                    <BsCartPlus size={15} /> {t("product.addToCart")}
                  </>
                ) : (
                  t("common.outOfStock")
                )}
              </Button>

              <Button
                variant={isSaved ? "danger" : "outline-secondary"}
                onClick={handleWishlist}
                className="d-inline-flex align-items-center justify-content-center"
                aria-label={isSaved ? t("wishlist.removeFromWishlist") : t("wishlist.addToWishlist")}
                title={isSaved ? t("wishlist.removeFromWishlist") : t("wishlist.addToWishlist")}
              >
                {isSaved ? <BsHeartFill size={15} /> : <BsHeart size={15} />}
              </Button>
            </div>

            <div className="pt-2 mt-1 border-top">
              <Link
                to={`/products/${id}`}
                onClick={onHide}
                className="small fw-semibold d-inline-flex align-items-center gap-1"
              >
                {t("quickView.fullDetails")} <BsArrowRight size={13} />
              </Link>
            </div>
          </Col>
        </Row>
      </Modal.Body>
    </Modal>
  );
}
