import { BsTruck, BsCheckCircleFill } from "react-icons/bs";
import { useI18n } from "../context/I18nContext";
import { formatMoney } from "../utilities/format";

export const DEFAULT_FREE_SHIPPING_THRESHOLD = 150;

export default function FreeShippingBar({
  subtotal = 0,
  threshold = DEFAULT_FREE_SHIPPING_THRESHOLD,
  remaining,
  className = "",
}) {
  const { t, lang } = useI18n();
  const safeThreshold = Math.max(1, Number(threshold) || DEFAULT_FREE_SHIPPING_THRESHOLD);
  const safeSub = Math.max(0, Number(subtotal) || 0);
  const left =
    typeof remaining === "number" ? Math.max(0, remaining) : Math.max(0, safeThreshold - safeSub);
  const unlocked = left <= 0;
  const pct = unlocked ? 100 : Math.min(100, Math.round((safeSub / safeThreshold) * 100));

  return (
    <div className={`free-ship-bar${unlocked ? " is-unlocked" : ""} ${className}`}>
      <div className="d-flex align-items-center justify-content-between gap-2 small mb-2">
        <span className="d-inline-flex align-items-center gap-2 fw-semibold">
          {unlocked ? (
            <BsCheckCircleFill className="text-success flex-shrink-0" size={15} />
          ) : (
            <BsTruck className="text-primary flex-shrink-0" size={15} />
          )}
          <span>
            {unlocked
              ? t("freeShipping.unlocked")
              : t("freeShipping.remaining", { amount: formatMoney(left, lang) })}
          </span>
        </span>
        <span className="text-muted tabular-nums flex-shrink-0" style={{ fontSize: "0.72rem" }}>
          {pct}%
        </span>
      </div>
      <div className="free-ship-track" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="free-ship-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
