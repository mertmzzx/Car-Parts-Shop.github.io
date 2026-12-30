import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Container, Row, Col, Button, Badge } from "react-bootstrap";
import { BsLightningChargeFill, BsCartPlus, BsCheck2, BsClock, BsArrowRight } from "react-icons/bs";
import { getDeals } from "../services/productService";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../context/I18nContext";
import { translateCategoryName } from "../i18n/translations";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney } from "../utilities/format";

function formatCountdown(targetIso, nowMs) {
  if (!targetIso) return "23:59:59";
  const targetMs = new Date(targetIso).getTime();
  if (!Number.isFinite(targetMs)) return "23:59:59";
  const diffSec = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, "0")).join(":");
}

export default function DealsOfTheDay() {
  const { add } = useCart();
  const toast = useToast();
  const { t, lang } = useI18n();
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [addedId, setAddedId] = useState(null);

  const { data: deals = [] } = useQuery({
    queryKey: ["deals-of-the-day"],
    queryFn: () => getDeals(4),
    staleTime: 2 * 60_000,
    retry: 1,
  });

  useEffect(() => {
    if (!deals.length) return undefined;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [deals.length]);

  const earliestExpiry = useMemo(() => {
    const valid = deals.map((d) => d.expiresAtUtc).filter(Boolean);
    return valid[0] || null;
  }, [deals]);

  if (!deals.length) return null;

  const countdown = formatCountdown(earliestExpiry, nowMs);

  function handleAddDeal(deal) {
    const p = deal.part;
    const id = p.id ?? p.Id;
    add({ ...p, id, price: deal.dealPrice }, 1);
    setAddedId(id);
    toast.success(t("toasts.addedToCart", { name: p.name ?? p.Name }));
    window.setTimeout(() => setAddedId((cur) => (cur === id ? null : cur)), 1200);
  }

  return (
    <section className="deals-section py-4 py-md-5">
      <Container fluid="xl" className="px-3 px-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
          <div>
            <div className="section-eyebrow d-inline-flex align-items-center gap-1 text-danger">
              <BsLightningChargeFill size={12} /> {t("deals.eyebrow")}
            </div>
            <h2 className="h3 fw-bold mb-0">{t("deals.title")}</h2>
          </div>

          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className="deals-countdown-badge tabular-nums" aria-live="off">
              <BsClock size={13} />
              <span>{t("deals.endsIn")}</span>
              <strong>{countdown}</strong>
            </span>
            <Link to="/products" className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold">
              {t("home.exploreAll")} <BsArrowRight className="ms-1" />
            </Link>
          </div>
        </div>

        <Row xs={1} sm={2} lg={4} className="g-3 g-md-4">
          {deals.slice(0, 4).map((deal, idx) => {
            const p = deal.part;
            const id = p.id ?? p.Id;
            const name = p.name ?? p.Name ?? "Auto Part";
            const catRaw = p.categoryName ?? p.CategoryName ?? "";
            const sku = p.sku ?? p.Sku ?? "";
            const brand = p.brand ?? p.Brand ?? "";
            const isAdded = addedId === id;
            const imgSrc = resolveImageUrl(p.imageUrl ?? p.ImageUrl, name, catRaw, sku);

            return (
              <Col key={id ?? idx} className="stagger-card" style={{ "--stagger-idx": idx }}>
                <article className="deal-card h-100 d-flex flex-column">
                  <Link to={`/products/${id}`} className="deal-card-media position-relative">
                    <img
                      src={imgSrc}
                      alt={name}
                      loading="lazy"
                      decoding="async"
                      onError={handleImageError(name)}
                      className="w-100 h-100 object-fit-cover"
                    />
                    {deal.dealDiscountPercent > 0 && (
                      <Badge bg="danger" pill className="deal-discount-badge fw-bold tabular-nums">
                        −{deal.dealDiscountPercent}%
                      </Badge>
                    )}
                  </Link>

                  <div className="p-3 d-flex flex-column flex-grow-1">
                    <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                      {brand ? (
                        <span className="brand-pill text-truncate">{brand}</span>
                      ) : catRaw ? (
                        <span className="small text-muted text-truncate">
                          {translateCategoryName(catRaw, lang)}
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="deals-mini-timer tabular-nums">
                        {formatCountdown(deal.expiresAtUtc || earliestExpiry, nowMs)}
                      </span>
                    </div>

                    <Link to={`/products/${id}`} className="fw-bold small deal-card-title text-decoration-none text-truncate-2 mb-2">
                      {name}
                    </Link>

                    <div className="mt-auto pt-2 border-top d-flex align-items-center justify-content-between gap-2">
                      <div>
                        <div className="fw-bold fs-5 text-danger lh-1 tabular-nums">
                          {formatMoney(deal.dealPrice, lang)}
                        </div>
                        {deal.originalPrice > deal.dealPrice && (
                          <div className="text-muted text-decoration-line-through tabular-nums" style={{ fontSize: "0.75rem" }}>
                            {formatMoney(deal.originalPrice, lang)}
                          </div>
                        )}
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        className={`${isAdded ? "btn-success" : "btn-brand"} rounded-pill px-3 d-inline-flex align-items-center gap-1`}
                        onClick={() => handleAddDeal(deal)}
                      >
                        {isAdded ? (
                          <>
                            <BsCheck2 size={15} /> {t("common.added")}
                          </>
                        ) : (
                          <>
                            <BsCartPlus size={14} /> {t("common.add")}
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </article>
              </Col>
            );
          })}
        </Row>
      </Container>
    </section>
  );
}
