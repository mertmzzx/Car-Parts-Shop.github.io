import { useEffect, useMemo, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  Container,
  Row,
  Col,
  Form,
  InputGroup,
  Button,
  Pagination,
  Alert,
  Spinner,
} from "react-bootstrap";
import {
  BsSearch,
  BsXCircle,
  BsBoxSeam,
  BsCarFront,
  BsGrid,
  BsCheckCircleFill,
  BsDisc,
  BsGearWideConnected,
  BsLightbulb,
  BsWrenchAdjustable,
  BsLightningCharge,
  BsFunnel,
  BsSnow,
  BsWind,
  BsShield,
  BsDroplet,
  BsChevronRight,
  BsArrowDown,
} from "react-icons/bs";
import ProductCard from "../../components/ProductCard";
import PriceRangeSlider from "../../components/PriceRangeSlider";
import { useVehiclesData } from "../../components/VehicleSelector";
import { getProducts, getCategories, getBrands } from "../../services/productService";
import { useCart } from "../../context/CartContext";
import { useI18n } from "../../context/I18nContext";
import { translateCategoryName } from "../../i18n/translations";
import { formatMoney } from "../../utilities/format";
import { getCategoryImageUrl } from "../../utilities/image";

const POPULAR_MAKES = [
  "BMW",
  "Mercedes-Benz",
  "Audi",
  "Volkswagen",
  "Skoda",
  "Toyota",
  "Opel",
  "Ford",
  "Renault",
  "Peugeot",
  "Honda",
  "Nissan",
];

function getCategoryIcon(name) {
  const key = String(name || "").toLowerCase();
  if (key.includes("brake")) return BsDisc;
  if (key.includes("engine")) return BsGearWideConnected;
  if (key.includes("light")) return BsLightbulb;
  if (key.includes("susp")) return BsWrenchAdjustable;
  if (key.includes("electr")) return BsLightningCharge;
  if (key.includes("filter")) return BsFunnel;
  if (key.includes("cool") || key.includes("ac")) return BsSnow;
  if (key.includes("exhaust")) return BsWind;
  if (key.includes("body") || key.includes("mirror")) return BsShield;
  if (key.includes("wiper") || key.includes("consum")) return BsDroplet;
  return BsGrid;
}

function resolveCategoryFromParam(rawCat, categories) {
  if (!rawCat || !Array.isArray(categories) || categories.length === 0) return null;
  if (/^\d+$/.test(rawCat)) return Number(rawCat);
  const needle = rawCat.trim().toLowerCase();
  const exact = categories.find((c) => c.name.trim().toLowerCase() === needle);
  if (exact) return exact.id;
  const startsWith = categories.find((c) => c.name.trim().toLowerCase().includes(needle));
  return startsWith ? startsWith.id : null;
}

function getModelYearRange(yearRanges, make, model, fallbackMin, fallbackMax) {
  if (!yearRanges || !make) return [fallbackMin, fallbackMax];
  const keyCandidates = [
    `${make}|${model}`,
    `${make} ${model}`,
    `${make}:${model}`,
  ];
  for (const key of keyCandidates) {
    const val = yearRanges[key];
    if (val && typeof val === "object") {
      const lo = Number(val.minYear ?? val.from ?? val.min ?? fallbackMin);
      const hi = Number(val.maxYear ?? val.to ?? val.max ?? fallbackMax);
      if (Number.isFinite(lo) && Number.isFinite(hi) && lo <= hi) return [lo, hi];
    }
  }
  const byMake = yearRanges[make];
  if (byMake && typeof byMake === "object") {
    const val = model ? byMake[model] : null;
    if (val && typeof val === "object") {
      const lo = Number(val.minYear ?? val.from ?? val.min ?? fallbackMin);
      const hi = Number(val.maxYear ?? val.to ?? val.max ?? fallbackMax);
      if (Number.isFinite(lo) && Number.isFinite(hi) && lo <= hi) return [lo, hi];
    }
    if (Array.isArray(val) && val.length > 0) {
      const nums = val.map(Number).filter(Number.isFinite);
      if (nums.length > 0) return [Math.min(...nums), Math.max(...nums)];
    }
  }
  return [fallbackMin, fallbackMax];
}

