import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { BsGeoAlt, BsClock, BsLightningCharge } from "react-icons/bs";
import { getRecentActivity } from "../services/productService";
import { useI18n } from "../context/I18nContext";

function formatRelativeTime(iso, lang = "en") {
  if (!iso) return "";
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return lang === "bg" ? "току-що" : "just now";
  const mins = Math.floor(ms / 60_000);
  if (mins < 1) return lang === "bg" ? "току-що" : "just now";
  if (mins < 60) return lang === "bg" ? `преди ${mins} мин.` : `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return lang === "bg" ? `преди ${hrs} ч.` : `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return lang === "bg" ? `преди ${days} д.` : `${days}d ago`;
}

export default function RecentActivityStrip() {
  const { t, lang } = useI18n();
  const { data: items = [] } = useQuery({
    queryKey: ["recent-activity"],
    queryFn: () => getRecentActivity(6),
    staleTime: 2 * 60_000,
    retry: 1,
  });

  if (!items.length) return null;

  return (
    <section className="recent-activity-section py-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span className="activity-pulse-dot" aria-hidden="true" />
          <div>
            <div className="section-eyebrow mb-0">{t("activity.eyebrow")}</div>
            <h2 className="h5 fw-bold mb-0">{t("activity.title")}</h2>
          </div>
        </div>
        <span className="small text-muted d-inline-flex align-items-center gap-1">
          <BsLightningCharge size={13} className="text-warning" />
          {t("activity.simBadge")}
        </span>
      </div>

      <div className="activity-grid">
        {items.slice(0, 6).map((item) => {
          const content = (
            <div className="activity-card h-100">
              <div className="d-flex align-items-center justify-content-between gap-2 small mb-1">
                <span className="d-inline-flex align-items-center gap-1 fw-bold text-primary">
                  <BsGeoAlt size={12} />
                  <span>{item.city || t("activity.defaultCity")}</span>
                </span>
                <span className="text-muted d-inline-flex align-items-center gap-1" style={{ fontSize: "0.72rem" }}>
                  <BsClock size={10} />
                  <span>{formatRelativeTime(item.createdAt, lang)}</span>
                </span>
              </div>
              <div className="small fw-semibold activity-part-name text-truncate">
                {item.partName}
              </div>
            </div>
          );

          return item.partId ? (
            <Link key={item.id} to={`/products/${item.partId}`} className="text-decoration-none">
              {content}
            </Link>
          ) : (
            <div key={item.id}>{content}</div>
          );
        })}
      </div>
    </section>
  );
}
