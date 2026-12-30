import { useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Container, Row, Col, Button, Form, InputGroup } from "react-bootstrap";
import {
  BsSearch,
  BsTruck,
  BsShieldCheck,
  BsHeadset,
  BsPatchCheck,
  BsArrowRight,
  BsDisc,
  BsFunnel,
  BsWrenchAdjustable,
  BsLightbulb,
  BsGearWideConnected,
  BsLightningCharge,
  BsSnow,
  BsWind,
  BsShield,
  BsDroplet,
  BsArrowRepeat,
} from "react-icons/bs";
import { getProducts, getCatalogStats } from "../../services/productService";
import { getBundles } from "../../services/bundleService";
import { useCart } from "../../context/CartContext";
import { useI18n } from "../../context/I18nContext";
import { formatMoney, formatVehicleFitment } from "../../utilities/format";
import { getCategoryImageUrl } from "../../utilities/image";
import ProductCard from "../../components/ProductCard";
import VehicleSelectorBar from "../../components/VehicleSelector";
import RecentlyViewedStrip from "../../components/RecentlyViewedStrip";
import RecentActivityStrip from "../../components/RecentActivityStrip";
import DealsOfTheDay from "../../components/DealsOfTheDay";
import BrandsGrid from "../../components/BrandsGrid";

