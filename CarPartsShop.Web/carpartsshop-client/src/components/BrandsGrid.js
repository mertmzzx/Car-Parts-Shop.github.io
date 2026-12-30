import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Container } from "react-bootstrap";
import { BsStarFill, BsArrowRight } from "react-icons/bs";
import { getBrands } from "../services/productService";
import { useI18n } from "../context/I18nContext";

export default function BrandsGrid() {
  const { t } = useI18n();

  const { data: brands = [] } = useQuery({
    queryKey: ["brands"],
    queryFn: getBrands,
    staleTime: 10 * 60_000,
    retry: 1,
  });

  if (!brands.length) return null;

  return (
    <section className="py-4 py-md-5">
      <Container fluid="xl" className="px-3 px-md-4">
        <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
          <div>
            <div className="section-eyebrow">{t("brands.eyebrow")}</div>
            <h2 className="h3 fw-bold mb-0">{t("brands.title")}</h2>
          </div>
          <Link to="/products" className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold">
            {t("home.exploreAll")} <BsArrowRight className="ms-1" />
          </Link>
        </div>

        <div className="brands-grid">
          {brands.slice(0, 12).map((b) => (
            <Link
              key={b.name}
              to={`/products?brand=${encodeURIComponent(b.name)}`}
              className="brand-tile text-decoration-none"
            >
              <div className="brand-tile-wordmark text-truncate">{b.name}</div>
              <div className="d-flex align-items-center justify-content-between gap-2 small mt-auto pt-2 border-top w-100">
                <span className="text-muted tabular-nums">
                  {b.partCount} {b.partCount === 1 ? t("common.item") : t("common.items")}
                </span>
                {b.averageRating > 0 && (
                  <span className="rating-chip">
                    <BsStarFill size={10} />
                    <span className="tabular-nums">{b.averageRating.toFixed(1)}</span>
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </Container>
    </section>
  );
}
