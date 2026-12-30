import api from "./http";

const PRODUCTS_PATH = "/api/parts";
const PAGE_PARAM = "page";
const SIZE_PARAM = "pageSize";
const SEARCH_PARAM = "q";

/**
 * List parts (products)
 * Supports:
 * - page, size
 * - search (q)
 * - categoryId
 * - minPrice, maxPrice
 * - make, model, year
 * - sort: "newest" | "name" | "price" | "price_desc"
 */
export async function getProducts({
  page = 1,
  size = 12,
  search = "",
  categoryId = null,
  minPrice = null,
  maxPrice = null,
  make = "",
  model = "",
  year = null,
  sort = "newest",
} = {}) {
  const params = {
    [PAGE_PARAM]: page,
    [SIZE_PARAM]: size,
  };

  if (search && search.trim()) params[SEARCH_PARAM] = search.trim();
  if (categoryId != null) params.categoryId = categoryId;
  if (minPrice != null && minPrice !== "") params.minPrice = minPrice;
  if (maxPrice != null && maxPrice !== "") params.maxPrice = maxPrice;
  if (make && make.trim()) params.make = make.trim();
  if (model && model.trim()) params.model = model.trim();
  if (year != null && year !== "") params.year = Number(year);
  if (sort) params.sort = sort;

  const res = await api.get(PRODUCTS_PATH, { params });

  const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
  const hdr = res.headers["x-total-count"] ?? res.headers["X-Total-Count"];
  const total = Number(hdr ?? res.data?.total ?? items.length);

  return { items, total, page, size };
}

export const getParts = getProducts;

/** Single part by id */
export async function getProductById(id) {
  const { data } = await api.get(`${PRODUCTS_PATH}/${id}`);
  return data;
}

/**
 * Vehicle fitment options
 * GET /api/parts/vehicles -> { makes, modelsByMake, minYear, maxYear }
 */
export async function getVehicles() {
  const { data } = await api.get(`${PRODUCTS_PATH}/vehicles`);
  return {
    makes: Array.isArray(data?.makes) ? data.makes : [],
    modelsByMake: data?.modelsByMake && typeof data.modelsByMake === "object" ? data.modelsByMake : {},
    minYear: Number(data?.minYear) || 1995,
    maxYear: Number(data?.maxYear) || new Date().getFullYear(),
  };
}
