import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BsCartPlus, BsCheck2, BsCarFront } from "react-icons/bs";
import { flyToCart } from "../utilities/flyToCart";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney, formatVehicleFitment } from "../utilities/format";
import { useI18n } from "../context/I18nContext";

function ProductCard({ product, onAdd, staggerIndex = 0 }) {
  const { t, lang } = useI18n();
  const id = product.id ?? product.Id;
  const name = product.name ?? product.Name ?? "Auto Part";
  const price = Number(product.price ?? product.Price ?? 0);
  const imageUrl = product.imageUrl ?? product.ImageUrl;
  const sku = product.sku ?? product.Sku;
  const categoryName = product.categoryName ?? product.CategoryName;
  const stockRaw = product.quantityInStock ?? product.QuantityInStock;
  const hasStockField = typeof stockRaw === "number";
  const outOfStock = hasStockField && stockRaw <= 0;
  const lowStock = hasStockField && stockRaw > 0 && stockRaw <= 5;
  const fitment = useMemo(() => formatVehicleFitment(product), [product]);

  const [added, setAdded] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const src = useMemo(() => resolveImageUrl(imageUrl, name), [imageUrl, name]);
  const onError = useMemo(() => handleImageError(name), [name]);

  const handleAdd = useCallback(
    (e) => {
      if (outOfStock) return;
      onAdd?.(product);
      setAdded(true);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setAdded(false), 1100);

      const card = e.currentTarget.closest(".product-card");
      const imgEl = card?.querySelector("img");
      if (imgEl) {
        flyToCart(src, imgEl);
      }
    },
    [onAdd, outOfStock, product, src]
  );

  return (
    <article
      className="product-card stagger-card"
      style={{ "--stagger-idx": staggerIndex }}
    >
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

      <div className="product-card-body">
        {sku && (
          <div className="product-card-sku text-truncate">
            {t("common.sku")}: {sku}
          </div>
        )}
        <Link to={`/products/${id}`} className="product-card-title text-decoration-none">
          {name}
        </Link>

        {/* Vehicle Compatibility Badge */}
        <div className="mt-1 mb-2">
          <span
            className={`vehicle-fit-badge text-truncate${fitment ? " is-specific" : " is-universal"}`}
            title={fitment || t("vehicle.universalFit")}
          >
            <BsCarFront size={11} className="flex-shrink-0" />
            <span className="text-truncate">
              {fitment || t("common.universal")}
            </span>
          </span>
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
    </article>
  );
}

export default memo(ProductCard);
