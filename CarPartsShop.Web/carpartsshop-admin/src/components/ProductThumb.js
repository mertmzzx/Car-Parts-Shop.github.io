import { useEffect, useState } from "react";
import { FiPackage } from "react-icons/fi";

function isSvgDataUrl(url) {
  return /^data:image\/svg\+xml/i.test(url);
}

function normalizeSvgDataUrl(url) {
  if (!isSvgDataUrl(url)) return url;
  // Encode unencoded '#' characters in data:image/svg+xml payloads (breaks browsers otherwise)
  const commaIdx = url.indexOf(",");
  if (commaIdx === -1) return url;
  const header = url.slice(0, commaIdx + 1);
  const body = url.slice(commaIdx + 1);
  if (/;base64,/i.test(header)) return url;
  return `${header}${body.replace(/#/g, "%23")}`;
}

export default function ProductThumb({ src, alt = "Product", size = 44 }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const raw = typeof src === "string" ? src.trim() : "";
  const isSvgPlaceholder = raw && isSvgDataUrl(raw);

  // For compact thumbnails (<= 56px), render crisp icon-only fallback instead of shrunk SVG text
  if (!raw || failed || (isSvgPlaceholder && size <= 56)) {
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

  const safeSrc = normalizeSvgDataUrl(raw);

  return (
    <img
      src={safeSrc}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="adm-thumb"
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
