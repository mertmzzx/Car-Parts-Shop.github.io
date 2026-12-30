import { useEffect, useState } from "react";
import { FiPackage } from "react-icons/fi";

export default function ProductThumb({ src, alt = "Product", size = 44 }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const trimmed = typeof src === "string" ? src.trim() : "";

  if (!trimmed || failed) {
    return (
      <div
        className="adm-thumb-fallback"
        style={{ width: size, height: size }}
        aria-hidden="true"
        title={alt}
      >
        <FiPackage size={Math.max(14, Math.round(size * 0.42))} />
      </div>
    );
  }

  return (
    <img
      src={trimmed}
      alt={alt}
      loading="lazy"
      decoding="async"
      className="adm-thumb"
      style={{ width: size, height: size }}
      onError={() => setFailed(true)}
    />
  );
}
