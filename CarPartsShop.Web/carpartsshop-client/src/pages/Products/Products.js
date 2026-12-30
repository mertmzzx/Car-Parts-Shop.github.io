import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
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
import { BsSearch, BsXCircle, BsBoxSeam } from "react-icons/bs";
import ProductCard from "../../components/ProductCard";
import CategoriesSidebar from "../../components/CategoriesSidebar";
import PriceRangeSlider from "../../components/PriceRangeSlider";
import { getProducts } from "../../services/productService";
import { useCart } from "../../context/CartContext";
import { formatMoney } from "../../utilities/format";

function sortLabel(value) {
  switch (value) {
    case "name":
      return "Name A–Z";
    case "price":
      return "Price Low→High";
    case "price_desc":
      return "Price High→Low";
    case "newest":
    default:
      return "Newest";
  }
}

export default function Products() {
  const { add } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();

  // Read initial URL params
  const initialQ = searchParams.get("q") || "";
  const rawCat = searchParams.get("category");
  const parsedNumericCat = rawCat && /^\d+$/.test(rawCat) ? Number(rawCat) : null;
  const initialSearch = initialQ || (rawCat && parsedNumericCat === null ? rawCat : "");

  const allCatsRef = useRef(new Map());
  const [allCategories, setAllCategories] = useState([]);

  // Data & UI
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [size] = useState(12);

  // Filters
  const [search, setSearch] = useState(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState(initialSearch);
  const [categoryId, setCategoryId] = useState(parsedNumericCat);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [committedMin, setCommittedMin] = useState(null);
  const [committedMax, setCommittedMax] = useState(null);
  const [sort, setSort] = useState("newest");

  // Loading / error
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Track max price seen so the slider doesn't collapse on filtered results
  const [sliderCeiling, setSliderCeiling] = useState(500);

  // Respond when navigating from Header search or Home category links while mounted
  useEffect(() => {
    const qParam = searchParams.get("q") || "";
    const catParam = searchParams.get("category");
    const numCat = catParam && /^\d+$/.test(catParam) ? Number(catParam) : null;
    const textTerm = qParam || (catParam && numCat === null ? catParam : "");

    setCategoryId(numCat);
    setSearch(textTerm);
    setAppliedSearch(textTerm);
    setPage(1);
  }, [searchParams]);

  const load = useCallback(
    async (overrides = {}) => {
      setLoading(true);
      setError("");
      try {
        const nextPage = overrides.page ?? page;
        const nextSearch = overrides.search !== undefined ? overrides.search : appliedSearch;
        const nextCat = overrides.categoryId !== undefined ? overrides.categoryId : categoryId;
        const nextMin = overrides.minPrice !== undefined ? overrides.minPrice : committedMin;
        const nextMax = overrides.maxPrice !== undefined ? overrides.maxPrice : committedMax;
        const nextSort = overrides.sort !== undefined ? overrides.sort : sort;

        const data = await getProducts({
          page: nextPage,
          size,
          search: nextSearch,
          categoryId: nextCat,
          minPrice: nextMin,
          maxPrice: nextMax,
          sort: nextSort,
        });

        const list = data.items || [];
        setItems(list);
        setTotal(data.total || 0);

        const maxSeen = list.reduce((m, it) => Math.max(m, Number(it.price) || 0), 0);
        if (maxSeen > 0) {
          setSliderCeiling((prev) => Math.max(prev, Math.ceil(maxSeen / 50) * 50));
        }
      } catch (e) {
        console.error("Products load error:", e?.response?.status, e?.response?.data || e?.message);
        setError(`Failed to load products${e?.response?.status ? ` (HTTP ${e.response.status})` : ""}.`);
      } finally {
        setLoading(false);
      }
    },
    [page, size, appliedSearch, categoryId, committedMin, committedMax, sort]
  );

  // Fetch when committed query state changes
  useEffect(() => {
    load();
  }, [load]);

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

  const selectedCategoryName = useMemo(
    () => categories.find((c) => c.id === categoryId)?.name || null,
    [categories, categoryId]
  );

  const SLIDER_MIN = 0;
  const SLIDER_MAX = Math.max(100, sliderCeiling);
  const SLIDER_STEP = 1;

  const totalPages = Math.max(1, Math.ceil(total / size));

  const hasAnyFilter =
    categoryId !== null ||
    !!appliedSearch.trim() ||
    committedMin !== null ||
    committedMax !== null ||
    sort !== "newest";

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = search.trim();
    setAppliedSearch(trimmed);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (trimmed) next.set("q", trimmed);
    else next.delete("q");
    setSearchParams(next, { replace: true });
  }

  function handleSelectCategory(id) {
    setCategoryId(id);
    setPage(1);
    const next = new URLSearchParams(searchParams);
    if (id != null) next.set("category", String(id));
    else next.delete("category");
    setSearchParams(next, { replace: true });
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
    setMinPrice("");
    setMaxPrice("");
    setCommittedMin(null);
    setCommittedMax(null);
    setSort("newest");
    setPage(1);
    setSearchParams({}, { replace: true });
  }

  // Build compact page numbers array
  const pageNumbers = useMemo(() => {
    const delta = 2;
    const start = Math.max(1, page - delta);
    const end = Math.min(totalPages, page + delta);
    const arr = [];
    for (let i = start; i <= end; i += 1) arr.push(i);
    return arr;
  }, [page, totalPages]);

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Page header */}
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-2 mb-4">
        <div>
          <div className="section-eyebrow">Silver Star Catalog</div>
          <h1 className="h2 fw-bold mb-1">
            {selectedCategoryName || "All Auto Parts"}
          </h1>
          <div className="text-muted small tabular-nums">
            {loading ? "Loading catalog…" : `${total} ${total === 1 ? "part" : "parts"} available`}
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
            <Form onSubmit={handleSubmit}>
              <Row className="g-3 align-items-end">
                <Col xs={12} lg={4}>
                  <Form.Label className="small">Search</Form.Label>
                  <InputGroup>
                    <Form.Control
                      placeholder="Name, SKU, keyword…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <Button type="submit" className="btn-brand px-3" aria-label="Search">
                      <BsSearch size={15} />
                    </Button>
                  </InputGroup>
                </Col>

                <Col xs={12} sm={7} lg={5}>
                  <Form.Label className="small d-flex justify-content-between">
                    <span>Price Range</span>
                    <span className="text-dark fw-semibold tabular-nums">
                      {formatMoney(minPrice !== "" ? minPrice : SLIDER_MIN)} –{" "}
                      {formatMoney(maxPrice !== "" ? maxPrice : SLIDER_MAX)}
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
                      <InputGroup.Text>Min €</InputGroup.Text>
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
                          setCommittedMin(minPrice === "" || Number(minPrice) <= SLIDER_MIN ? null : Number(minPrice));
                          setPage(1);
                        }}
                      />
                    </InputGroup>
                    <InputGroup size="sm">
                      <InputGroup.Text>Max €</InputGroup.Text>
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
                          setCommittedMax(maxPrice === "" || Number(maxPrice) >= SLIDER_MAX ? null : Number(maxPrice));
                          setPage(1);
                        }}
                      />
                    </InputGroup>
                  </div>
                </Col>

                <Col xs={12} sm={5} lg={3}>
                  <Form.Label className="small">Sort By</Form.Label>
                  <Form.Select
                    value={sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="newest">Newest</option>
                    <option value="name">Name A–Z</option>
                    <option value="price">Price Low→High</option>
                    <option value="price_desc">Price High→Low</option>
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
                      Min {formatMoney(committedMin)}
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
                      Max {formatMoney(committedMax)}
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
                  <BsXCircle size={13} /> Clear all
                </Button>
              </div>
            )}
          </div>

          {error && <Alert variant="danger">{error}</Alert>}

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
          {!loading && !error && items.length === 0 && (
            <div className="empty-state">
              <div className="empty-state-icon">
                <BsBoxSeam size={26} />
              </div>
              <h2 className="h5 fw-bold mb-1">No matching parts found</h2>
              <p className="text-muted small mb-3">
                Try broadening your price range, clearing search keywords, or exploring another category.
              </p>
              {hasAnyFilter && (
                <Button variant="primary" className="btn-brand" onClick={clearFilters}>
                  Reset filters
                </Button>
              )}
            </div>
          )}

          {/* Grid */}
          {!loading && !error && items.length > 0 && (
            <Row xs={1} sm={2} lg={3} className="g-3 g-md-4">
              {items.map((p, idx) => (
                <Col key={p.id}>
                  <ProductCard product={p} onAdd={add} staggerIndex={idx} />
                </Col>
              ))}
            </Row>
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
