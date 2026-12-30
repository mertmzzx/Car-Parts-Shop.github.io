import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "react-bootstrap";
import { BsClockHistory, BsTrash } from "react-icons/bs";
import { clearRecentlyViewed, getRecentlyViewed } from "../utilities/recentlyViewed";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney } from "../utilities/format";
import { useI18n } from "../context/I18nContext";

export default function RecentlyViewedStrip({ excludeId = null, className = "" }) {
  const { t, lang } = useI18n();
  const [items, setItems] = useState(() => getRecentlyViewed(excludeId));

  useEffect(() => {
    const sync = () => setItems(getRecentlyViewed(excludeId));
    sync();
    window.addEventListener("ssp:recently-viewed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("ssp:recently-viewed", sync);
      window.removeEventListener("storage", sync);
    };
  }, [excludeId]);

  if (!items.length) return null;

  return (
    <section className={`recently-viewed-section ${className}`}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span className="rv-icon-box">
            <BsClockHistory size={16} />
          </span>
          <div>
            <div className="section-eyebrow mb-0">{t("recent.eyebrow")}</div>
            <h2 className="h5 fw-bold mb-0">{t("recent.title")}</h2>
          </div>
        </div>
        <Button
          type="button"
          variant="link"
          size="sm"
          className="text-muted text-decoration-none p-0 d-inline-flex align-items-center gap-1"
          onClick={clearRecentlyViewed}
        >
          <BsTrash size={12} /> {t("common.clear")}
        </Button>
      </div>

      <div className="rv-strip scroll-x">
        {items.map((item) => (
          <Link
            key={item.id}
            to={`/products/${item.id}`}
            className="rv-card text-decoration-none"
          >
            <div className="rv-card-media">
              <img
                src={resolveImageUrl(item.imageUrl, item.name, item.categoryName)}
                alt={item.name}
                loading="lazy"
                decoding="async"
                onError={handleImageError(item.name)}
              />
            </div>
            <div className="rv-card-body">
              {item.brand && (
                <div className="rv-card-brand text-truncate">{item.brand}</div>
              )}
              <div className="rv-card-title text-truncate-2">{item.name}</div>
              <div className="rv-card-price tabular-nums">{formatMoney(item.price, lang)}</div>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
