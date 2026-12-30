import api from "../services/http";

const CATEGORY_IMAGE_MAP = {
  brakes: "brakes.jpg",
  "brakes & rotors": "brakes.jpg",
  engine: "engine.jpg",
  "engine parts": "engine.jpg",
  lighting: "lighting.jpg",
  suspension: "suspension.jpg",
  electrical: "electrical.jpg",
  filters: "filters.jpg",
  "cooling & ac": "engine.jpg",
  cooling: "engine.jpg",
  exhaust: "engine.jpg",
  "body & mirrors": "lighting.jpg",
  body: "lighting.jpg",
  "wipers & consumables": "filters.jpg",
  wipers: "filters.jpg",
};

/**
 * Infer studio category image slug from categoryName, SKU prefix, or part name.
 * Handles BRK->brakes, ENG->engine, FLT/FIL->filters, LGT->lighting, SUS->suspension,
 * ELE->electrical, COL/AC->engine, EXH->engine, BDY->lighting, WIP->filters.
 */
function inferCategorySlug(categoryName, name, sku) {
  if (categoryName && typeof categoryName === "string") {
    const key = categoryName.trim().toLowerCase();
    if (CATEGORY_IMAGE_MAP[key]) return CATEGORY_IMAGE_MAP[key];
  }

  const skuUpper = String(sku || "").trim().toUpperCase();
  if (/^BRK\b|[-_]BRK[-_]/i.test(skuUpper)) return "brakes.jpg";
  if (/^ENG\b|[-_]ENG[-_]/i.test(skuUpper)) return "engine.jpg";
  if (/^(FLT|FIL|WIP)\b|[-_](FLT|FIL|WIP)[-_]/i.test(skuUpper)) return "filters.jpg";
  if (/^(LGT|BDY)\b|[-_](LGT|BDY)[-_]/i.test(skuUpper)) return "lighting.jpg";
  if (/^SUS\b|[-_]SUS[-_]/i.test(skuUpper)) return "suspension.jpg";
  if (/^ELE\b|[-_]ELE[-_]/i.test(skuUpper)) return "electrical.jpg";
  if (/^(COL|EXH)\b|[-_](COL|EXH)[-_]/i.test(skuUpper)) return "engine.jpg";

  const text = `${categoryName || ""} ${name || ""} ${sku || ""}`.toLowerCase();
  if (/(brake|rotor|caliper|disc|pad)/.test(text)) return "brakes.jpg";
  if (/(wiper|blade|washer|consumable|fluid|oil|filter|cabin|intake)/.test(text)) return "filters.jpg";
  if (/(mirror|bumper|fender|grille|hood|body|headlight|taillight|tail light|lamp|bulb|led|xenon|fog light|lighting)/.test(text)) return "lighting.jpg";
  if (/(shock|strut|spring|suspension|control arm|bushing|sway bar|tie rod|ball joint)/.test(text)) return "suspension.jpg";
  if (/(battery|alternator|starter|sensor|relay|ignition|coil|ecu|fuse|wire|electrical)/.test(text)) return "electrical.jpg";
  if (/(radiator|cooling|ac |a\/c|compressor|condenser|exhaust|muffler|catalytic|dpf|egr|engine|spark|timing|gasket|piston|belt|thermostat|turbo|injector|manifold|oil pump|coolant)/.test(text)) return "engine.jpg";

  return null;
}

/** Resolve a studio category thumbnail URL under `${BASE_URL}images/categories/<slug>.jpg` */
export function getCategoryImageUrl(categoryName, name, sku) {
  const file = inferCategorySlug(categoryName, name, sku);
  if (!file) return null;
  const base = (import.meta.env.BASE_URL || "/").replace(/\/?$/, "/");
  return `${base}images/categories/${file}`;
}

/** Offline-safe inline SVG placeholder matching Silver Star Parts palette (all `#` encoded as `%23`) */
export function svgPlaceholder(text = "Auto Part") {
  const safe = String(text || "Auto Part")
    .slice(0, 26)
    .replace(/[<>&'"]/g, "");
  const encoded = encodeURIComponent(safe);
  return (
    "data:image/svg+xml;utf8," +
    `<svg xmlns='http://www.w3.org/2000/svg' width='600' height='450' viewBox='0 0 600 450'>` +
    `<defs><linearGradient id='g' x1='0%' y1='0%' x2='100%' y2='100%'>` +
    `<stop offset='0%' stop-color='%23eef2f7'/><stop offset='100%' stop-color='%23e2e8f0'/>` +
    `</linearGradient></defs>` +
    `<rect width='600' height='450' fill='url(%23g)'/>` +
    `<g fill='none' stroke='%2394a3b8' stroke-width='2.5' opacity='0.55' transform='translate(300 198)'>` +
    `<circle r='34'/><circle r='13'/>` +
    `<path d='M0-44V-34M0 34V44M-44 0H-34M34 0H44M-31-31l7 7M24 24l7 7M31-31l-7 7M-24 24l-7 7'/>` +
    `</g>` +
    `<text x='50%' y='278' dominant-baseline='middle' text-anchor='middle' ` +
    `font-family='Inter,system-ui,sans-serif' font-size='18' font-weight='600' fill='%23475569'>${encoded}</text>` +
    `</svg>`
  );
}

function sanitizeDataUri(uri) {
  if (!uri.startsWith("data:image/svg+xml")) return uri;
  if (!uri.includes("#")) return uri;
  return uri.replace(/#/g, "%23");
}

function isGenericPlaceholder(uri) {
  return !uri || uri.startsWith("data:image/svg+xml");
}

/**
 * Resolve product image URL safely:
 * - Custom http/https or relative API URLs stay untouched
 * - When missing or a generic SVG placeholder, uses studio category photography (inferred from category, SKU, or name)
 * - Falls back to URL-encoded SVG placeholder
 */
export function resolveImageUrl(imageUrl, name, categoryName, sku) {
  const catImg = getCategoryImageUrl(categoryName, name, sku);

  if (!imageUrl || typeof imageUrl !== "string" || !imageUrl.trim()) {
    return catImg || svgPlaceholder(name);
  }
  const trimmed = imageUrl.trim();
  if (isGenericPlaceholder(trimmed)) {
    return catImg || sanitizeDataUri(trimmed);
  }
  if (trimmed.startsWith("data:")) return sanitizeDataUri(trimmed);
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) {
    const rawBase = (api.defaults.baseURL || "").replace(/\/+$/, "");
    const origin = rawBase.replace(/\/api$/i, "");
    return `${origin}${trimmed}`;
  }
  return catImg || svgPlaceholder(name);
}

/** Safe image error handler that falls back cleanly to URL-encoded SVG placeholder */
export function handleImageError(name) {
  return (e) => {
    const img = e.currentTarget;
    img.onerror = null;
    img.src = svgPlaceholder(name);
  };
}
