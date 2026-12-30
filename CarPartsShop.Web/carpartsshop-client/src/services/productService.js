import api from "./http";

const PRODUCTS_PATH = "/api/parts";
const PAGE_PARAM = "page";
const SIZE_PARAM = "pageSize";
const SEARCH_PARAM = "q";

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
  brand = "",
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
  if (brand && brand.trim()) params.brand = brand.trim();
  if (sort) params.sort = sort;

  const res = await api.get(PRODUCTS_PATH, { params });

  const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
  const hdr = res.headers["x-total-count"] ?? res.headers["X-Total-Count"];
  const total = Number(hdr ?? res.data?.total ?? items.length);

  return { items, total, page, size };
}

export const getParts = getProducts;

export async function getProductById(id) {
  const { data } = await api.get(`${PRODUCTS_PATH}/${id}`);
  return data;
}

export async function getVehicles() {
  const { data } = await api.get(`${PRODUCTS_PATH}/vehicles`);
  return {
    makes: Array.isArray(data?.makes) ? data.makes : [],
    modelsByMake:
      data?.modelsByMake && typeof data.modelsByMake === "object" ? data.modelsByMake : {},
    yearRanges:
      data?.yearRanges && typeof data.yearRanges === "object"
        ? data.yearRanges
        : data?.yearsByModel && typeof data.yearsByModel === "object"
        ? data.yearsByModel
        : null,
    minYear: Number(data?.minYear) || 1995,
    maxYear: Number(data?.maxYear) || new Date().getFullYear(),
  };
}

/**
 * GET /api/categories?make=&model=&year=
 * Returns categories with optional live matching part count for the selected vehicle.
 */
export async function getCategories({ make = "", model = "", year = null } = {}) {
  const params = {};
  if (make && make.trim()) params.make = make.trim();
  if (model && model.trim()) params.model = model.trim();
  if (year != null && year !== "") params.year = Number(year);

  const { data } = await api.get("/api/categories", { params });
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list.map((c) => {
    const rawCount = c?.partCount ?? c?.PartCount ?? c?.count ?? c?.Count;
    return {
      id: c?.id ?? c?.Id,
      name: String(c?.name ?? c?.Name ?? "").trim(),
      description: c?.description ?? c?.Description ?? "",
      partCount: typeof rawCount === "number" ? rawCount : null,
    };
  });
}

/**
 * GET /api/parts/{id}/reviews
 * -> { averageRating, reviewCount, distribution: { "1": n, ..., "5": n }, items: [...] }
 */
export async function getPartReviews(partId) {
  const { data } = await api.get(`${PRODUCTS_PATH}/${partId}/reviews`);
  return {
    averageRating: Number(data?.averageRating ?? data?.AverageRating ?? 0),
    reviewCount: Number(data?.reviewCount ?? data?.ReviewCount ?? 0),
    distribution: data?.distribution ?? data?.Distribution ?? {},
    items: Array.isArray(data?.items ?? data?.Items) ? (data.items ?? data.Items) : [],
  };
}

/** POST /api/parts/{id}/reviews ({ rating, title, comment }) -> 201 or 409 */
export async function createPartReview(partId, { rating, title, comment }) {
  const { data } = await api.post(`${PRODUCTS_PATH}/${partId}/reviews`, {
    rating: Number(rating),
    title: title?.trim() || "",
    comment: comment?.trim() || "",
  });
  return data;
}

/** DELETE /api/parts/{id}/reviews/{reviewId} */
export async function deletePartReview(partId, reviewId) {
  const { data } = await api.delete(`${PRODUCTS_PATH}/${partId}/reviews/${reviewId}`);
  return data;
}

/** GET /api/parts/stats -> { totalParts, inStockParts, totalCategories, totalBrands, totalBundles, totalReviews } */
export async function getCatalogStats() {
  const { data } = await api.get(`${PRODUCTS_PATH}/stats`);
  return {
    totalParts: Number(data?.totalParts ?? data?.TotalParts ?? 0),
    inStockParts: Number(data?.inStockParts ?? data?.InStockParts ?? 0),
    totalCategories: Number(data?.totalCategories ?? data?.TotalCategories ?? 0),
    totalBrands: Number(data?.totalBrands ?? data?.TotalBrands ?? 0),
    totalBundles: Number(data?.totalBundles ?? data?.TotalBundles ?? 0),
    totalReviews: Number(data?.totalReviews ?? data?.TotalReviews ?? 0),
  };
}

/** POST /api/parts/{id}/stock-alert body { email } -> { partId, email, subscribed: true } */
export async function subscribeStockAlert(partId, email) {
  const { data } = await api.post(`${PRODUCTS_PATH}/${partId}/stock-alert`, {
    email: String(email || "").trim(),
  });
  return {
    partId: data?.partId ?? data?.PartId ?? partId,
    email: data?.email ?? data?.Email ?? email,
    subscribed: Boolean(data?.subscribed ?? data?.Subscribed ?? true),
  };
}

