import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Container, Row, Col, Button, Badge, Alert } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsBoxSeam,
  BsCarFront,
  BsCartPlus,
  BsCheck2,
  BsArrowRight,
  BsTagFill,
} from "react-icons/bs";
import { getBundles } from "../../services/bundleService";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../context/I18nContext";
import { resolveImageUrl, handleImageError } from "../../utilities/image";
import { formatMoney, formatVehicleFitment } from "../../utilities/format";

export default function Bundles() {
  const { add } = useCart();
  const toast = useToast();
  const { t, lang } = useI18n();
  const [addedId, setAddedId] = useState(null);

  const { data: bundles = [], isLoading, isError } = useQuery({
    queryKey: ["bundles"],
    queryFn: getBundles,
    staleTime: 5 * 60_000,
  });

  function handleAddKit(bundle) {
    if (!bundle?.items?.length) return;
    bundle.items.forEach((it) => {
      add(
        {
          id: it.partId,
          name: it.name,
          price: it.price,
          imageUrl: it.imageUrl,
          sku: it.sku,
          brand: it.brand,
        },
        it.quantity || 1
      );
    });
    setAddedId(bundle.id);
    toast.success(t("toasts.bundleAdded", { name: bundle.name }));
    setTimeout(() => setAddedId((cur) => (cur === bundle.id ? null : cur)), 1800);
  }

  return (
    <div className="bundles-page">
      {/* Hero */}
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="animate-fade-up" style={{ maxWidth: 680 }}>
            <div className="hero-eyebrow mb-3">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              {t("bundles.eyebrow")}
            </div>
            <h1 className="hero-title mb-2" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.85rem)" }}>
              {t("bundles.title1")}{" "}
              <span className="hero-title-accent">{t("bundles.title2")}</span>
            </h1>
            <p className="hero-subtitle mb-0">{t("bundles.subtitle")}</p>
          </div>
        </Container>
      </section>

      <Container fluid="xl" className="px-3 px-md-4 py-5">
        {isError && <Alert variant="warning">{t("bundles.loadError")}</Alert>}

        {isLoading ? (
          <Row className="g-4">
            {[0, 1].map((i) => (
              <Col key={i} lg={6}>
                <div className="skeleton" style={{ height: 340, borderRadius: 16 }} />
              </Col>
            ))}
          </Row>
        ) : bundles.length === 0 ? (
          <div className="empty-state mx-auto" style={{ maxWidth: 520 }}>
            <div className="empty-state-icon">
              <BsBoxSeam size={26} />
            </div>
            <h2 className="h4 fw-bold mb-2">{t("bundles.emptyTitle")}</h2>
            <p className="text-muted small mb-4">{t("bundles.emptyText")}</p>
            <Button as={Link} to="/products" className="btn-brand px-4">
              {t("home.browseCatalog")} <BsArrowRight className="ms-2" />
            </Button>
          </div>
        ) : (
          <Row className="g-4">
            {bundles.map((bundle, idx) => {
              const fitment = formatVehicleFitment(bundle);
              const isAdded = addedId === bundle.id;
              return (
                <Col key={bundle.id} lg={6} className="stagger-card" style={{ "--stagger-idx": idx }}>
                  <article className="bundle-card h-100 d-flex flex-column">
                    <div className="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-2">
                      <div>
                        <h2 className="h4 fw-bold mb-1">{bundle.name}</h2>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          {bundle.discountPercent > 0 && (
                            <Badge bg="danger" pill className="d-inline-flex align-items-center gap-1 fw-bold">
                              <BsTagFill size={10} />
                              {t("bundles.savePercent", { percent: bundle.discountPercent })}
                            </Badge>
                          )}
                          <span className={`vehicle-fit-badge${fitment ? " is-specific" : " is-universal"}`}>
                            <BsCarFront size={11} className="flex-shrink-0" />
                            <span>{fitment || t("vehicle.universalFit")}</span>
                          </span>
                        </div>
                      </div>
                      <span className="badge bg-primary-subtle text-primary fw-semibold rounded-pill">
                        {bundle.totalItems} {bundle.totalItems === 1 ? t("common.item") : t("common.items")}
                      </span>
                    </div>

                    {bundle.description && (
                      <p className="text-secondary small mb-3">{bundle.description}</p>
                    )}

                    {/* Included parts list */}
                    <div className="bundle-items-list vstack gap-2 mb-4 flex-grow-1">
                      <div className="small fw-bold text-uppercase text-muted" style={{ letterSpacing: "0.05em" }}>
                        {t("bundles.includes")}
                      </div>
                      {bundle.items.map((it) => (
                        <Link
                          key={it.partId}
                          to={`/products/${it.partId}`}
                          className="bundle-item-row text-decoration-none"
                        >
                          <img
                            src={resolveImageUrl(it.imageUrl, it.name, it.categoryName, it.sku)}
                            alt={it.name}
                            loading="lazy"
                            onError={handleImageError(it.name)}
                            className="bundle-item-thumb"
                          />
                          <div className="min-w-0 flex-grow-1">
                            <div className="fw-semibold small text-truncate bundle-item-name">
                              {it.name}
                            </div>
                            <div className="text-muted" style={{ fontSize: "0.72rem" }}>
                              {it.brand ? `${it.brand} · ` : ""}
                              {it.sku ? `${t("common.sku")}: ${it.sku}` : ""}
                            </div>
                          </div>
                          <div className="text-end flex-shrink-0">
                            <div className="small fw-bold tabular-nums bundle-item-name">
                              ×{it.quantity}
                            </div>
                            <div className="text-muted tabular-nums" style={{ fontSize: "0.72rem" }}>
                              {formatMoney(it.price, lang)}
                            </div>
                          </div>
                        </Link>
                      ))}
                    </div>

                    {/* Price & Add Kit CTA */}
                    <div className="bundle-footer d-flex flex-wrap align-items-center justify-content-between gap-3 pt-3 border-top">
                      <div>
                        <div className="d-flex align-items-baseline gap-2">
                          <span className="h4 fw-bold mb-0 text-primary tabular-nums">
                            {formatMoney(bundle.bundlePrice, lang)}
                          </span>
                          {bundle.originalTotal > bundle.bundlePrice && (
                            <span className="text-muted text-decoration-line-through small tabular-nums">
                              {formatMoney(bundle.originalTotal, lang)}
                            </span>
                          )}
                        </div>
                        {bundle.discountAmount > 0 && (
                          <div className="small text-success fw-semibold tabular-nums">
                            {t("bundles.youSave", { amount: formatMoney(bundle.discountAmount, lang) })}
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        className={`${isAdded ? "btn-success" : "btn-brand"} px-4 d-inline-flex align-items-center gap-2`}
                        onClick={() => handleAddKit(bundle)}
                      >
                        {isAdded ? (
                          <>
                            <BsCheck2 size={18} /> {t("bundles.addedKit")}
                          </>
                        ) : (
                          <>
                            <BsCartPlus size={16} /> {t("bundles.addKit")}
                          </>
                        )}
                      </Button>
                    </div>
                  </article>
                </Col>
              );
            })}
          </Row>
        )}
      </Container>
    </div>
  );
}
