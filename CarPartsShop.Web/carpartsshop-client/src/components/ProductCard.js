import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  BsCartPlus,
  BsCheck2,
  BsCarFront,
  BsHeart,
  BsHeartFill,
  BsStarFill,
  BsArrowLeftRight,
  BsEye,
} from "react-icons/bs";
import { flyToCart } from "../utilities/flyToCart";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney, formatVehicleFitment } from "../utilities/format";
import { useI18n } from "../context/I18nContext";
import { useWishlist } from "../context/WishlistContext";
import { useCompare } from "../context/CompareContext";
import { useGarage } from "../context/GarageContext";
import { useToast } from "../context/ToastContext";
import { translateCategoryName } from "../i18n/translations";
import QuickViewModal from "./QuickViewModal";

function ProductCard({ product, onAdd, staggerIndex = 0 }) {
  const { t, lang } = useI18n();
  const { has, toggle } = useWishlist();
  const { has: inCompare, toggle: toggleCompare, isFull: compareFull, max: compareMax } = useCompare();
  const { activeVehicle, checkFitment } = useGarage();
  const toast = useToast();

  const id = product.id ?? product.Id;
  const name = product.name ?? product.Name ?? "Auto Part";
  const price = Number(product.price ?? product.Price ?? 0);
  const imageUrl = product.imageUrl ?? product.ImageUrl;
  const sku = product.sku ?? product.Sku;
  const brand = product.brand ?? product.Brand;
  const averageRating = Number(product.averageRating ?? product.AverageRating ?? 0);
  const reviewCount = Number(product.reviewCount ?? product.ReviewCount ?? 0);
  const rawCategoryName = product.categoryName ?? product.CategoryName;
  const categoryName = translateCategoryName(rawCategoryName, lang);
  const stockRaw = product.quantityInStock ?? product.QuantityInStock;
  const hasStockField = typeof stockRaw === "number";
  const outOfStock = hasStockField && stockRaw <= 0;
  const lowStock = hasStockField && stockRaw > 0 && stockRaw <= 5;
  const fitment = useMemo(() => formatVehicleFitment(product), [product]);
  const garageMatch = useMemo(() => checkFitment(product), [checkFitment, product]);
  const isSaved = has(id);
  const isComparing = inCompare(id);

  const [added, setAdded] = useState(false);
  const [heartPop, setHeartPop] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const timerRef = useRef(null);
  const popTimerRef = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      clearTimeout(popTimerRef.current);
    },
    []
  );

  const src = useMemo(
    () => resolveImageUrl(imageUrl, name, rawCategoryName),
    [imageUrl, name, rawCategoryName]
  );
  const onError = useMemo(() => handleImageError(name), [name]);

  const handleAdd = useCallback(
    (e) => {
      if (outOfStock) return;
      onAdd?.(product);
      toast.success(t("toasts.addedToCart", { name }));
      setAdded(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setAdded(false), 1100);

      const card = e.currentTarget.closest(".product-card");
      const imgEl = card?.querySelector("img");
      if (imgEl) {
        flyToCart(src, imgEl);
      }
    },
    [onAdd, outOfStock, product, src, toast, t, name]
  );

  const handleWishlist = useCallback(
    (e) => {
      e.preventDefault();
      e.stopPropagation();
      const nowSaved = toggle(product);
      toast.info(
        t(nowSaved ? "toasts.wishlistAdded" : "toasts.wishlistRemoved", { name })
      );
      setHeartPop(true);
      clearTimeout(popTimerRef.current);
      popTimerRef.current = setTimeout(() => setHeartPop(false), 360);
    },
    [product, toggle, toast, t, name]
  );

  return (
    <article
      className="product-card stagger-card"
      style={{ "--stagger-idx": staggerIndex }}
    >
      <div className="product-card-media-wrap">
        <Link to={`/products/${id}`} className="product-card-media" aria-label={name}>
          <img
            src={src}
            alt={name}
            loading="lazy"
            decoding="async"
            onError={onError}
            className="product-card-img"
          />
          <div className="product-card-badges">
            {categoryName ? (
              <span className="pill-badge cat text-truncate" style={{ maxWidth: "56%" }}>
                {categoryName}
              </span>
            ) : (
              <span />
            )}
            {hasStockField && (
              <span
                className={`pill-badge ${
                  outOfStock ? "out-stock" : lowStock ? "low-stock" : "in-stock"
                }`}
              >
                {outOfStock
                  ? t("common.outOfStock")
                  : lowStock
                  ? t("common.lowStock", { count: stockRaw })
                  : t("common.inStock")}
              </span>
            )}
          </div>
        </Link>

        {/* Floating Quick View, Compare & Wishlist Toggles */}
        <div className="card-float-actions">
          <button
            type="button"
            className="compare-fab"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setQuickOpen(true);
            }}
            aria-label={t("quickView.button")}
            title={t("quickView.button")}
          >
            <BsEye size={13} />
          </button>

          <button
            type="button"
            className={`compare-fab${isComparing ? " is-active" : ""}`}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!isComparing && compareFull) {
                toast.warning(t("toasts.compareMax", { max: compareMax }));
                return;
              }
              toggleCompare(product);
              toast.info(t(isComparing ? "toasts.compareRemoved" : "toasts.compareAdded"));
            }}
            aria-label={isComparing ? t("compare.remove") : t("compare.add")}
            aria-pressed={isComparing}
            title={
              !isComparing && compareFull
                ? t("compare.maxReached", { max: compareMax })
                : isComparing
                ? t("compare.added")
                : t("compare.add")
            }
          >
            <BsArrowLeftRight size={13} />
          </button>

          <button
            type="button"
            className={`wishlist-fab${isSaved ? " is-saved" : ""}${heartPop ? " is-popping" : ""}`}
            onClick={handleWishlist}
            aria-label={isSaved ? t("wishlist.removeFromWishlist") : t("wishlist.addToWishlist")}
            aria-pressed={isSaved}
            title={isSaved ? t("wishlist.removeFromWishlist") : t("wishlist.addToWishlist")}
          >
            {isSaved ? <BsHeartFill size={14} /> : <BsHeart size={14} />}
          </button>
        </div>
      </div>

      <div className="product-card-body">
        <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
          {brand ? (
            <span className="brand-pill text-truncate">{brand}</span>
          ) : sku ? (
            <div className="product-card-sku text-truncate mb-0">
              {t("common.sku")}: {sku}
            </div>
          ) : (
            <span />
          )}

          {reviewCount > 0 && (
            <span className="rating-chip flex-shrink-0" title={`${averageRating.toFixed(1)} (${reviewCount})`}>
              <BsStarFill size={11} />
              <span className="tabular-nums">{averageRating.toFixed(1)}</span>
              <span className="rating-chip-count tabular-nums">({reviewCount})</span>
            </span>
          )}
        </div>

        <Link to={`/products/${id}`} className="product-card-title text-decoration-none">
          {name}
        </Link>

        {/* Vehicle Compatibility Badge (smart garage-aware when active vehicle is set) */}
        <div className="mt-1 mb-2">
          {activeVehicle && garageMatch === "fits" ? (
            <span className="vehicle-fit-badge is-garage-fit">
              <BsCarFront size={11} className="flex-shrink-0" />
              <span>{t("garage.fitsYour", { make: activeVehicle.make, model: activeVehicle.model })}</span>
            </span>
          ) : activeVehicle && garageMatch === "mismatch" ? (
            <span
              className="vehicle-fit-badge is-garage-mismatch"
              title={fitment || t("garage.differentModel")}
            >
              <BsCarFront size={11} className="flex-shrink-0" />
              <span>{t("garage.differentModel")}</span>
            </span>
          ) : (
            <span
              className={`vehicle-fit-badge${fitment ? " is-specific" : " is-universal"}`}
              title={fitment || t("vehicle.universalFit")}
            >
              <BsCarFront size={11} className="flex-shrink-0" />
              <span>{fitment || t("vehicle.universalFit")}</span>
            </span>
          )}
        </div>

        <div className="product-card-footer">
          <div className="product-card-price">{formatMoney(price, lang)}</div>
          <button
            type="button"
            className={`btn-add-cart${added ? " is-added" : ""}`}
            onClick={handleAdd}
            disabled={outOfStock}
            aria-label={outOfStock ? t("common.outOfStock") : `${t("common.add")} ${name}`}
          >
            {added ? (
              <>
                <BsCheck2 size={15} /> {t("common.added")}
              </>
            ) : outOfStock ? (
              t("common.soldOut")
            ) : (
              <>
                <BsCartPlus size={14} /> {t("common.add")}
              </>
            )}
          </button>
        </div>
      </div>

      <QuickViewModal
        product={product}
        show={quickOpen}
        onHide={() => setQuickOpen(false)}
      />
    </article>
  );
}

export default memo(ProductCard);