/** GET /api/parts/{id}/recommendations?limit=4 -> PartDto[] */
export async function getPartRecommendations(partId, limit = 4) {
  const { data } = await api.get(`${PRODUCTS_PATH}/${partId}/recommendations`, {
    params: { limit },
  });
  return Array.isArray(data) ? data : (data?.items ?? []);
}

/** GET /api/parts/recent-activity?limit=6 -> anonymized public activity feed (no PII) */
export async function getRecentActivity(limit = 6) {
  const { data } = await api.get(`${PRODUCTS_PATH}/recent-activity`, {
    params: { limit },
  });
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list.map((it, idx) => ({
    id: it.id ?? it.Id ?? `${it.partId ?? it.PartId ?? idx}-${it.createdAt ?? it.CreatedAt ?? idx}`,
    partId: it.partId ?? it.PartId ?? null,
    partName: String(it.partName ?? it.PartName ?? "").trim(),
    city: String(it.city ?? it.City ?? "").trim(),
    categoryName: String(it.categoryName ?? it.CategoryName ?? "").trim(),
    createdAt: it.createdAt ?? it.CreatedAt ?? null,
  }));
}

/** GET /api/parts/deals?limit=4 -> [{ part, dealDiscountPercent, dealPrice, originalPrice, expiresAtUtc }] */
export async function getDeals(limit = 4) {
  const { data } = await api.get(`${PRODUCTS_PATH}/deals`, { params: { limit } });
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list
    .map((d) => {
      const part = d?.part ?? d?.Part ?? null;
      if (!part) return null;
      return {
        part,
        dealDiscountPercent: Number(d?.dealDiscountPercent ?? d?.DealDiscountPercent ?? 0),
        dealPrice: Number(d?.dealPrice ?? d?.DealPrice ?? part.price ?? 0),
        originalPrice: Number(d?.originalPrice ?? d?.OriginalPrice ?? part.price ?? 0),
        expiresAtUtc: d?.expiresAtUtc ?? d?.ExpiresAtUtc ?? null,
      };
    })
    .filter(Boolean);
}

/** POST /api/newsletter/subscribe body { email } -> { email, subscribed: true } */
export async function subscribeNewsletter(email) {
  const { data } = await api.post("/api/newsletter/subscribe", {
    email: String(email || "").trim(),
  });
  return {
    email: data?.email ?? data?.Email ?? email,
    subscribed: Boolean(data?.subscribed ?? data?.Subscribed ?? true),
  };
}

/** GET /api/parts/brands -> [{ name, partCount, inStockCount, averageRating }] */
export async function getBrands() {
  const { data } = await api.get(`${PRODUCTS_PATH}/brands`);
  const list = Array.isArray(data) ? data : (data?.items ?? []);
  return list
    .map((b) => ({
      name: String(b?.name ?? b?.Name ?? "").trim(),
      partCount: Number(b?.partCount ?? b?.PartCount ?? 0),
      inStockCount: Number(b?.inStockCount ?? b?.InStockCount ?? 0),
      averageRating: Number(b?.averageRating ?? b?.AverageRating ?? 0),
    }))
    .filter((b) => b.name);
}

/** POST /api/contact body { name, email, subject?, message } -> 201 */
export async function submitContactMessage({ name, email, subject, message }) {
  const { data } = await api.post("/api/contact", {
    name: String(name || "").trim(),
    email: String(email || "").trim(),
    subject: String(subject || "").trim(),
    message: String(message || "").trim(),
  });
  return data;
}

/** GET /api/parts/{id}/questions -> { count, items: [...] } */
export async function getPartQuestions(partId) {
  const { data } = await api.get(`${PRODUCTS_PATH}/${partId}/questions`);
  const rawItems = Array.isArray(data?.items ?? data?.Items) ? (data.items ?? data.Items) : [];
  return {
    count: Number(data?.count ?? data?.Count ?? rawItems.length),
    items: rawItems.map((q) => ({
      id: q.id ?? q.Id,
      partId: q.partId ?? q.PartId ?? partId,
      authorName: String(q.authorName ?? q.AuthorName ?? "Guest").trim(),
      question: String(q.question ?? q.Question ?? "").trim(),
      answer: q.answer ?? q.Answer ?? null,
      answeredBy: q.answeredBy ?? q.AnsweredBy ?? null,
      createdAt: q.createdAt ?? q.CreatedAt ?? null,
      answeredAt: q.answeredAt ?? q.AnsweredAt ?? null,
    })),
  };
}

/** POST /api/parts/{id}/questions body { authorName, question } -> 201 */
export async function askPartQuestion(partId, { authorName, question }) {
  const { data } = await api.post(`${PRODUCTS_PATH}/${partId}/questions`, {
    authorName: String(authorName || "").trim(),
    question: String(question || "").trim(),
  });
  return data;
}
