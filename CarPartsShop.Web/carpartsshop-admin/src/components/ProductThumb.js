import { useEffect, useMemo, useState } from "react";
import { FiPackage } from "react-icons/fi";

const BASE_URL = import.meta.env.BASE_URL || "/Car-Parts-Shop.github.io/admin/";

function isSvgDataUrl(url) {
  return /^data:image\/svg\+xml/i.test(url);
}

function normalizeSvgDataUrl(url) {
  if (!isSvgDataUrl(url)) return url;
  const commaIdx = url.indexOf(",");
  if (commaIdx === -1) return url;
  const header = url.slice(0, commaIdx + 1);
  const body = url.slice(commaIdx + 1);
  if (/;base64,/i.test(header)) return url;
  return `${header}${body.replace(/#/g, "%23")}`;
}

export function resolveCategoryImage(categoryName = "", alt = "") {
  const hay = `${categoryName || ""} ${alt || ""}`.toLowerCase();
  if (!hay.trim()) return null;

  let slug = null;
  if (/filter|филт|cabin|air filter|oil filter/.test(hay)) slug = "filters";
  else if (/brake|спирач|pad|rotor|caliper|диск|наклад/.test(hay)) slug = "brakes";
  else if (/light|светл|lamp|headlight|bulb|led|фар|стоп/.test(hay)) slug = "lighting";
  else if (/suspens|окачв|shock|strut|spring|аморт|носач|control arm/.test(hay)) slug = "suspension";
  else if (/electr|електр|battery|акумул|alternator|starter|sensor|spark|ignition|свещ/.test(hay))
    slug = "electrical";
  else if (/engine|двигател|motor|belt|piston|gasket|timing|oil|масл|ремък/.test(hay)) slug = "engine";
  else if (/чистач|консуматив|wiper|washer|coolant|fluid/.test(hay)) slug = "filters";
  else if (/охлажд|климат|radiator|cool|compressor|thermostat|water pump/.test(hay)) slug = "engine";
  else if (/изпуск|exhaust|egr|dpf|muffler|catalytic|lambda/.test(hay)) slug = "engine";
  else if (/каросер|огледал|mirror|bumper|grille|handle|body/.test(hay)) slug = "lighting";

  return slug ? `${BASE_URL}images/categories/${slug}.jpg` : null;
}

export default function ProductThumb({ src, alt = "Product", size = 44, categoryName = "" }) {
  const raw = typeof src === "string" ? src.trim() : "";
  const isSvgPlaceholder = Boolean(raw && isSvgDataUrl(raw));

  const categoryFallbackUrl = useMemo(
    () => resolveCategoryImage(categoryName, alt),
    [categoryName, alt]
  );

  // Build ordered candidate sources: real custom URL first, then studio category PNG
  const candidates = useMemo(() => {
    const list = [];
    if (raw && !isSvgPlaceholder) {
      list.push(raw);
    }
    if (categoryFallbackUrl) {
      list.push(categoryFallbackUrl);
    } else if (raw && isSvgPlaceholder && size > 56) {
      list.push(normalizeSvgDataUrl(raw));
    }
    return list;
  }, [raw, isSvgPlaceholder, categoryFallbackUrl, size]);

  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [raw, categoryFallbackUrl]);

  const activeSrc = candidates[stage];

  if (!activeSrc) {
    return (
      <div
        className="adm-thumb-fallback"
        style={{ width: size, height: size }}
        aria-hidden="true"
        title={alt}
      >
        <FiPackage size={Math.max(15, Math.round(size * 0.44))} />
      </div>
    );
  }

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="adm-thumb"
      style={{ width: size, height: size }}
      onError={() => setStage((s) => s + 1)}
    />
  );
}