export default function Home() {
  const navigate = useNavigate();
  const { add } = useCart();
  const { t, lang } = useI18n();

  const [heroSearch, setHeroSearch] = useState("");
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");

  const {
    data: featuredData,
    isLoading: loading,
    isError,
  } = useQuery({
    queryKey: ["featured-parts"],
    queryFn: () => getProducts({ page: 1, size: 8, sort: "newest" }),
    staleTime: 2 * 60_000,
  });

  const featured = featuredData?.items ?? [];

  const { data: bundlesData = [] } = useQuery({
    queryKey: ["bundles"],
    queryFn: getBundles,
    staleTime: 5 * 60_000,
  });

  const { data: stats } = useQuery({
    queryKey: ["catalog-stats"],
    queryFn: getCatalogStats,
    staleTime: 5 * 60_000,
  });

  const categories = useMemo(
    () => [
      { key: "Brakes", label: t("home.catBrakes"), Icon: BsDisc, color: "#dc2626", bg: "rgba(220,38,38,0.1)", img: getCategoryImageUrl("Brakes") },
      { key: "Engine", label: t("home.catEngine"), Icon: BsGearWideConnected, color: "#1d4ed8", bg: "rgba(29,78,216,0.1)", img: getCategoryImageUrl("Engine") },
      { key: "Lighting", label: t("home.catLighting"), Icon: BsLightbulb, color: "#0284c7", bg: "rgba(2,132,199,0.1)", img: getCategoryImageUrl("Lighting") },
      { key: "Suspension", label: t("home.catSuspension"), Icon: BsWrenchAdjustable, color: "#059669", bg: "rgba(5,150,105,0.1)", img: getCategoryImageUrl("Suspension") },
      { key: "Electrical", label: t("home.catElectrical"), Icon: BsLightningCharge, color: "#475569", bg: "rgba(71,85,105,0.12)", img: getCategoryImageUrl("Electrical") },
      { key: "Filters", label: t("home.catFilters"), Icon: BsFunnel, color: "#d97706", bg: "rgba(217,119,6,0.1)", img: getCategoryImageUrl("Filters") },
      { key: "Cooling & AC", label: t("home.catCooling"), Icon: BsSnow, color: "#0891b2", bg: "rgba(8,145,178,0.1)", img: getCategoryImageUrl("Cooling & AC") },
      { key: "Exhaust", label: t("home.catExhaust"), Icon: BsWind, color: "#64748b", bg: "rgba(100,116,139,0.12)", img: getCategoryImageUrl("Exhaust") },
      { key: "Body & Mirrors", label: t("home.catBody"), Icon: BsShield, color: "#7c3aed", bg: "rgba(124,58,237,0.1)", img: getCategoryImageUrl("Body & Mirrors") },
      { key: "Wipers & Consumables", label: t("home.catWipers"), Icon: BsDroplet, color: "#0f766e", bg: "rgba(15,118,110,0.1)", img: getCategoryImageUrl("Wipers & Consumables") },
    ],
    [t]
  );

  const features = useMemo(
    () => [
      { Icon: BsPatchCheck, title: t("home.trust1Title"), text: t("home.trust1Text") },
      { Icon: BsTruck, title: t("home.trust2Title"), text: t("home.trust2Text") },
      { Icon: BsShieldCheck, title: t("home.trust3Title"), text: t("home.trust3Text") },
      { Icon: BsHeadset, title: t("home.trust4Title"), text: t("home.trust4Text") },
    ],
    [t]
  );

  function handleHeroSearch(e) {
    e.preventDefault();
    const q = heroSearch.trim();
    navigate(q ? `/products?q=${encodeURIComponent(q)}` : "/products");
  }

  function handleVehicleApply({ make: mk, model: md, year: yr }) {
    const params = new URLSearchParams();
    if (mk) params.set("make", mk);
    if (md) params.set("model", md);
    if (yr) params.set("year", String(yr));
    const qs = params.toString();
    navigate(qs ? `/products?${qs}` : "/products");
  }

  return (
    <div className="home-page">
      {/* Hero Section */}
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4 py-lg-4">
          <Row className="align-items-center g-4 g-lg-5">
            <Col lg={7} className="animate-fade-up">
              <div className="hero-eyebrow mb-3">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                {t("home.eyebrow")}
              </div>

              <h1 className="hero-title mb-3">
                {t("home.heroTitle1")}{" "}
                <span className="hero-title-accent">{t("home.heroTitle2")}</span>
              </h1>

              <p className="hero-subtitle mb-4">{t("home.heroSubtitle")}</p>

              {/* Inline quick search */}
              <Form onSubmit={handleHeroSearch} className="hero-search-form mb-4" role="search">
                <InputGroup>
                  <Form.Control
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder={t("home.heroSearchPlaceholder")}
                    aria-label={t("nav.searchLabel")}
                  />
                  <Button type="submit" className="btn-accent d-inline-flex align-items-center gap-2 px-3 px-sm-4">
                    <BsSearch size={15} />
                    <span>{t("common.search")}</span>
                  </Button>
                </InputGroup>
              </Form>

              <div className="d-flex flex-wrap gap-2 mb-4">
                <Button as={Link} to="/products" size="lg" className="btn-brand px-4">
                  {t("home.browseCatalog")} <BsArrowRight className="ms-2" />
                </Button>
                <Button as={Link} to="/contact" size="lg" variant="outline-light" className="btn-press px-4">
                  {t("home.askFitment")}
                </Button>
              </div>

              <div className="hero-stat-bar">
                <div>
                  <div className="hero-stat-value tabular-nums">
                    {stats?.totalParts > 0 ? stats.totalParts : "—"}
                  </div>
                  <div className="hero-stat-label">{t("home.statParts")}</div>
                </div>
                <div>
                  <div className="hero-stat-value tabular-nums">
                    {stats?.totalBrands > 0 ? stats.totalBrands : "—"}
                  </div>
                  <div className="hero-stat-label">{t("home.statBrands")}</div>
                </div>
                <div>
                  <div className="hero-stat-value tabular-nums">
                    {stats?.totalBundles ?? bundlesData.length}
                  </div>
                  <div className="hero-stat-label">{t("home.statBundles")}</div>
                </div>
                <div>
                  <div className="hero-stat-value tabular-nums">
                    {stats?.totalCategories > 0 ? stats.totalCategories : "—"}
                  </div>
                  <div className="hero-stat-label">{t("home.statCategories")}</div>
                </div>
              </div>
            </Col>

            <Col lg={5} className="animate-fade-up animate-delay-2 d-none d-md-block">
              <div className="hero-glass-panel vstack gap-3">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <span className="small fw-bold text-uppercase" style={{ letterSpacing: "0.08em", color: "#93c5fd" }}>
                    {t("home.panelHeading")}
                  </span>
                  <span className="badge rounded-pill" style={{ background: "rgba(16,185,129,0.2)", color: "#6ee7b7" }}>
                    {t("home.panelOnline")}
                  </span>
                </div>

                <div className="hero-feature-row">
                  <span className="hero-feature-icon">
                    <BsSearch size={19} />
                  </span>
                  <div>
                    <div className="fw-semibold text-white">{t("home.panelF1Title")}</div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>
                      {t("home.panelF1Sub")}
                    </div>
                  </div>
                </div>

                <div className="hero-feature-row">
                  <span className="hero-feature-icon amber">
                    <BsTruck size={19} />
                  </span>
                  <div>
                    <div className="fw-semibold text-white">{t("home.panelF2Title")}</div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>
                      {t("home.panelF2Sub")}
                    </div>
                  </div>
                </div>

                <div className="hero-feature-row">
                  <span className="hero-feature-icon emerald">
                    <BsArrowRepeat size={19} />
                  </span>
                  <div>
                    <div className="fw-semibold text-white">{t("home.panelF3Title")}</div>
                    <div className="small" style={{ color: "rgba(203,213,225,0.72)" }}>
                      {t("home.panelF3Sub")}
                    </div>
                  </div>
                </div>
              </div>
            </Col>
          </Row>
        </Container>
      </section>

      {/* Vehicle Fitment Selector Bar */}
      <section className="vehicle-bar-section">
        <Container fluid="xl" className="px-3 px-md-4">
          <VehicleSelectorBar
            make={make}
            model={model}
            year={year}
            onChangeMake={setMake}
            onChangeModel={setModel}
            onChangeYear={setYear}
            onApply={handleVehicleApply}
            onReset={() => {
              setMake("");
              setModel("");
              setYear("");
            }}
          />
        </Container>
      </section>

      {/* Trust Highlights */}
      <section className="py-4 py-md-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <Row className="g-3 g-md-4">
            {features.map(({ Icon, title, text }, i) => (
              <Col key={title} xs={12} sm={6} lg={3} className="stagger-card" style={{ "--stagger-idx": i }}>
                <div className="surface-card tile-hover p-3 p-md-4 h-100">
                  <div className="d-flex align-items-start gap-3">
                    <span className="trust-icon-box">
                      <Icon size={20} />
                    </span>
                    <div>
                      <h3 className="h6 fw-bold mb-1">{title}</h3>
                      <p className="text-muted small mb-0">{text}</p>
                    </div>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        </Container>
      </section>

      {/* Popular Categories */}
      <section className="py-4 py-md-5 bg-white border-top border-bottom">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
            <div>
              <div className="section-eyebrow">{t("home.catsEyebrow")}</div>
              <h2 className="h3 fw-bold mb-0">{t("home.catsTitle")}</h2>
            </div>
            <Link to="/products" className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold">
              {t("home.exploreAll")} <BsArrowRight className="ms-1" />
            </Link>
          </div>

          <div className="popular-cats-grid">
            {categories.map(({ key, label, Icon, color, bg, img }) => (
              <Link
                key={key}
                to={`/products?category=${encodeURIComponent(key)}`}
                className="text-decoration-none d-block h-100"
              >
                <div className="cat-tile">
                  {img ? (
                    <div className="cat-tile-thumb mb-2">
                      <img
                        src={img}
                        alt={label}
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          const fallback = e.currentTarget.nextSibling;
                          if (fallback) fallback.style.display = "inline-flex";
                        }}
                      />
                      <span
                        className="cat-tile-icon"
                        style={{ background: bg, color, display: "none" }}
                      >
                        <Icon size={23} />
                      </span>
                    </div>
                  ) : (
                    <div className="cat-tile-icon" style={{ background: bg, color }}>
                      <Icon size={23} />
                    </div>
                  )}
                  <div className="fw-bold small mb-1 text-truncate-2">{label}</div>
                  <div className="small text-muted mt-auto cat-tile-arrow">
                    {t("home.shopNow")} <BsArrowRight size={13} />
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* Deals of the Day with Live Countdown */}
      <DealsOfTheDay />

      {/* Featured Products */}
      <section className="py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
            <div>
              <div className="section-eyebrow">{t("home.featuredEyebrow")}</div>
              <h2 className="h3 fw-bold mb-0">{t("home.featuredTitle")}</h2>
            </div>
            <Link to="/products" className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold">
              {t("home.viewFullCatalog")} <BsArrowRight className="ms-1" />
            </Link>
          </div>

          {isError && (
            <div className="alert alert-warning d-flex align-items-center justify-content-between">
              <span>{t("home.featuredError")}</span>
              <Link to="/products" className="btn btn-sm btn-outline-dark">
                {t("home.openCatalog")}
              </Link>
            </div>
          )}

          <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
            {loading
              ? Array.from({ length: 8 }).map((_, i) => (
                  <Col key={i}>
                    <div className="product-card p-0">
                      <div className="skeleton" style={{ aspectRatio: "4 / 3", borderRadius: 0 }} />
                      <div className="p-3 vstack gap-2">
                        <div className="skeleton skeleton-text" style={{ width: "45%" }} />
                        <div className="skeleton skeleton-text lg" style={{ width: "88%" }} />
                        <div className="d-flex justify-content-between align-items-center pt-2">
                          <div className="skeleton skeleton-text lg" style={{ width: "36%" }} />
                          <div className="skeleton" style={{ width: 72, height: 32, borderRadius: 999 }} />
                        </div>
                      </div>
                    </div>
                  </Col>
                ))
              : featured.slice(0, 8).map((p, idx) => (
                  <Col key={p.id ?? p.Id ?? idx}>
                    <ProductCard product={p} onAdd={add} staggerIndex={idx} />
                  </Col>
                ))}
          </Row>
        </Container>
      </section>

      {/* Trusted Brands Showcase Grid */}
      <BrandsGrid />

      {/* Featured Service Kits / Maintenance Bundles Strip */}
      {bundlesData.length > 0 && (
        <section className="py-4 py-md-5 bg-white border-top border-bottom">
          <Container fluid="xl" className="px-3 px-md-4">
            <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
              <div>
                <div className="section-eyebrow">{t("bundles.homeEyebrow")}</div>
                <h2 className="h3 fw-bold mb-0">{t("bundles.homeTitle")}</h2>
              </div>
              <Link to="/bundles" className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold">
                {t("bundles.viewAll")} <BsArrowRight className="ms-1" />
              </Link>
            </div>

            <Row className="g-3 g-md-4">
              {bundlesData.slice(0, 3).map((b) => {
                const bf = formatVehicleFitment(b);
                return (
                  <Col key={b.id} md={6} lg={4}>
                    <Link to="/bundles" className="text-decoration-none d-block h-100">
                      <div className="surface-card tile-hover p-4 h-100 d-flex flex-column">
                        <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                          <span className="badge bg-danger rounded-pill fw-bold">
                            {t("bundles.savePercent", { percent: b.discountPercent })}
                          </span>
                          <span className="small text-muted">
                            {b.totalItems} {b.totalItems === 1 ? t("common.item") : t("common.items")}
                          </span>
                        </div>
                        <h3 className="h6 fw-bold mb-1">{b.name}</h3>
                        <div className="small text-muted mb-3">
                          {bf || t("vehicle.universalFit")}
                        </div>
                        <div className="mt-auto d-flex align-items-baseline justify-content-between gap-2 pt-2 border-top">
                          <div className="d-flex align-items-baseline gap-2">
                            <span className="fw-bold fs-5 text-primary tabular-nums">
                              {formatMoney(b.bundlePrice, lang)}
                            </span>
                            {b.originalTotal > b.bundlePrice && (
                              <span className="text-muted text-decoration-line-through small tabular-nums">
                                {formatMoney(b.originalTotal, lang)}
                              </span>
                            )}
                          </div>
                          <span className="small fw-semibold text-primary">
                            <BsArrowRight />
                          </span>
                        </div>
                      </div>
                    </Link>
                  </Col>
                );
              })}
            </Row>
          </Container>
        </section>
      )}

      {/* Recent Orders Across Bulgaria Activity Strip */}
      <Container fluid="xl" className="px-3 px-md-4">
        <RecentActivityStrip />
      </Container>

      {/* Recently Viewed */}
      <section className="pb-4">
        <Container fluid="xl" className="px-3 px-md-4">
          <RecentlyViewedStrip />
        </Container>
      </section>

      {/* Bottom CTA Banner */}
      <section className="pb-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="cta-banner">
            <Row className="align-items-center g-4">
              <Col lg={8}>
                <div className="hero-eyebrow mb-3">
                  <span className="hero-eyebrow-dot" aria-hidden="true" />
                  {t("home.ctaEyebrow")}
                </div>
                <h3 className="h2 fw-bold text-white mb-2">{t("home.ctaTitle")}</h3>
                <p className="mb-0" style={{ color: "rgba(226, 232, 240, 0.82)", maxWidth: 560 }}>
                  {t("home.ctaText")}
                </p>
              </Col>
              <Col lg={4} className="d-flex flex-wrap gap-2 justify-content-lg-end">
                <Button as={Link} to="/products" size="lg" className="btn-accent px-4">
                  {t("home.startShopping")}
                </Button>
                <Button as={Link} to="/contact" size="lg" variant="outline-light" className="px-4">
                  {t("home.contactUs")}
                </Button>
              </Col>
            </Row>
          </div>
        </Container>
      </section>
    </div>
  );
}
