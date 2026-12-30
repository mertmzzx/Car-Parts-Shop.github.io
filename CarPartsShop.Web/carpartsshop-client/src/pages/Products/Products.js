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
} from "react-bootstrap";
import { BsSearch, BsXCircle, BsBoxSeam, BsCarFront } from "react-icons/bs";
import ProductCard from "../../components/ProductCard";
import CategoriesSidebar from "../../components/CategoriesSidebar";
import PriceRangeSlider from "../../components/PriceRangeSlider";
import { useVehiclesData } from "../../components/VehicleSelector";
import { getProducts } from "../../services/productService";
import { useCart } from "../../context/CartContext";
import { useI18n } from "../../context/I18nContext";
import { translateCategoryName } from "../../i18n/translations";
import { formatMoney } from "../../utilities/format";

export default function Products() {
  const { add } = useCart();
  const { t, lang } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: vehicles } = useVehiclesData();

  const initialQ = searchParams.get("q") || "";
  const rawCat = searchParams.get("category");
  const parsedNumericCat = rawCat && /^\d+$/.test(rawCat) ? Number(rawCat) : null;
  const initialSearch = initialQ || (rawCat && parsedNumericCat === null ? rawCat : "");
  const initialMake = searchParams.get("make") || "";
  const initialModel = searchParams.get("model") || "";
  const initialYear = searchParams.get("year") || "";
  const initialBrand = searchParams.get("brand") || "";

  const allCatsRef = useRef(new Map());
  const [allCategories, setAllCategories] = useState([]);

  const [page, setPage] = useState(1);
  const [size] = useState(12);

  // Filters
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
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

  // Sync URL params -> state when navigating from Header / Home
  useEffect(() => {
    const qParam = searchParams.get("q") || "";
    const catParam = searchParams.get("category");
    const numCat = catParam && /^\d+$/.test(catParam) ? Number(catParam) : null;
    const textTerm = qParam || (catParam && numCat === null ? catParam : "");
    const makeParam = searchParams.get("make") || "";
    const modelParam = searchParams.get("model") || "";
    const yearParam = searchParams.get("year") || "";
    const brandParam = searchParams.get("brand") || "";

    setCategoryId(numCat);
    setSearch(textTerm);
    setAppliedSearch(textTerm);
    setMake(makeParam);
    setModel(modelParam);
    setYear(yearParam);
    setBrand(brandParam);
    setPage(1);
  }, [searchParams]);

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

  // Accumulate discovered categories
  useEffect(() => {
    let changed = false;
    for (const it of items) {
      if (!it || it.categoryId == null) continue;
      const id = it.categoryId;
      const name = it.categoryName || "Other";
      if (!allCatsRef.current.has(id)) {
        allCatsRef.current.set(id, { id, name });
        changed = true;
      }
    }
    if (changed) {
      const next = Array.from(allCatsRef.current.values()).sort((a, b) =>
        (a.name || "").localeCompare(b.name || "")
      );
      setAllCategories(next);
    }
  }, [items]);

  const categories = useMemo(() => {
    const counts = new Map();
    for (const it of items) {
      if (!it || it.categoryId == null) continue;
      counts.set(it.categoryId, (counts.get(it.categoryId) || 0) + 1);
    }
    return allCategories.map((c) => ({ ...c, count: counts.get(c.id) || 0 }));
  }, [allCategories, items]);

  const selectedCategoryName = useMemo(() => {
    const raw = categories.find((c) => c.id === categoryId)?.name;
    return raw ? translateCategoryName(raw, lang) : null;
  }, [categories, categoryId, lang]);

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
    const min = vehicles?.minYear ?? 1995;
    const max = vehicles?.maxYear ?? new Date().getFullYear();
    const list = [];
    for (let y = max; y >= min; y -= 1) list.push(y);
    return list;
  }, [vehicles?.minYear, vehicles?.maxYear]);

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

  function handleSelectCategory(id) {
    setCategoryId(id);
    setPage(1);
    updateParams({ category: id != null ? String(id) : null });
  }

  function handleMakeChange(nextMake) {
    setMake(nextMake);
    setModel("");
    setPage(1);
    updateParams({ make: nextMake || null, model: null });
  }

  function handleModelChange(nextModel) {
    setModel(nextModel);
    setPage(1);
    updateParams({ model: nextModel || null });
  }

  function handleYearChange(nextYear) {
    setYear(nextYear);
    setPage(1);
    updateParams({ year: nextYear || null });
  }

  function clearVehicle() {
    setMake("");
    setModel("");
    setYear("");
    setPage(1);
    updateParams({ make: null, model: null, year: null });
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

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Page header */}
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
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
      </div>

      <Row className="g-4">
        {/* Sidebar */}
        <Col xs={12} md={4} lg={3}>
          <CategoriesSidebar
            categories={categories}
            selectedCategoryId={categoryId}
            onSelect={handleSelectCategory}
          />
        </Col>

        {/* Main catalog column */}
        <Col xs={12} md={8} lg={9}>
          {/* Filter panel */}
          <div className="filter-panel mb-3">
            {/* Vehicle Fitment Row */}
            <div className="pb-3 mb-3 border-bottom">
              <div className="d-flex align-items-center justify-content-between gap-2 mb-2">
                <div className="d-inline-flex align-items-center gap-2 small fw-bold text-uppercase text-primary" style={{ letterSpacing: "0.05em" }}>
                  <BsCarFront size={14} />
                  <span>{t("vehicle.fitmentLabel")}</span>
                </div>
                {(make || model || year) && (
                  <Button
                    type="button"
                    variant="link"
                    size="sm"
                    className="text-danger text-decoration-none p-0 d-inline-flex align-items-center gap-1 fw-semibold"
                    onClick={clearVehicle}
                  >
                    <BsXCircle size={12} /> {t("vehicle.resetVehicle")}
                  </Button>
                )}
              </div>
              <Row className="g-2">
                <Col xs={12} sm={4}>
                  <Form.Select
                    size="sm"
                    value={make}
                    onChange={(e) => handleMakeChange(e.target.value)}
                    aria-label={t("vehicle.make")}
                  >
                    <option value="">{t("vehicle.anyMake")}</option>
                    {makes.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Select
                    size="sm"
                    value={model}
                    onChange={(e) => handleModelChange(e.target.value)}
                    disabled={!make || models.length === 0}
                    aria-label={t("vehicle.model")}
                  >
                    <option value="">{t("vehicle.anyModel")}</option>
                    {models.map((md) => (
                      <option key={md} value={md}>{md}</option>
                    ))}
                  </Form.Select>
                </Col>
                <Col xs={12} sm={4}>
                  <Form.Select
                    size="sm"
                    value={year}
                    onChange={(e) => handleYearChange(e.target.value)}
                    aria-label={t("vehicle.year")}
                  >
                    <option value="">{t("vehicle.anyYear")}</option>
                    {years.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </Form.Select>
                </Col>
              </Row>
            </div>

            <Form onSubmit={handleSubmit}>
              <Row className="g-3 align-items-end">
                <Col xs={12} lg={4}>
                  <Form.Label className="small">{t("common.search")}</Form.Label>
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

                <Col xs={12} sm={7} lg={5}>
                  <Form.Label className="small d-flex justify-content-between">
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

                <Col xs={12} sm={5} lg={3}>
                  <Form.Label className="small">{t("catalog.sortBy")}</Form.Label>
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
                  {selectedCategoryName && (
                    <span className="filter-pill">
                      {selectedCategoryName}
                      <button type="button" onClick={() => handleSelectCategory(null)} aria-label="Clear category">
                        ×
                      </button>
                    </span>
                  )}
                  {brand && (
                    <span className="filter-pill">
                      {t("specs.brand")}: {brand}
                      <button
                        type="button"
                        onClick={() => {
                          setBrand("");
                          setPage(1);
                          updateParams({ brand: null });
                        }}
                        aria-label="Clear brand"
                      >
                        ×
                      </button>
                    </span>
                  )}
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
                  {appliedSearch.trim() && (
                    <span className="filter-pill">
                      “{appliedSearch.trim()}”
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setAppliedSearch("");
                          setPage(1);
                          const next = new URLSearchParams(searchParams);
                          next.delete("q");
                          if (next.get("category") && !/^\d+$/.test(next.get("category"))) {
                            next.delete("category");
                          }
                          setSearchParams(next, { replace: true });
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
            <Row xs={1} sm={2} lg={3} className="g-3 g-md-4">
              {Array.from({ length: 6 }).map((_, i) => (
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
              <h2 className="h5 fw-bold mb-1">{t("catalog.emptyTitle")}</h2>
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
              <Row xs={1} sm={2} lg={3} className="g-3 g-md-4">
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
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  disabled={page === 1}
                />
                {pageNumbers[0] > 1 && (
                  <>
                    <Pagination.Item onClick={() => setPage(1)}>1</Pagination.Item>
                    {pageNumbers[0] > 2 && <Pagination.Ellipsis disabled />}
                  </>
                )}
                {pageNumbers.map((n) => (
                  <Pagination.Item
                    key={n}
                    active={n === page}
                    onClick={() => {
                      setPage(n);
                      window.scrollTo({ top: 0, behavior: "smooth" });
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
                    <Pagination.Item onClick={() => setPage(totalPages)}>
                      {totalPages}
                    </Pagination.Item>
                  </>
                )}
                <Pagination.Next
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  disabled={page === totalPages}
                />
              </Pagination>
            </div>
          )}
        </Col>
      </Row>
    </Container>
  );
}