export default function Products() {
  const { add } = useCart();
  const { t, lang } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: vehicles } = useVehiclesData();

  const step1Ref = useRef(null);
  const step2Ref = useRef(null);
  const step3Ref = useRef(null);

  const initialQ = searchParams.get("q") || "";
  const rawCat = searchParams.get("category");
  const parsedNumericCat = rawCat && /^\d+$/.test(rawCat) ? Number(rawCat) : null;
  const initialMake = searchParams.get("make") || "";
  const initialModel = searchParams.get("model") || "";
  const initialYear = searchParams.get("year") || "";
  const initialBrand = searchParams.get("brand") || "";

  const [page, setPage] = useState(1);
  const [size] = useState(12);

  // Filters
  const [search, setSearch] = useState(initialQ);
  const [appliedSearch, setAppliedSearch] = useState(initialQ);
  const [categoryId, setCategoryId] = useState(parsedNumericCat);
  const [make, setMake] = useState(initialMake);
  const [model, setModel] = useState(initialModel);
  const [year, setYear] = useState(initialYear);
  const [brand, setBrand] = useState(initialBrand);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [committedMin, setCommittedMin] = useState(null);
  const [committedMax, setCommittedMax] = useState(null);
  const [sort, setSort] = useState("newest");
  const [sliderCeiling, setSliderCeiling] = useState(500);

  // Fetch categories with live counts for the selected vehicle
  const {
    data: categories = [],
    isLoading: catsLoading,
    isFetching: catsFetching,
  } = useQuery({
    queryKey: ["categories", { make, model, year }],
    queryFn: () =>
      getCategories({
        make,
        model,
        year: year ? Number(year) : null,
      }),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
  });

  // Fetch brands for Step 3 filter dropdown
  const { data: brands = [] } = useQuery({
    queryKey: ["brands"],
    queryFn: getBrands,
    staleTime: 10 * 60_000,
  });

  // Sync URL params -> state when navigating from Header / Home / Footer
  useEffect(() => {
    const qParam = searchParams.get("q") || "";
    const catParam = searchParams.get("category");
    const makeParam = searchParams.get("make") || "";
    const modelParam = searchParams.get("model") || "";
    const yearParam = searchParams.get("year") || "";
    const brandParam = searchParams.get("brand") || "";

    const resolvedCat = catParam
      ? /^\d+$/.test(catParam)
        ? Number(catParam)
        : resolveCategoryFromParam(catParam, categories)
      : null;

    setCategoryId(resolvedCat);
    setSearch(qParam);
    setAppliedSearch(qParam);
    setMake(makeParam);
    setModel(modelParam);
    setYear(yearParam);
    setBrand(brandParam);
    setPage(1);
  }, [searchParams, categories]);

  // Smooth scroll to Step 2 when arriving from Home with a selected vehicle
  const didAutoScrollRef = useRef(false);
  useEffect(() => {
    if (didAutoScrollRef.current) return;
    if (initialMake && !rawCat && !initialQ && !initialBrand) {
      didAutoScrollRef.current = true;
      const timer = setTimeout(() => {
        step2Ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 260);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [initialMake, rawCat, initialQ, initialBrand]);

  const queryKey = [
    "parts",
    {
      page,
      size,
      search: appliedSearch,
      categoryId,
      minPrice: committedMin,
      maxPrice: committedMax,
      make,
      model,
      year,
      brand,
      sort,
    },
  ];

  const {
    data,
    isLoading: loading,
    isFetching,
    error: queryError,
  } = useQuery({
    queryKey,
    queryFn: () =>
      getProducts({
        page,
        size,
        search: appliedSearch,
        categoryId,
        minPrice: committedMin,
        maxPrice: committedMax,
        make,
        model,
        year: year ? Number(year) : null,
        brand,
        sort,
      }),
    placeholderData: (prev) => prev,
  });

  const items = data?.items ?? [];
  const total = data?.total ?? 0;

  // Update slider ceiling as higher prices appear
  useEffect(() => {
    const maxSeen = items.reduce((m, it) => Math.max(m, Number(it.price) || 0), 0);
    if (maxSeen > 0) {
      setSliderCeiling((prev) => Math.max(prev, Math.ceil(maxSeen / 50) * 50));
    }
  }, [items]);

  const selectedCategoryName = useMemo(() => {
    const raw = categories.find((c) => c.id === categoryId)?.name;
    return raw ? translateCategoryName(raw, lang) : null;
  }, [categories, categoryId, lang]);

  const hasLiveCounts = useMemo(
    () => categories.some((c) => typeof c.partCount === "number"),
    [categories]
  );

  const totalCategoryMatches = useMemo(() => {
    if (!hasLiveCounts) return null;
    return categories.reduce((sum, c) => sum + (Number(c.partCount) || 0), 0);
  }, [categories, hasLiveCounts]);

  // Vehicle dropdown options
  const makes = vehicles?.makes ?? [];
  const models = useMemo(() => {
    if (!make || !vehicles?.modelsByMake) return [];
    const exact = vehicles.modelsByMake[make];
    if (Array.isArray(exact)) return exact;
    const matchKey = Object.keys(vehicles.modelsByMake).find(
      (k) => k.toLowerCase() === make.toLowerCase()
    );
    return matchKey ? vehicles.modelsByMake[matchKey] || [] : [];
  }, [vehicles?.modelsByMake, make]);

  const years = useMemo(() => {
    const fallbackMin = vehicles?.minYear ?? 1995;
    const fallbackMax = vehicles?.maxYear ?? new Date().getFullYear();
    const [min, max] = getModelYearRange(
      vehicles?.yearRanges,
      make,
      model,
      fallbackMin,
      fallbackMax
    );
    const list = [];
    for (let y = max; y >= min; y -= 1) list.push(y);
    return list;
  }, [vehicles?.minYear, vehicles?.maxYear, vehicles?.yearRanges, make, model]);

  // Popular make pills ordered consistently (showing backend makes when available)
  const makePills = useMemo(() => {
    if (makes.length === 0) return POPULAR_MAKES;
    const lowerSet = new Map(makes.map((m) => [m.toLowerCase(), m]));
    const matched = POPULAR_MAKES.map((p) => lowerSet.get(p.toLowerCase()) || p).filter(Boolean);
    return matched;
  }, [makes]);

  const hasVehicle = !!(make || model || year);
  const vehicleSummary = useMemo(() => {
    const parts = [];
    if (make) parts.push(make);
    if (model) parts.push(model);
    if (year) parts.push(year);
    return parts.join(" ");
  }, [make, model, year]);

  const sortLabel = (value) => {
    switch (value) {
      case "name":
        return t("catalog.sortName");
      case "price":
        return t("catalog.sortPriceAsc");
      case "price_desc":
        return t("catalog.sortPriceDesc");
      case "newest":
      default:
        return t("catalog.sortNewest");
    }
  };

  const SLIDER_MIN = 0;
  const SLIDER_MAX = Math.max(100, sliderCeiling);
  const SLIDER_STEP = 1;
  const totalPages = Math.max(1, Math.ceil(total / size));

  const hasAnyFilter =
    categoryId !== null ||
    !!appliedSearch.trim() ||
    !!make ||
    !!model ||
    !!year ||
    !!brand ||
    committedMin !== null ||
    committedMax !== null ||
    sort !== "newest";

  function scrollToRef(ref) {
    window.setTimeout(() => {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  function updateParams(patch) {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v !== null && v !== undefined && String(v).trim() !== "") {
        next.set(k, String(v).trim());
      } else {
        next.delete(k);
      }
    });
    setSearchParams(next, { replace: true });
  }

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = search.trim();
    setAppliedSearch(trimmed);
    setPage(1);
    updateParams({ q: trimmed || null });
  }

  function handleSelectCategory(id, shouldScroll = true) {
    setCategoryId(id);
    setPage(1);
    updateParams({ category: id != null ? String(id) : null });
    if (shouldScroll) scrollToRef(step3Ref);
  }

  function handleMakeChange(nextMake, fromPill = false) {
    const normalized = nextMake === make && fromPill ? "" : nextMake;
    setMake(normalized);
    setModel("");
    setYear("");
    setPage(1);
    updateParams({ make: normalized || null, model: null, year: null });
    if (normalized && fromPill) {
      scrollToRef(step2Ref);
    }
  }

  function handleModelChange(nextModel) {
    setModel(nextModel);
    setPage(1);
    updateParams({ model: nextModel || null });
    if (nextModel) scrollToRef(step2Ref);
  }

  function handleYearChange(nextYear) {
    setYear(nextYear);
    setPage(1);
    updateParams({ year: nextYear || null });
    if (nextYear) scrollToRef(step2Ref);
  }

  function clearVehicle() {
    setMake("");
    setModel("");
    setYear("");
    setPage(1);
    updateParams({ make: null, model: null, year: null });
  }

  function handleBrandChange(nextBrand) {
    setBrand(nextBrand);
    setPage(1);
    updateParams({ brand: nextBrand || null });
  }

  function handleCommitPrice(lo, hi) {
    const minVal = lo <= SLIDER_MIN ? null : Number(lo);
    const maxVal = hi >= SLIDER_MAX ? null : Number(hi);
    setCommittedMin(minVal);
    setCommittedMax(maxVal);
    setPage(1);
  }

  function clearFilters() {
    setSearch("");
    setAppliedSearch("");
    setCategoryId(null);
    setMake("");
    setModel("");
    setYear("");
    setBrand("");
    setMinPrice("");
    setMaxPrice("");
    setCommittedMin(null);
    setCommittedMax(null);
    setSort("newest");
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  const pageNumbers = useMemo(() => {
    const delta = 2;
    const start = Math.max(1, page - delta);
    const end = Math.min(totalPages, page + delta);
    const arr = [];
    for (let i = start; i <= end; i += 1) arr.push(i);
    return arr;
  }, [page, totalPages]);

  const errorText = queryError
    ? `${t("catalog.loadError")}${queryError?.response?.status ? ` (HTTP ${queryError.response.status})` : ""}.`
    : "";

  const activeStep = categoryId !== null ? 3 : hasVehicle ? 2 : 1;

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Page header + Numbered Stepper */}
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-3">
        <div>
          <div className="section-eyebrow">{t("catalog.eyebrow")}</div>
          <h1 className="h2 fw-bold mb-1">
            {selectedCategoryName || t("catalog.allParts")}
          </h1>
          <div className="text-muted small tabular-nums">
            {loading
              ? t("catalog.loading")
              : t(total === 1 ? "catalog.partCount" : "catalog.partsCount", { count: total })}
          </div>
        </div>

        {/* MegaParts / AutoDoc-style 3-Step Indicator */}
        <nav className="catalog-stepper" aria-label="Catalog steps">
          <button
            type="button"
            className={`catalog-step-pill${hasVehicle ? " is-done" : ""}${activeStep === 1 ? " is-active" : ""}`}
            onClick={() => scrollToRef(step1Ref)}
          >
            <span className="catalog-step-num">
              {hasVehicle ? <BsCheckCircleFill size={13} /> : "1"}
            </span>
            <span>{t("catalog.step1Short")}</span>
          </button>
          <BsChevronRight size={13} className="text-muted flex-shrink-0" aria-hidden="true" />
          <button
            type="button"
            className={`catalog-step-pill${categoryId !== null ? " is-done" : ""}${activeStep === 2 ? " is-active" : ""}`}
            onClick={() => scrollToRef(step2Ref)}
          >
            <span className="catalog-step-num">
              {categoryId !== null ? <BsCheckCircleFill size={13} /> : "2"}
            </span>
            <span>{t("catalog.step2Short")}</span>
          </button>
          <BsChevronRight size={13} className="text-muted flex-shrink-0" aria-hidden="true" />
          <button
            type="button"
            className={`catalog-step-pill${activeStep === 3 ? " is-active" : ""}`}
            onClick={() => scrollToRef(step3Ref)}
          >
            <span className="catalog-step-num">3</span>
            <span>{t("catalog.step3Short")}</span>
          </button>
        </nav>
      </div>

      {/* =================================================================
          STEP 1: Select Your Vehicle
          ================================================================= */}
      <section
        ref={step1Ref}
        className={`catalog-step-card mb-4${hasVehicle ? " has-selection" : ""}`}
        aria-labelledby="step-1-heading"
      >
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <span className={`step-circle${hasVehicle ? " is-done" : ""}`}>
              {hasVehicle ? <BsCheckCircleFill size={18} /> : "1"}
            </span>
            <div>
              <h2 id="step-1-heading" className="h5 fw-bold mb-0 d-flex align-items-center gap-2">
                <BsCarFront size={17} className="text-primary" />
                {t("catalog.step1Title")}
              </h2>
              <div className="small text-muted">{t("catalog.step1Subtitle")}</div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {hasVehicle && (
              <Button
                type="button"
                variant="outline-secondary"
                size="sm"
                className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
                onClick={clearVehicle}
              >
                <BsXCircle size={13} /> {t("catalog.allVehicles")}
              </Button>
            )}
          </div>
        </div>

        {/* Cascading Make -> Model -> Year dropdowns */}
        <Row className="g-2 g-md-3 align-items-end mb-3">
          <Col xs={12} sm={4}>
            <Form.Label className="small fw-semibold mb-1">{t("vehicle.make")}</Form.Label>
            <Form.Select
              value={make}
              onChange={(e) => handleMakeChange(e.target.value, false)}
              aria-label={t("vehicle.make")}
            >
              <option value="">{t("vehicle.anyMake")}</option>
              {makes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={12} sm={4}>
            <Form.Label className="small fw-semibold mb-1">{t("vehicle.model")}</Form.Label>
            <Form.Select
              value={model}
              onChange={(e) => handleModelChange(e.target.value)}
              disabled={!make || models.length === 0}
              aria-label={t("vehicle.model")}
            >
              <option value="">{t("vehicle.anyModel")}</option>
              {models.map((md) => (
                <option key={md} value={md}>
                  {md}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={12} sm={4}>
            <Form.Label className="small fw-semibold mb-1">{t("vehicle.year")}</Form.Label>
            <Form.Select
              value={year}
              onChange={(e) => handleYearChange(e.target.value)}
              aria-label={t("vehicle.year")}
            >
              <option value="">{t("vehicle.anyYear")}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Form.Select>
          </Col>
        </Row>

        {/* Quick 1-click Popular Make Pills */}
        <div className="pt-2 border-top">
          <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
            <span className="small fw-semibold text-muted text-uppercase" style={{ fontSize: "0.72rem", letterSpacing: "0.05em" }}>
              {t("catalog.popularMakes")}
            </span>
            {hasVehicle && (
              <button
                type="button"
                className="btn btn-link btn-sm p-0 text-decoration-none fw-semibold d-inline-flex align-items-center gap-1"
                onClick={() => scrollToRef(step2Ref)}
              >
                {t("catalog.step2Title")} <BsArrowDown size={13} />
              </button>
            )}
          </div>
          <div className="make-pill-row" role="group" aria-label={t("catalog.popularMakes")}>
            <button
              type="button"
              className={`make-pill${!make ? " is-active" : ""}`}
              onClick={clearVehicle}
            >
              {t("catalog.allVehicles")}
            </button>
            {makePills.map((mk) => {
              const isSelected = make.toLowerCase() === mk.toLowerCase();
              return (
                <button
                  key={mk}
                  type="button"
                  className={`make-pill${isSelected ? " is-active" : ""}`}
                  onClick={() => handleMakeChange(mk, true)}
                  aria-pressed={isSelected}
                >
                  {mk}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* =================================================================
          STEP 2: Select Part Category (with live counts from /api/categories)
          ================================================================= */}
      <section
        ref={step2Ref}
        className={`catalog-step-card mb-4${categoryId !== null ? " has-selection" : ""}`}
        aria-labelledby="step-2-heading"
        style={{ scrollMarginTop: 84 }}
      >
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <span className={`step-circle${categoryId !== null ? " is-done" : ""}`}>
              {categoryId !== null ? <BsCheckCircleFill size={18} /> : "2"}
            </span>
            <div>
              <h2 id="step-2-heading" className="h5 fw-bold mb-0 d-flex align-items-center gap-2">
                <BsGrid size={16} className="text-primary" />
                {t("catalog.step2Title")}
                {catsFetching && <Spinner animation="border" size="sm" className="text-primary ms-1" />}
              </h2>
              <div className="small text-muted">
                {hasVehicle
                  ? t("catalog.step2VehicleHint", { vehicle: vehicleSummary })
                  : t("catalog.step2AllHint")}
              </div>
            </div>
          </div>

          {hasVehicle && (
            <button
              type="button"
              className="selected-vehicle-chip"
              onClick={() => scrollToRef(step1Ref)}
              title={t("catalog.changeVehicle")}
            >
              <BsCarFront size={13} className="flex-shrink-0" />
              <span className="fw-semibold">{vehicleSummary}</span>
              <span className="text-primary small fw-semibold ms-1">{t("catalog.changeVehicle")}</span>
            </button>
          )}
        </div>

        {/* Category Tile Grid */}
        {catsLoading ? (
          <div className="cat-selector-grid">
            {Array.from({ length: 10 }).map((_, i) => (
              <div key={i} className="skeleton rounded-3" style={{ height: 92 }} />
            ))}
          </div>
        ) : (
          <div className="cat-selector-grid" role="group" aria-label={t("catalog.step2Title")}>
            {/* All Categories Tile */}
            <button
              type="button"
              className={`cat-selector-tile cat-selector-all${categoryId === null ? " is-active" : ""}`}
              onClick={() => handleSelectCategory(null, true)}
              aria-pressed={categoryId === null}
            >
              <span className="cat-selector-icon-wrap">
                <BsGrid size={22} />
              </span>
              <span className="cat-selector-name">{t("catalog.allCategories")}</span>
              {typeof totalCategoryMatches === "number" && (
                <span className="cat-selector-count tabular-nums">{totalCategoryMatches}</span>
              )}
            </button>

            {categories.map((cat) => {
              const Icon = getCategoryIcon(cat.name);
              const img = getCategoryImageUrl(cat.name);
              const label = translateCategoryName(cat.name, lang);
              const isSelected = categoryId === cat.id;
              const hasCount = typeof cat.partCount === "number";
              const count = hasCount ? cat.partCount : null;
              const hasMatch = hasVehicle && hasCount && count > 0;
              const isDimmed = hasVehicle && hasCount && count === 0 && !isSelected;

              return (
                <button
                  key={cat.id}
                  type="button"
                  className={`cat-selector-tile${isSelected ? " is-active" : ""}${hasMatch ? " is-has-match" : ""}${isDimmed ? " is-dimmed" : ""}`}
                  onClick={() => handleSelectCategory(cat.id, true)}
                  aria-pressed={isSelected}
                  title={label}
                >
                  {img ? (
                    <span className="cat-selector-thumb">
                      <img
                        src={img}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={(e) => {
                          e.currentTarget.style.display = "none";
                          const next = e.currentTarget.nextSibling;
                          if (next) next.style.display = "inline-flex";
                        }}
                      />
                      <span className="cat-selector-icon-fallback" style={{ display: "none" }}>
                        <Icon size={18} />
                      </span>
                    </span>
                  ) : (
                    <span className="cat-selector-icon-wrap">
                      <Icon size={20} />
                    </span>
                  )}

                  <span className="cat-selector-name">{label}</span>

                  {hasCount && (
                    <span
                      className={`cat-selector-count tabular-nums${count > 0 ? " is-positive" : " is-zero"}`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* =================================================================
          STEP 3: Matching Parts & Filters
          ================================================================= */}
      <section ref={step3Ref} aria-labelledby="step-3-heading" style={{ scrollMarginTop: 84 }}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
          <div className="d-flex align-items-center gap-3">
            <span className="step-circle is-results">3</span>
            <div>
              <h2 id="step-3-heading" className="h5 fw-bold mb-0">
                {t("catalog.step3Title")}
                {selectedCategoryName ? ` — ${selectedCategoryName}` : ""}
              </h2>
              <div className="small text-muted tabular-nums">
                {loading
                  ? t("catalog.loading")
                  : t(total === 1 ? "catalog.partCount" : "catalog.partsCount", { count: total })}
              </div>
            </div>
          </div>
        </div>

        {/* Filter panel */}
        <div className="filter-panel mb-3">
          <Form onSubmit={handleSubmit}>
            <Row className="g-3 align-items-end">
              <Col xs={12} lg={4}>
                <Form.Label className="small fw-semibold">{t("common.search")}</Form.Label>
                <InputGroup>
                  <Form.Control
                    placeholder={t("catalog.searchPlaceholder")}
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <Button type="submit" className="btn-brand px-3" aria-label={t("common.search")}>
                    <BsSearch size={15} />
                  </Button>
                </InputGroup>
              </Col>

              <Col xs={6} sm={4} lg={2}>
                <Form.Label className="small fw-semibold">{t("catalog.brandFilter")}</Form.Label>
                <Form.Select
                  value={brand}
                  onChange={(e) => handleBrandChange(e.target.value)}
                  aria-label={t("catalog.brandFilter")}
                >
                  <option value="">{t("catalog.allBrands")}</option>
                  {brands.map((b) => (
                    <option key={b.name} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </Form.Select>
              </Col>

              <Col xs={12} sm={8} lg={4}>
                <Form.Label className="small fw-semibold d-flex justify-content-between">
                  <span>{t("catalog.priceRange")}</span>
                  <span className="text-dark fw-semibold tabular-nums">
                    {formatMoney(minPrice !== "" ? minPrice : SLIDER_MIN, lang)} –{" "}
                    {formatMoney(maxPrice !== "" ? maxPrice : SLIDER_MAX, lang)}
                  </span>
                </Form.Label>

                <PriceRangeSlider
                  min={SLIDER_MIN}
                  max={SLIDER_MAX}
                  step={SLIDER_STEP}
                  valueMin={minPrice === "" ? SLIDER_MIN : Number(minPrice)}
                  valueMax={maxPrice === "" ? SLIDER_MAX : Number(maxPrice)}
                  onChange={(lo, hi) => {
                    setMinPrice(lo);
                    setMaxPrice(hi);
                  }}
                  onCommit={handleCommitPrice}
                />

                <div className="d-flex gap-2 mt-1">
                  <InputGroup size="sm">
                    <InputGroup.Text>{t("catalog.minEuro")}</InputGroup.Text>
                    <Form.Control
                      type="number"
                      min={SLIDER_MIN}
                      max={SLIDER_MAX}
                      step={SLIDER_STEP}
                      value={minPrice}
                      onChange={(e) =>
                        setMinPrice(e.target.value === "" ? "" : Number(e.target.value))
                      }
                      onBlur={() => {
                        setCommittedMin(
                          minPrice === "" || Number(minPrice) <= SLIDER_MIN ? null : Number(minPrice)
                        );
                        setPage(1);
                      }}
                    />
                  </InputGroup>
                  <InputGroup size="sm">
                    <InputGroup.Text>{t("catalog.maxEuro")}</InputGroup.Text>
                    <Form.Control
                      type="number"
                      min={SLIDER_MIN}
                      max={SLIDER_MAX}
                      step={SLIDER_STEP}
                      value={maxPrice}
                      onChange={(e) =>
                        setMaxPrice(e.target.value === "" ? "" : Number(e.target.value))
                      }
                      onBlur={() => {
                        setCommittedMax(
                          maxPrice === "" || Number(maxPrice) >= SLIDER_MAX ? null : Number(maxPrice)
                        );
                        setPage(1);
                      }}
                    />
                  </InputGroup>
                </div>
              </Col>

              <Col xs={6} sm={4} lg={2}>
                <Form.Label className="small fw-semibold">{t("catalog.sortBy")}</Form.Label>
                <Form.Select
                  value={sort}
                  onChange={(e) => {
                    setSort(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="newest">{t("catalog.sortNewest")}</option>
                  <option value="name">{t("catalog.sortName")}</option>
                  <option value="price">{t("catalog.sortPriceAsc")}</option>
                  <option value="price_desc">{t("catalog.sortPriceDesc")}</option>
                </Form.Select>
              </Col>
            </Row>
          </Form>

          {/* Active Filter Pills */}
          {hasAnyFilter && (
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mt-3 pt-3 border-top">
              <div className="d-flex flex-wrap align-items-center gap-2">
                {make && (
                  <span className="filter-pill">
                    {t("vehicle.make")}: {make}
                    <button type="button" onClick={() => handleMakeChange("")} aria-label="Clear make">
                      ×
                    </button>
                  </span>
                )}
                {model && (
                  <span className="filter-pill">
                    {t("vehicle.model")}: {model}
                    <button type="button" onClick={() => handleModelChange("")} aria-label="Clear model">
                      ×
                    </button>
                  </span>
                )}
                {year && (
                  <span className="filter-pill">
                    {t("vehicle.year")}: {year}
                    <button type="button" onClick={() => handleYearChange("")} aria-label="Clear year">
                      ×
                    </button>
                  </span>
                )}
                {selectedCategoryName && (
                  <span className="filter-pill">
                    {selectedCategoryName}
                    <button type="button" onClick={() => handleSelectCategory(null, false)} aria-label="Clear category">
                      ×
                    </button>
                  </span>
                )}
                {brand && (
                  <span className="filter-pill">
                    {t("specs.brand")}: {brand}
                    <button type="button" onClick={() => handleBrandChange("")} aria-label="Clear brand">
                      ×
                    </button>
                  </span>
                )}
                {appliedSearch.trim() && (
                  <span className="filter-pill">
                    “{appliedSearch.trim()}”
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setAppliedSearch("");
                        setPage(1);
                        updateParams({ q: null });
                      }}
                      aria-label="Clear search"
                    >
                      ×
                    </button>
                  </span>
                )}
                {committedMin !== null && (
                  <span className="filter-pill">
                    {t("catalog.minLabel")} {formatMoney(committedMin, lang)}
                    <button
                      type="button"
                      onClick={() => {
                        setMinPrice("");
                        setCommittedMin(null);
                        setPage(1);
                      }}
                      aria-label="Clear min price"
                    >
                      ×
                    </button>
                  </span>
                )}
                {committedMax !== null && (
                  <span className="filter-pill">
                    {t("catalog.maxLabel")} {formatMoney(committedMax, lang)}
                    <button
                      type="button"
                      onClick={() => {
                        setMaxPrice("");
                        setCommittedMax(null);
                        setPage(1);
                      }}
                      aria-label="Clear max price"
                    >
                      ×
                    </button>
                  </span>
                )}
                {sort !== "newest" && (
                  <span className="filter-pill">
                    {sortLabel(sort)}
                    <button
                      type="button"
                      onClick={() => {
                        setSort("newest");
                        setPage(1);
                      }}
                      aria-label="Reset sort"
                    >
                      ×
                    </button>
                  </span>
                )}
              </div>

              <Button
                variant="link"
                size="sm"
                className="text-danger text-decoration-none p-0 d-inline-flex align-items-center gap-1 fw-semibold"
                onClick={clearFilters}
              >
                <BsXCircle size={13} /> {t("catalog.clearAll")}
              </Button>
            </div>
          )}
        </div>

        {errorText && <Alert variant="danger">{errorText}</Alert>}

        {/* Skeletons */}
        {loading && (
          <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <Col key={i}>
                <div className="product-card p-0">
                  <div className="skeleton" style={{ aspectRatio: "4 / 3", borderRadius: 0 }} />
                  <div className="p-3 vstack gap-2">
                    <div className="skeleton skeleton-text" style={{ width: "42%" }} />
                    <div className="skeleton skeleton-text lg" style={{ width: "86%" }} />
                    <div className="d-flex justify-content-between align-items-center pt-2">
                      <div className="skeleton skeleton-text lg" style={{ width: "34%" }} />
                      <div className="skeleton" style={{ width: 68, height: 32, borderRadius: 999 }} />
                    </div>
                  </div>
                </div>
              </Col>
            ))}
          </Row>
        )}

        {/* Empty state */}
        {!loading && !errorText && items.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon">
              <BsBoxSeam size={26} />
            </div>
            <h3 className="h5 fw-bold mb-1">{t("catalog.emptyTitle")}</h3>
            <p className="text-muted small mb-3">{t("catalog.emptyText")}</p>
            {hasAnyFilter && (
              <Button variant="primary" className="btn-brand" onClick={clearFilters}>
                {t("catalog.resetFilters")}
              </Button>
            )}
          </div>
        )}

        {/* Grid */}
        {!loading && !errorText && items.length > 0 && (
          <div style={{ opacity: isFetching ? 0.72 : 1, transition: "opacity 160ms ease" }}>
            <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
              {items.map((p, idx) => (
                <Col key={p.id}>
                  <ProductCard product={p} onAdd={add} staggerIndex={idx} />
                </Col>
              ))}
            </Row>
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <div className="d-flex justify-content-center mt-4 pt-2">
            <Pagination className="pagination-modern mb-0">
              <Pagination.Prev
                onClick={() => {
                  setPage((p) => Math.max(1, p - 1));
                  scrollToRef(step3Ref);
                }}
                disabled={page === 1}
              />
              {pageNumbers[0] > 1 && (
                <>
                  <Pagination.Item
                    onClick={() => {
                      setPage(1);
                      scrollToRef(step3Ref);
                    }}
                  >
                    1
                  </Pagination.Item>
                  {pageNumbers[0] > 2 && <Pagination.Ellipsis disabled />}
                </>
              )}
              {pageNumbers.map((n) => (
                <Pagination.Item
                  key={n}
                  active={n === page}
                  onClick={() => {
                    setPage(n);
                    scrollToRef(step3Ref);
                  }}
                >
                  {n}
                </Pagination.Item>
              ))}
              {pageNumbers[pageNumbers.length - 1] < totalPages && (
                <>
                  {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && (
                    <Pagination.Ellipsis disabled />
                  )}
                  <Pagination.Item
                    onClick={() => {
                      setPage(totalPages);
                      scrollToRef(step3Ref);
                    }}
                  >
                    {totalPages}
                  </Pagination.Item>
                </>
              )}
              <Pagination.Next
                onClick={() => {
                  setPage((p) => Math.min(totalPages, p + 1));
                  scrollToRef(step3Ref);
                }}
                disabled={page === totalPages}
              />
            </Pagination>
          </div>
        )}
      </section>
    </Container>
  );
}
