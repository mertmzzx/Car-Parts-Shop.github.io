import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Alert, Spinner } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import {
  FiShoppingBag,
  FiUsers,
  FiAlertTriangle,
  FiArrowRight,
  FiRefreshCw,
  FiPackage,
  FiClock,
  FiActivity,
  FiEdit3,
  FiTrash2,
  FiShield,
  FiLock,
  FiCheckCircle,
  FiTruck,
  FiTrendingUp,
  FiAward,
  FiBarChart2,
  FiLayers,
  FiBell,
  FiPlay,
  FiFilter,
  FiDownload,
  FiMail,
} from "react-icons/fi";
import { FaEuroSign } from "react-icons/fa";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import ProductThumb from "../components/ProductThumb";
import ToastBar, { useToasts } from "../components/ToastBar";
import { downloadCsv } from "../utilities/csv";

const STATUS_META = [
  { key: "Pending", color: "#d97706" },
  { key: "Shipped", color: "#0284c7" },
  { key: "Delivered", color: "#059669" },
  { key: "Cancelled", color: "#e11d48" },
];

const PERIOD_OPTIONS = [7, 30, 90];

function getStatusClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "pending") return "adm-pill adm-pill-pending";
  if (k === "processing") return "adm-pill adm-pill-primary";
  if (k === "shipped") return "adm-pill adm-pill-shipped";
  if (k === "delivered") return "adm-pill adm-pill-delivered";
  if (k === "cancelled" || k === "canceled") return "adm-pill adm-pill-cancelled";
  return "adm-pill adm-pill-neutral";
}

function formatStatusLabel(status, t) {
  const raw = String(status || "Unknown");
  const key = `status.${raw}`;
  const translated = t(key);
  if (translated && translated !== key) return translated;
  const lowerKey = `status.${raw.toLowerCase()}`;
  const lowerTranslated = t(lowerKey);
  if (lowerTranslated && lowerTranslated !== lowerKey) return lowerTranslated;
  return raw;
}

function getLogStyle(action = "") {
  const a = action.toLowerCase();
  if (a.includes("delete")) return { Icon: FiTrash2, bg: "#fff1f2", color: "#e11d48" };
  if (a.includes("cancel")) return { Icon: FiAlertTriangle, bg: "#fff1f2", color: "#e11d48" };
  if (a.includes("lock")) return { Icon: FiLock, bg: "#fffbeb", color: "#d97706" };
  if (a.includes("role")) return { Icon: FiShield, bg: "#eef2ff", color: "#4f46e5" };
  if (a.includes("product")) return { Icon: FiPackage, bg: "#ecfdf5", color: "#059669" };
  if (a.includes("delivered")) return { Icon: FiCheckCircle, bg: "#ecfdf5", color: "#059669" };
  if (a.includes("shipped")) return { Icon: FiTruck, bg: "#e0f2fe", color: "#0284c7" };
  if (a.includes("order")) return { Icon: FiShoppingBag, bg: "#e0f2fe", color: "#0284c7" };
  return { Icon: FiEdit3, bg: "#f1f5f9", color: "#475569" };
}

function StatusDonutChart({ counts, total, t }) {
  const size = 168;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const segments = STATUS_META.map((meta) => {
    const val = counts[meta.key] || 0;
    const pct = total > 0 ? val / total : 0;
    const dash = pct * circumference;
    const seg = { ...meta, label: t(`status.${meta.key}`), val, pct, dash, offset };
    offset += dash;
    return seg;
  });

  return (
    <div className="adm-donut-wrap">
      <div className="adm-donut-svg-box">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role="img"
          aria-label={t("dashboard.statusBreakdown")}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={stroke}
          />
          <g transform={`rotate(-90 ${size / 2} ${size / 2})`}>
            {total > 0 &&
              segments.map((seg) =>
                seg.val > 0 ? (
                  <circle
                    key={seg.key}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={stroke}
                    strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
                    strokeDashoffset={-seg.offset}
                    strokeLinecap="butt"
                    style={{
                      transition: "stroke-dasharray 0.55s ease, stroke-dashoffset 0.55s ease",
                    }}
                  />
                ) : null
              )}
          </g>
        </svg>
        <div className="adm-donut-center">
          <span className="adm-donut-total">{total}</span>
          <span className="adm-donut-label">{t("dashboard.ordersCenterLabel")}</span>
        </div>
      </div>

      <div className="adm-legend">
        {segments.map((seg) => {
          const pctLabel = total > 0 ? Math.round(seg.pct * 100) : 0;
          return (
            <div className="adm-legend-row" key={seg.key}>
              <div className="adm-legend-top">
                <span className="adm-legend-name">
                  <span className="adm-legend-swatch" style={{ background: seg.color }} />
                  {seg.label}
                </span>
                <span className="adm-legend-val">
                  {seg.val} <span className="text-muted fw-normal">({pctLabel}%)</span>
                </span>
              </div>
              <div className="adm-progress-track">
                <div
                  className="adm-progress-fill"
                  style={{ width: `${pctLabel}%`, background: seg.color }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RevenueAreaChart({ series, days, formatCurrency, locale, t }) {
  const [hoverIdx, setHoverIdx] = useState(null);

  const normalized = useMemo(() => {
    if (!Array.isArray(series)) return [];
    return series.map((pt) => ({
      date: pt.date ?? pt.Date ?? "",
      revenue: Number(pt.revenue ?? pt.Revenue ?? 0),
      orders: Number(pt.orders ?? pt.Orders ?? 0),
    }));
  }, [series]);

  const totalRevenue = useMemo(
    () => normalized.reduce((sum, pt) => sum + pt.revenue, 0),
    [normalized]
  );
  const totalOrders = useMemo(
    () => normalized.reduce((sum, pt) => sum + pt.orders, 0),
    [normalized]
  );

  const hasData = normalized.length > 0 && (totalRevenue > 0 || totalOrders > 0);

  const avgDailyRevenue = totalRevenue / Math.max(Number(days) || 1, normalized.length || 1);

  const bestDay = useMemo(() => {
    if (!normalized.length) return null;
    let best = normalized[0];
    for (const pt of normalized) {
      if (pt.revenue > best.revenue) best = pt;
    }
    return best.revenue > 0 ? best : null;
  }, [normalized]);

  const ordersDelta = useMemo(() => {
    if (normalized.length < 2) return null;
    const mid = Math.floor(normalized.length / 2);
    const firstHalf = normalized.slice(0, mid).reduce((s, p) => s + p.orders, 0);
    const secondHalf = normalized.slice(mid).reduce((s, p) => s + p.orders, 0);
    const diff = secondHalf - firstHalf;
    const pct = firstHalf > 0 ? Math.round((diff / firstHalf) * 100) : null;
    return { diff, pct, firstHalf, secondHalf };
  }, [normalized]);

  if (!hasData) {
    return (
      <div className="adm-empty py-5">
        <div className="adm-empty-icon">
          <FiTrendingUp />
        </div>
        <div className="adm-empty-title">{t("dashboard.analytics.noRevenueTitle")}</div>
        <div className="adm-empty-desc">
          {t("dashboard.analytics.noRevenueDesc", { days })}
        </div>
      </div>
    );
  }

  const width = 680;
  const height = 240;
  const pad = { top: 20, right: 16, bottom: 34, left: 64 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const rawMax = Math.max(...normalized.map((p) => p.revenue), 1);
  const yMax = Math.ceil((rawMax * 1.15) / 10) * 10 || 10;

  const count = normalized.length;
  const xFor = (i) =>
    count === 1 ? pad.left + plotW / 2 : pad.left + (i / (count - 1)) * plotW;
  const yFor = (val) => pad.top + plotH - (val / yMax) * plotH;

  const linePoints = normalized.map((p, i) => `${xFor(i).toFixed(1)},${yFor(p.revenue).toFixed(1)}`);
  const linePath = `M ${linePoints.join(" L ")}`;
  const areaPath = `${linePath} L ${xFor(count - 1).toFixed(1)},${(pad.top + plotH).toFixed(
    1
  )} L ${xFor(0).toFixed(1)},${(pad.top + plotH).toFixed(1)} Z`;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => yMax * f);
  const labelStep = Math.max(1, Math.ceil(count / 6));

  const formatShortDate = (raw) => {
    if (!raw) return "";
    const d = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
    if (Number.isNaN(d.getTime())) return raw;
    return d.toLocaleDateString(locale, { month: "short", day: "numeric" });
  };

  const formatAxisMoney = (v) => {
    if (v >= 1000) return `€${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)}k`;
    return `€${Math.round(v)}`;
  };

  const activePoint = hoverIdx !== null && normalized[hoverIdx] ? normalized[hoverIdx] : null;
  const hitWidth = count > 1 ? plotW / (count - 1) : plotW;

  return (
    <div>
      <div className="adm-chart-summary">
        <div className="adm-chart-stat">
          <span className="adm-chart-stat-label">{t("dashboard.analytics.periodRevenue")}</span>
          <span className="adm-chart-stat-value">{formatCurrency(totalRevenue)}</span>
        </div>
        <div className="adm-chart-stat">
          <span className="adm-chart-stat-label">{t("dashboard.analytics.periodOrders")}</span>
          <div className="d-flex align-items-center gap-2">
            <span className="adm-chart-stat-value">{totalOrders}</span>
            {ordersDelta && (
              <span
                className={`adm-pill tabular-nums ${
                  ordersDelta.diff > 0
                    ? "adm-pill-emerald"
                    : ordersDelta.diff < 0
                    ? "adm-pill-rose"
                    : "adm-pill-neutral"
                }`}
                style={{ padding: "2px 8px", fontSize: "0.7rem" }}
                title={t("dashboard.analytics.deltaTooltip", {
                  prev: ordersDelta.firstHalf,
                  curr: ordersDelta.secondHalf,
                })}
              >
                {ordersDelta.diff > 0 ? "+" : ""}
                {ordersDelta.pct !== null ? `${ordersDelta.pct}%` : ordersDelta.diff}
              </span>
            )}
          </div>
        </div>
        <div className="adm-chart-stat">
          <span className="adm-chart-stat-label">{t("dashboard.analytics.avgDaily")}</span>
          <span className="adm-chart-stat-value adm-chart-stat-sm">
            {t("dashboard.analytics.perDay", { amount: formatCurrency(avgDailyRevenue) })}
          </span>
        </div>
        {bestDay && (
          <div className="adm-chart-stat ms-auto-md">
            <span className="adm-chart-stat-label">{t("dashboard.analytics.bestDay")}</span>
            <span className="small fw-semibold tabular-nums" style={{ color: "var(--adm-text-secondary)" }}>
              {t("dashboard.analytics.bestDayValue", {
                amount: formatCurrency(bestDay.revenue),
                date: String(bestDay.date).slice(0, 10),
              })}
            </span>
          </div>
        )}
      </div>

      <div className="adm-rev-chart-wrap" onMouseLeave={() => setHoverIdx(null)}>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="adm-rev-chart-svg"
          role="img"
          aria-label={t("dashboard.analytics.revenueOverTime")}
        >
          <defs>
            <linearGradient id="admRevGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.24" />
              <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Gridlines & Y labels */}
          {yTicks.map((tick, idx) => {
            const y = yFor(tick);
            return (
              <g key={idx}>
                <line
                  x1={pad.left}
                  y1={y}
                  x2={width - pad.right}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray={idx === 0 ? undefined : "4 4"}
                  strokeWidth="1"
                />
                <text
                  x={pad.left - 10}
                  y={y + 4}
                  textAnchor="end"
                  className="adm-chart-axis-text"
                >
                  {formatAxisMoney(tick)}
                </text>
              </g>
            );
          })}

          {/* Area fill */}
          <path d={areaPath} fill="url(#admRevGradient)" />

          {/* Line */}
          <path
            d={linePath}
            fill="none"
            stroke="#4f46e5"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* X-axis date labels */}
          {normalized.map((pt, i) => {
            if (i % labelStep !== 0 && i !== count - 1) return null;
            return (
              <text
                key={`x-${pt.date}-${i}`}
                x={xFor(i)}
                y={height - 10}
                textAnchor={i === 0 ? "start" : i === count - 1 ? "end" : "middle"}
                className="adm-chart-axis-text"
              >
                {formatShortDate(pt.date)}
              </text>
            );
          })}

          {/* Active hover guide line & marker */}
          {activePoint && (
            <g pointerEvents="none">
              <line
                x1={xFor(hoverIdx)}
                y1={pad.top}
                x2={xFor(hoverIdx)}
                y2={pad.top + plotH}
                stroke="#818cf8"
                strokeWidth="1.2"
                strokeDasharray="3 3"
              />
              <circle
                cx={xFor(hoverIdx)}
                cy={yFor(activePoint.revenue)}
                r="6"
                fill="#4f46e5"
                stroke="#ffffff"
                strokeWidth="2.5"
              />
            </g>
          )}

          {/* Hover hit zones */}
          {normalized.map((pt, i) => {
            const xCenter = xFor(i);
            const rectX = Math.max(pad.left, xCenter - hitWidth / 2);
            const rectW = Math.min(width - pad.right - rectX, hitWidth);
            return (
              <rect
                key={`hit-${pt.date}-${i}`}
                x={rectX}
                y={pad.top}
                width={Math.max(rectW, 10)}
                height={plotH}
                fill="transparent"
                style={{ cursor: "crosshair" }}
                onMouseEnter={() => setHoverIdx(i)}
              />
            );
          })}
        </svg>

        {activePoint && (
          <div
            className="adm-chart-tooltip"
            style={{
              left: `${Math.min(Math.max((xFor(hoverIdx) / width) * 100, 14), 86)}%`,
            }}
          >
            <div className="adm-chart-tooltip-date">{formatShortDate(activePoint.date)}</div>
            <div className="adm-chart-tooltip-val">{formatCurrency(activePoint.revenue)}</div>
            <div className="adm-chart-tooltip-sub">
              {t("dashboard.analytics.tooltipOrders", { count: activePoint.orders })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function TopPartsLeaderboard({ parts, days, formatCurrency, t }) {
  const normalized = useMemo(() => {
    if (!Array.isArray(parts)) return [];
    return parts.map((p) => ({
      partId: p.partId ?? p.PartId,
      name: p.name ?? p.Name ?? "—",
      sku: p.sku ?? p.Sku ?? "",
      categoryName: p.categoryName ?? p.CategoryName ?? "",
      quantitySold: Number(p.quantitySold ?? p.QuantitySold ?? 0),
      revenue: Number(p.revenue ?? p.Revenue ?? 0),
      imageUrl: p.imageUrl ?? p.ImageUrl ?? "",
    }));
  }, [parts]);

  if (normalized.length === 0) {
    return (
      <div className="adm-empty py-5">
        <div className="adm-empty-icon">
          <FiAward />
        </div>
        <div className="adm-empty-title">{t("dashboard.analytics.noTopPartsTitle")}</div>
        <div className="adm-empty-desc">
          {t("dashboard.analytics.noTopPartsDesc", { days })}
        </div>
      </div>
    );
  }

  const maxRevenue = Math.max(...normalized.map((p) => p.revenue), 1);

  return (
    <div className="adm-leaderboard">
      {normalized.slice(0, 6).map((part, idx) => {
        const pct = Math.max(4, Math.round((part.revenue / maxRevenue) * 100));
        return (
          <div className="adm-leader-row" key={part.partId ?? `${part.sku}-${idx}`}>
            <span className={`adm-leader-rank${idx < 3 ? ` is-top-${idx + 1}` : ""}`}>
              {idx + 1}
            </span>
            <ProductThumb
              src={part.imageUrl}
              alt={part.name}
              categoryName={part.categoryName || ""}
              size={38}
            />
            <div className="adm-leader-body">
              <div className="adm-leader-top">
                <div className="adm-min-w-0 flex-grow-1">
                  <div className="adm-leader-name" title={part.name}>
                    {part.name}
                  </div>
                  <div className="adm-leader-meta">
                    {part.sku && <span className="adm-code-chip">{part.sku}</span>}
                    <span className="adm-leader-units">
                      {t("dashboard.analytics.unitsSold", { count: part.quantitySold })}
                    </span>
                  </div>
                </div>
                <div className="adm-leader-rev tabular-nums">
                  {formatCurrency(part.revenue)}
                </div>
              </div>
              <div className="adm-progress-track mt-2">
                <div
                  className="adm-progress-fill"
                  style={{ width: `${pct}%`, background: "var(--adm-primary)" }}
                />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { t, locale, formatCurrency } = useI18n();
  const { toasts, notify, dismiss } = useToasts();
  const navigate = useNavigate();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [summary, setSummary] = useState({
    totalOrders: 0,
    totalUsers: 0,
    totalRevenue: 0,
    lowStockCount: 0,
    cancelledOrders: 0,
  });
  const [analyticsDays, setAnalyticsDays] = useState(30);
  const [analytics, setAnalytics] = useState({ revenueSeries: [], topParts: [] });
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [catalogTotal, setCatalogTotal] = useState(0);
  const [allCatalogParts, setAllCatalogParts] = useState([]);
  const [lowStockParts, setLowStockParts] = useState([]);
  const [stockAlerts, setStockAlerts] = useState([]);
  const [newsletter, setNewsletter] = useState({ count: 0, items: [] });
  const [inventoryValue, setInventoryValue] = useState(0);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [restockingKey, setRestockingKey] = useState(null);
  const [simulating, setSimulating] = useState(false);
  const [exportingJson, setExportingJson] = useState(false);
  const [recentOrders, setRecentOrders] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadAnalytics = useCallback(
    async (days) => {
      if (!isAdmin) return;
      setAnalyticsLoading(true);
      try {
        const res = await http.get("/api/admin/analytics", { params: { days } });
        setAnalytics({
          revenueSeries: Array.isArray(res.data?.revenueSeries) ? res.data.revenueSeries : [],
          topParts: Array.isArray(res.data?.topParts) ? res.data.topParts : [],
        });
      } catch {
        setAnalytics({ revenueSeries: [], topParts: [] });
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [isAdmin]
  );

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const failed = [];

    const tasks = [
      http
        .get("/api/orders/recent", { params: { limit: 25 } })
        .then((res) => setRecentOrders(Array.isArray(res.data) ? res.data : []))
        .catch(() => failed.push(t("dashboard.itemNames.recentOrders"))),
      http
        .get("/api/parts", { params: { page: 1, pageSize: 100 } })
        .then((res) => {
          const items = Array.isArray(res.data) ? res.data : res.data?.items ?? [];
          const headerTotal = Number(res.headers?.["x-total-count"] ?? res.data?.total ?? items.length);
          setCatalogTotal(Number.isFinite(headerTotal) ? headerTotal : items.length);

          const mappedAll = items.map((p) => ({
            id: p.id ?? p.Id,
            name: p.name ?? p.Name ?? "",
            sku: p.sku ?? p.Sku ?? "",
            description: p.description ?? p.Description ?? "",
            imageUrl: p.imageUrl ?? p.ImageUrl ?? "",
            price: Number(p.price ?? p.Price ?? 0),
            quantityInStock: Number(p.quantityInStock ?? p.QuantityInStock ?? 0),
            categoryId: Number(p.categoryId ?? p.CategoryId ?? 0),
            categoryName:
              p.categoryName ?? p.CategoryName ?? p.category?.name ?? p.Category?.Name ?? "",
            vehicleMake: p.vehicleMake ?? p.VehicleMake ?? null,
            vehicleModel: p.vehicleModel ?? p.VehicleModel ?? null,
            vehicleYearFrom: p.vehicleYearFrom ?? p.VehicleYearFrom ?? null,
            vehicleYearTo: p.vehicleYearTo ?? p.VehicleYearTo ?? null,
            brand: p.brand ?? p.Brand ?? null,
            oemNumber: p.oemNumber ?? p.OemNumber ?? null,
            warrantyMonths: p.warrantyMonths ?? p.WarrantyMonths ?? null,
          }));

          setAllCatalogParts(mappedAll);

          const totalVal = mappedAll.reduce(
            (sum, p) => sum + p.price * Math.max(0, p.quantityInStock),
            0
          );
          setInventoryValue(totalVal);

          const catMap = new Map();
          for (const p of mappedAll) {
            const catKey = p.categoryName || `#${p.categoryId || "?"}`;
            const existing = catMap.get(catKey) || {
              name: p.categoryName || t("dashboard.ops.uncategorized"),
              skuCount: 0,
              units: 0,
              value: 0,
            };
            existing.skuCount += 1;
            existing.units += Math.max(0, p.quantityInStock);
            existing.value += p.price * Math.max(0, p.quantityInStock);
            catMap.set(catKey, existing);
          }
          setCategoryBreakdown(
            Array.from(catMap.values()).sort((a, b) => b.value - a.value)
          );

          const low = mappedAll
            .filter((p) => p.quantityInStock <= 10)
            .sort((a, b) => a.quantityInStock - b.quantityInStock);
          setLowStockParts(low);
        })
        .catch(() => failed.push(t("dashboard.itemNames.catalogCount"))),
      http
        .get("/api/admin/stock-alerts")
        .then((res) => {
          const raw = Array.isArray(res.data)
            ? res.data
            : Array.isArray(res.data?.items)
            ? res.data.items
            : [];
          setStockAlerts(
            raw.map((a) => ({
              id: a.id ?? a.Id,
              partId: Number(a.partId ?? a.PartId ?? 0),
              partName: a.partName ?? a.PartName ?? "—",
              partSku: a.partSku ?? a.PartSku ?? "",
              quantityInStock: Number(a.quantityInStock ?? a.QuantityInStock ?? 0),
              email: a.email ?? a.Email ?? "",
              createdAt: a.createdAt ?? a.CreatedAt ?? null,
              notifiedAt: a.notifiedAt ?? a.NotifiedAt ?? null,
            }))
          );
        })
        .catch(() => {
          // non-blocking
        }),
      http
        .get("/api/admin/newsletter")
        .then((res) => {
          const items = Array.isArray(res.data?.items)
            ? res.data.items
            : Array.isArray(res.data)
            ? res.data
            : [];
          const count = Number(res.data?.count ?? items.length);
          setNewsletter({
            count: Number.isFinite(count) ? count : items.length,
            items: items.map((s) => ({
              id: s.id ?? s.Id,
              email: s.email ?? s.Email ?? "",
              subscribedAt: s.subscribedAt ?? s.SubscribedAt ?? null,
            })),
          });
        })
        .catch(() => {
          // non-blocking
        }),
    ];

    if (isAdmin) {
      tasks.push(
        http
          .get("/api/admin/stats", { params: { lowStockThreshold: 10 } })
          .then((res) => setSummary((prev) => ({ ...prev, ...(res.data || {}) })))
          .catch(() => failed.push(t("dashboard.itemNames.stats"))),
        http
          .get("/api/admin/logs", { params: { take: 10 } })
          .then((res) => setAdminLogs(Array.isArray(res.data) ? res.data : []))
          .catch(() => failed.push(t("dashboard.itemNames.activityLogs")))
      );
    }

    await Promise.all(tasks);

    if (failed.length) {
      setError(t("dashboard.loadError", { items: failed.join(", ") }));
    }
    setLastUpdated(new Date());
    setLoading(false);
  }, [isAdmin, t]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    loadAnalytics(analyticsDays);
  }, [loadAnalytics, analyticsDays]);

  const handleRefresh = () => {
    loadDashboard();
    loadAnalytics(analyticsDays);
  };

  const handleExportNewsletterCsv = () => {
    if (!newsletter.items.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("common.id") },
      { key: "email", label: t("auth.emailLabel") },
      { key: "subscribedAt", label: t("dashboard.newsletter.colSubscribed") },
    ];
    downloadCsv(
      `newsletter-subscribers-${new Date().toISOString().slice(0, 10)}.csv`,
      columns,
      newsletter.items
    );
    notify(t("common.exportedCsv", { count: newsletter.items.length }), "success");
  };

  const handleExportJson = async () => {
    if (!isAdmin || exportingJson) return;
    setExportingJson(true);
    try {
      const res = await http.get("/api/admin/export-summary");
      const jsonText = JSON.stringify(res.data ?? {}, null, 2);
      const blob = new Blob([jsonText], { type: "application/json;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const dateStr = new Date().toISOString().slice(0, 10);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `silver-star-report-${dateStr}.json`);
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      notify(t("dashboard.exportJson.success"), "success");
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        "Network error";
      notify(t("dashboard.exportJson.failed", { error: msg }), "error");
    } finally {
      setExportingJson(false);
    }
  };

  const handleSimulateOrder = async () => {
    if (!isAdmin || simulating) return;
    const inStock = allCatalogParts.filter((p) => p.quantityInStock >= 1);
    if (inStock.length === 0) {
      notify(t("dashboard.simulate.noStock"), "warning");
      return;
    }

    const shuffled = [...inStock].sort(() => Math.random() - 0.5);
    const pickCount = Math.min(shuffled.length, 1 + Math.floor(Math.random() * 3));
    const chosen = shuffled.slice(0, pickCount);
    const items = chosen.map((p) => ({
      partId: p.id,
      quantity: Math.min(p.quantityInStock, 1 + Math.floor(Math.random() * 2)),
    }));

    const streetNum = 10 + Math.floor(Math.random() * 80);
    const cities = ["Sofia", "Plovdiv", "Varna", "Burgas"];
    const city = cities[Math.floor(Math.random() * cities.length)];
    const usePromo = Math.random() < 0.45;

    const basePayload = {
      customerName: "Demo Simulation Buyer",
      customerEmail: user?.email || "demo@silverstarparts.example",
      customerPhone: "+359 88 000 0000",
      addressLine1: `Demo Test St ${streetNum}`,
      shippingAddress: `Demo Test St ${streetNum}, ${city}`,
      deliveryAddress: `Demo Test St ${streetNum}, ${city}, Bulgaria`,
      city,
      postalCode: "1000",
      country: "Bulgaria",
      paymentMethod: "DemoCard",
      items,
    };

    setSimulating(true);
    try {
      let res;
      let appliedPromo = null;
      if (usePromo) {
        try {
          res = await http.post("/api/orders", { ...basePayload, promoCode: "WELCOME10" });
          appliedPromo = "WELCOME10";
        } catch {
          res = await http.post("/api/orders", basePayload);
        }
      } else {
        res = await http.post("/api/orders", basePayload);
      }

      const newId = res?.data?.id ?? res?.data?.Id ?? "?";
      notify(
        appliedPromo
          ? t("dashboard.simulate.successPromo", { id: newId, code: appliedPromo })
          : t("dashboard.simulate.success", { id: newId, count: items.length }),
        "success",
        5000
      );
      loadDashboard();
      loadAnalytics(analyticsDays);
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        "Network error";
      notify(t("dashboard.simulate.failed", { error: msg }), "error");
    } finally {
      setSimulating(false);
    }
  };

  const handleQuickRestock = async (part, delta) => {
    const busyKey = `${part.id}-${delta}`;
    const nextStock = part.quantityInStock + delta;
    setRestockingKey(busyKey);
    try {
      await http.put(`/api/parts/${part.id}`, {
        name: part.name,
        description: part.description || "",
        imageUrl: part.imageUrl || null,
        price: part.price,
        quantityInStock: nextStock,
        categoryId: part.categoryId,
        vehicleMake: part.vehicleMake || null,
        vehicleModel: part.vehicleModel || null,
        vehicleYearFrom: part.vehicleYearFrom ?? null,
        vehicleYearTo: part.vehicleYearTo ?? null,
        brand: part.brand || null,
        oemNumber: part.oemNumber || null,
        warrantyMonths: part.warrantyMonths ?? null,
      });

      setLowStockParts((prev) =>
        prev
          .map((p) => (p.id === part.id ? { ...p, quantityInStock: nextStock } : p))
          .filter((p) => p.quantityInStock <= 10)
          .sort((a, b) => a.quantityInStock - b.quantityInStock)
      );

      setAllCatalogParts((prev) =>
        prev.map((p) => (p.id === part.id ? { ...p, quantityInStock: nextStock } : p))
      );

      if (nextStock > 0) {
        setStockAlerts((prev) =>
          prev.map((a) =>
            a.partId === part.id
              ? { ...a, quantityInStock: nextStock, notifiedAt: a.notifiedAt || new Date().toISOString() }
              : a
          )
        );
      }

      if (isAdmin && part.quantityInStock <= 10 && nextStock > 10) {
        setSummary((prev) => ({
          ...prev,
          lowStockCount: Math.max(0, Number(prev.lowStockCount || 0) - 1),
        }));
      }

      notify(
        t("dashboard.lowStockWidget.restockSuccess", {
          name: part.name,
          delta,
          stock: nextStock,
        }),
        "success"
      );
    } catch (err) {
      const msg =
        err?.response?.data?.detail ||
        err?.response?.data?.message ||
        err?.message ||
        "Network error";
      notify(t("dashboard.lowStockWidget.restockFailed", { error: msg }), "error");
    } finally {
      setRestockingKey(null);
    }
  };

  const statusCounts = useMemo(() => {
    const counts = { Pending: 0, Processing: 0, Shipped: 0, Delivered: 0, Cancelled: 0 };
    for (const o of recentOrders) {
      const s = String(o.status ?? o.Status ?? "");
      if (s === "Pending") counts.Pending += 1;
      else if (s === "Processing") counts.Processing += 1;
      else if (s === "Shipped") counts.Shipped += 1;
      else if (s === "Delivered") counts.Delivered += 1;
      else if (s === "Cancelled" || s === "Canceled") counts.Cancelled += 1;
    }
    return counts;
  }, [recentOrders]);

  const recentVolume = useMemo(
    () =>
      recentOrders.reduce((acc, o) => {
        const s = String(o.status ?? o.Status ?? "").toLowerCase();
        if (s === "cancelled" || s === "canceled") return acc;
        return acc + Number(o.total ?? o.Total ?? 0);
      }, 0),
    [recentOrders]
  );

  const groupedStockAlerts = useMemo(() => {
    const map = new Map();
    for (const a of stockAlerts) {
      if (a.notifiedAt) continue;
      const existing = map.get(a.partId) || {
        partId: a.partId,
        partName: a.partName,
        partSku: a.partSku,
        quantityInStock: a.quantityInStock,
        subscribers: [],
        latestAt: a.createdAt,
      };
      existing.subscribers.push({ id: a.id, email: a.email, createdAt: a.createdAt });
      if (a.createdAt && (!existing.latestAt || new Date(a.createdAt) > new Date(existing.latestAt))) {
        existing.latestAt = a.createdAt;
      }
      map.set(a.partId, existing);
    }
    return Array.from(map.values()).sort((a, b) => b.subscribers.length - a.subscribers.length);
  }, [stockAlerts]);

  const pendingAlertsCount = useMemo(
    () => stockAlerts.filter((a) => !a.notifiedAt).length,
    [stockAlerts]
  );

  const displayedOrders = useMemo(() => recentOrders.slice(0, 6), [recentOrders]);

  const cancelledTotal = Number(summary.cancelledOrders ?? statusCounts.Cancelled ?? 0);

  const nonCancelledOrdersCount = isAdmin
    ? Math.max(0, Number(summary.totalOrders ?? 0) - cancelledTotal)
    : Math.max(0, recentOrders.length - statusCounts.Cancelled);

  const avgOrderValue = isAdmin
    ? nonCancelledOrdersCount > 0
      ? Number(summary.totalRevenue ?? 0) / nonCancelledOrdersCount
      : 0
    : nonCancelledOrdersCount > 0
    ? recentVolume / nonCancelledOrdersCount
    : 0;

  const kpiCards = isAdmin
    ? [
        {
          key: "orders",
          label: t("dashboard.kpi.totalOrders"),
          value: summary.totalOrders ?? 0,
          meta: `${t("dashboard.kpi.pendingInRecent", { count: statusCounts.Pending })} · ${t(
            "dashboard.kpi.cancelledCount",
            { count: cancelledTotal }
          )}`,
          tone: "primary",
          Icon: FiShoppingBag,
        },
        {
          key: "revenue",
          label: t("dashboard.kpi.totalRevenue"),
          value: formatCurrency(summary.totalRevenue),
          meta: t("dashboard.kpi.revenueMeta"),
          tone: "emerald",
          Icon: FaEuroSign,
        },
        {
          key: "users",
          label: t("dashboard.kpi.totalUsers"),
          value: summary.totalUsers ?? 0,
          meta: t("dashboard.kpi.usersMeta"),
          tone: "sky",
          Icon: FiUsers,
        },
        {
          key: "lowstock",
          label: t("dashboard.kpi.lowStock"),
          value: summary.lowStockCount ?? 0,
          meta: t("dashboard.kpi.lowStockMeta", { count: catalogTotal }),
          tone: (summary.lowStockCount ?? 0) > 0 ? "rose" : "amber",
          Icon: FiAlertTriangle,
          onClick: () => navigate("/products?stock=low"),
        },
      ]
    : [
        {
          key: "recent-orders",
          label: t("dashboard.kpi.recentOrders"),
          value: recentOrders.length,
          meta: `${t("dashboard.kpi.recentOrdersMeta")} · ${t("dashboard.kpi.cancelledCount", {
            count: statusCounts.Cancelled,
          })}`,
          tone: "primary",
          Icon: FiShoppingBag,
        },
        {
          key: "recent-vol",
          label: t("dashboard.kpi.recentVolume"),
          value: formatCurrency(recentVolume),
          meta: t("dashboard.kpi.recentVolumeMeta"),
          tone: "emerald",
          Icon: FaEuroSign,
        },
        {
          key: "pending",
          label: t("dashboard.kpi.pendingOrders"),
          value: statusCounts.Pending,
          meta: t("dashboard.kpi.pendingOrdersMeta"),
          tone: "amber",
          Icon: FiClock,
        },
        {
          key: "catalog",
          label: t("dashboard.kpi.catalogParts"),
          value: catalogTotal,
          meta: t("dashboard.kpi.catalogPartsMeta"),
          tone: "sky",
          Icon: FiPackage,
        },
      ];

  const orderId = (o) => o.id ?? o.Id;
  const orderCustomerText = (o) =>
    o.customerName && o.customerName !== "-"
      ? o.customerName
      : o.customer ?? t("dashboard.customerFallback", { id: o.customerId ?? o.CustomerId ?? "?" });
  const orderStatus = (o) => o.status ?? o.Status ?? "Unknown";
  const orderTotal = (o) => o.total ?? o.Total ?? 0;
  const orderDate = (o) => {
    const raw = o.createdAt ?? o.CreatedAt;
    if (!raw) return "—";
    return new Date(raw).toLocaleDateString(locale, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      {/* Page Header */}
      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("dashboard.title")}</h1>
          <p className="adm-page-subtitle">
            {lastUpdated
              ? t("dashboard.updatedAt", {
                  time: lastUpdated.toLocaleTimeString(locale, {
                    hour: "2-digit",
                    minute: "2-digit",
                  }),
                })
              : t("dashboard.loadingSnapshot")}
          </p>
        </div>
        <div className="d-flex align-items-center gap-2 flex-wrap">
          {isAdmin && (
            <>
              <Button
                variant="outline-secondary"
                size="sm"
                className="d-inline-flex align-items-center gap-2 adm-btn-surface"
                onClick={handleExportJson}
                disabled={exportingJson}
                title={t("dashboard.exportJson.tooltip")}
              >
                {exportingJson ? (
                  <Spinner size="sm" animation="border" />
                ) : (
                  <FiDownload size={14} aria-hidden="true" />
                )}
                <span>{t("dashboard.exportJson.button")}</span>
              </Button>
              <button
                type="button"
                className="adm-sim-btn"
                onClick={handleSimulateOrder}
                disabled={simulating || loading}
                title={t("dashboard.simulate.tooltip")}
              >
                {simulating ? (
                  <Spinner size="sm" animation="border" />
                ) : (
                  <FiPlay size={13} aria-hidden="true" />
                )}
                <span>{simulating ? t("dashboard.simulate.running") : t("dashboard.simulate.button")}</span>
                <span className="adm-sim-badge">{t("dashboard.simulate.badge")}</span>
              </button>
            </>
          )}
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleRefresh}
            disabled={loading || analyticsLoading}
          >
            <FiRefreshCw
              size={14}
              className={loading || analyticsLoading ? "spin-slow" : ""}
              aria-hidden="true"
            />
            <span>{loading ? t("common.refreshing") : t("common.refresh")}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="warning" dismissible onClose={() => setError("")} className="mb-4">
          {error}
        </Alert>
      )}

      {/* KPI Cards */}
      <Row className="g-3 mb-4 adm-stagger">
        {kpiCards.map(({ key, label, value, meta, tone, Icon, onClick }) => (
          <Col key={key} xs={12} sm={6} xl={3}>
            <div
              className={`adm-kpi-card adm-kpi-${tone}${onClick ? " is-clickable" : ""}`}
              onClick={onClick}
              role={onClick ? "button" : undefined}
              tabIndex={onClick ? 0 : undefined}
              onKeyDown={
                onClick
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onClick();
                      }
                    }
                  : undefined
              }
            >
              <div className="adm-kpi-top">
                <div className="adm-kpi-label">{label}</div>
                <div className="adm-kpi-icon" aria-hidden="true">
                  <Icon />
                </div>
              </div>
              <div className="adm-kpi-value">
                {loading ? <span className="adm-skeleton" style={{ width: 92, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      {/* Operational KPIs Strip (AOV + Inventory Value) */}
      <Row className="g-3 mb-4">
        <Col xs={12} md={6}>
          <div className="adm-ops-chip">
            <div className="adm-ops-chip-icon is-indigo" aria-hidden="true">
              <FiBarChart2 size={18} />
            </div>
            <div className="adm-min-w-0 flex-grow-1">
              <div className="adm-ops-chip-label">{t("dashboard.ops.aovLabel")}</div>
              <div className="adm-ops-chip-meta">
                {t("dashboard.ops.aovMeta", { count: nonCancelledOrdersCount })}
              </div>
            </div>
            <div className="adm-ops-chip-val tabular-nums">
              {loading ? <span className="adm-skeleton" style={{ width: 88, height: 26 }} /> : formatCurrency(avgOrderValue)}
            </div>
          </div>
        </Col>
        <Col xs={12} md={6}>
          <div className="adm-ops-chip">
            <div className="adm-ops-chip-icon is-emerald" aria-hidden="true">
              <FiLayers size={18} />
            </div>
            <div className="adm-min-w-0 flex-grow-1">
              <div className="adm-ops-chip-label">{t("dashboard.ops.inventoryValueLabel")}</div>
              <div className="adm-ops-chip-meta">
                {t("dashboard.ops.inventoryValueMeta", { count: catalogTotal })}
              </div>
            </div>
            <div className="adm-ops-chip-val tabular-nums">
              {loading ? <span className="adm-skeleton" style={{ width: 100, height: 26 }} /> : formatCurrency(inventoryValue)}
            </div>
          </div>
        </Col>
      </Row>

      {/* Revenue Over Time + Top-Selling Parts (Admin) */}
      {isAdmin && (
        <Row className="g-3 mb-4">
          <Col lg={7}>
            <div className="adm-card h-100">
              <div className="adm-card-header flex-wrap">
                <div>
                  <h2 className="adm-card-title">
                    <FiTrendingUp
                      size={17}
                      style={{ color: "var(--adm-primary)" }}
                      aria-hidden="true"
                    />
                    <span>{t("dashboard.analytics.revenueOverTime")}</span>
                  </h2>
                  <div className="small text-muted mt-1">
                    {t("dashboard.analytics.revenueSubtitle")}
                  </div>
                </div>
                <div className="adm-filter-chips" role="group" aria-label="Analytics period">
                  {PERIOD_OPTIONS.map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`adm-filter-chip${analyticsDays === d ? " is-active" : ""}`}
                      onClick={() => setAnalyticsDays(d)}
                    >
                      {t("dashboard.analytics.daysLabel", { days: d })}
                    </button>
                  ))}
                </div>
              </div>
              <div className="adm-card-body">
                {analyticsLoading ? (
                  <div className="d-flex flex-column gap-3">
                    <div className="d-flex gap-3">
                      <span className="adm-skeleton" style={{ width: 120, height: 36 }} />
                      <span className="adm-skeleton" style={{ width: 80, height: 36 }} />
                    </div>
                    <span className="adm-skeleton" style={{ width: "100%", height: 220 }} />
                  </div>
                ) : (
                  <RevenueAreaChart
                    series={analytics.revenueSeries}
                    days={analyticsDays}
                    formatCurrency={formatCurrency}
                    locale={locale}
                    t={t}
                  />
                )}
              </div>
            </div>
          </Col>

          <Col lg={5}>
            <div className="adm-card h-100">
              <div className="adm-card-header">
                <div>
                  <h2 className="adm-card-title">
                    <FiAward
                      size={17}
                      style={{ color: "var(--adm-amber)" }}
                      aria-hidden="true"
                    />
                    <span>{t("dashboard.analytics.topSellingParts")}</span>
                  </h2>
                  <div className="small text-muted mt-1">
                    {t("dashboard.analytics.topSellingSubtitle", { days: analyticsDays })}
                  </div>
                </div>
                <span className="adm-pill adm-pill-neutral">
                  {t("dashboard.analytics.daysLabel", { days: analyticsDays })}
                </span>
              </div>
              <div className="adm-card-body">
                {analyticsLoading ? (
                  <div className="d-flex flex-column gap-3">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="d-flex align-items-center gap-3">
                        <span className="adm-skeleton" style={{ width: 24, height: 24, borderRadius: 6 }} />
                        <span className="adm-skeleton" style={{ width: 38, height: 38, borderRadius: 10 }} />
                        <div className="flex-grow-1">
                          <span className="adm-skeleton d-block mb-1" style={{ width: "75%", height: 14 }} />
                          <span className="adm-skeleton d-block" style={{ width: "100%", height: 6 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <TopPartsLeaderboard
                    parts={analytics.topParts}
                    days={analyticsDays}
                    formatCurrency={formatCurrency}
                    t={t}
                  />
                )}
              </div>
            </div>
          </Col>
        </Row>
      )}

      {/* Distribution Chart + Order Funnel + Quick Actions */}
      <Row className="g-3 mb-4">
        <Col lg={5}>
          <div className="adm-card h-100">
            <div className="adm-card-header flex-wrap">
              <h2 className="adm-card-title">
                <FiActivity size={17} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                <span>{t("dashboard.statusBreakdown")}</span>
              </h2>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                {isAdmin && (
                  <span className="adm-pill adm-pill-rose">
                    <span className="adm-pill-dot" />
                    {t("dashboard.cancelledTotalBadge", { count: cancelledTotal })}
                  </span>
                )}
                <span className="adm-pill adm-pill-neutral">
                  {t("dashboard.lastNOrders", { count: recentOrders.length })}
                </span>
              </div>
            </div>
            <div className="adm-card-body">
              {loading ? (
                <div className="d-flex align-items-center gap-4">
                  <span className="adm-skeleton rounded-circle" style={{ width: 168, height: 168 }} />
                  <div className="flex-grow-1 d-flex flex-column gap-3">
                    <span className="adm-skeleton" style={{ width: "100%", height: 18 }} />
                    <span className="adm-skeleton" style={{ width: "90%", height: 18 }} />
                    <span className="adm-skeleton" style={{ width: "80%", height: 18 }} />
                    <span className="adm-skeleton" style={{ width: "70%", height: 18 }} />
                  </div>
                </div>
              ) : recentOrders.length === 0 ? (
                <div className="adm-empty py-4">
                  <div className="adm-empty-icon">
                    <FiShoppingBag />
                  </div>
                  <div className="adm-empty-title">{t("dashboard.noOrderDataTitle")}</div>
                  <div className="adm-empty-desc">{t("dashboard.noOrderDataDesc")}</div>
                </div>
              ) : (
                <StatusDonutChart counts={statusCounts} total={recentOrders.length} t={t} />
              )}
            </div>
          </div>
        </Col>

        <Col lg={4}>
          <div className="adm-card h-100">
            <div className="adm-card-header">
              <div>
                <h2 className="adm-card-title">
                  <FiFilter size={16} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                  <span>{t("dashboard.funnel.title")}</span>
                </h2>
                <div className="small text-muted mt-1">{t("dashboard.funnel.subtitle")}</div>
              </div>
            </div>
            <div className="adm-card-body">
              {(() => {
                const denom = recentOrders.length || 0;
                const cancelDenom = isAdmin && summary.totalOrders > 0 ? Number(summary.totalOrders) : denom;
                const cancelVal = isAdmin && summary.totalOrders > 0 ? cancelledTotal : statusCounts.Cancelled;
                const cancelRate = cancelDenom > 0 ? (cancelVal / cancelDenom) * 100 : 0;
                const delivRate = denom > 0 ? (statusCounts.Delivered / denom) * 100 : 0;
                const stages = [
                  { key: "Pending", count: statusCounts.Pending, color: "#d97706" },
                  { key: "Processing", count: statusCounts.Processing, color: "#6366f1" },
                  { key: "Shipped", count: statusCounts.Shipped, color: "#0284c7" },
                  { key: "Delivered", count: statusCounts.Delivered, color: "#059669" },
                ];

                return (
                  <>
                    <div className="adm-funnel-grid">
                      {stages.map((st) => {
                        const pct = denom > 0 ? Math.round((st.count / denom) * 100) : 0;
                        return (
                          <div className="adm-funnel-row" key={st.key}>
                            <div className="adm-funnel-top">
                              <span className="fw-semibold">{t(`dashboard.funnel.${st.key}`)}</span>
                              <span className="small tabular-nums">
                                <strong>{pct}%</strong>{" "}
                                <span className="text-muted">
                                  ({t("dashboard.funnel.ofOrders", { count: st.count, total: denom })})
                                </span>
                              </span>
                            </div>
                            <div className="adm-funnel-track">
                              <div
                                className="adm-funnel-fill"
                                style={{ width: `${pct}%`, background: st.color }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="adm-funnel-summary">
                      <div className="adm-funnel-stat">
                        <span className="adm-funnel-stat-label">{t("dashboard.funnel.deliveredRate")}</span>
                        <span className="adm-funnel-stat-val text-success">{delivRate.toFixed(1)}%</span>
                      </div>
                      <div className="adm-funnel-stat">
                        <span className="adm-funnel-stat-label">{t("dashboard.funnel.cancellationRate")}</span>
                        <span className="adm-funnel-stat-val text-danger">{cancelRate.toFixed(1)}%</span>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </div>
        </Col>

        <Col lg={3}>
          <div className="adm-card h-100">
            <div className="adm-card-header">
              <h2 className="adm-card-title">{t("dashboard.quickActions")}</h2>
            </div>
            <div className="adm-card-body d-flex flex-column gap-2">
              <button
                type="button"
                className="adm-quick-action"
                onClick={() => navigate("/orders")}
              >
                <div
                  className="adm-quick-action-icon"
                  style={{ background: "var(--adm-primary-soft)", color: "var(--adm-primary)" }}
                >
                  <FiShoppingBag />
                </div>
                <div>
                  <div className="adm-quick-action-title">{t("dashboard.manageOrdersTitle")}</div>
                  <div className="adm-quick-action-desc">{t("dashboard.manageOrdersDesc")}</div>
                </div>
                <FiArrowRight className="adm-quick-action-arrow" />
              </button>

              <button
                type="button"
                className="adm-quick-action"
                onClick={() => navigate("/products")}
              >
                <div
                  className="adm-quick-action-icon"
                  style={{ background: "var(--adm-emerald-soft)", color: "var(--adm-emerald)" }}
                >
                  <FiPackage />
                </div>
                <div>
                  <div className="adm-quick-action-title">
                    {t("dashboard.manageProductsTitle")}
                  </div>
                  <div className="adm-quick-action-desc">
                    {t("dashboard.manageProductsDesc", { count: catalogTotal })}
                  </div>
                </div>
                <FiArrowRight className="adm-quick-action-arrow" />
              </button>

              {isAdmin && (
                <button
                  type="button"
                  className="adm-quick-action"
                  onClick={() => navigate("/users")}
                >
                  <div
                    className="adm-quick-action-icon"
                    style={{ background: "var(--adm-sky-soft)", color: "var(--adm-sky)" }}
                  >
                    <FiUsers />
                  </div>
                  <div>
                    <div className="adm-quick-action-title">{t("dashboard.manageUsersTitle")}</div>
                    <div className="adm-quick-action-desc">{t("dashboard.manageUsersDesc")}</div>
                  </div>
                  <FiArrowRight className="adm-quick-action-arrow" />
                </button>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Category Stock Value Breakdown */}
      <Row className="g-3 mb-4">
        <Col xs={12}>
          <div className="adm-card">
            <div className="adm-card-header flex-wrap">
              <div>
                <h2 className="adm-card-title">
                  <FiLayers size={17} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                  <span>{t("dashboard.ops.categoryBreakdownTitle")}</span>
                </h2>
                <div className="small text-muted mt-1">
                  {t("dashboard.ops.categoryBreakdownSubtitle")}
                </div>
              </div>
              <span className="adm-pill adm-pill-emerald tabular-nums">
                {formatCurrency(inventoryValue)}
              </span>
            </div>
            <div className="adm-card-body">
              {loading ? (
                <div className="d-flex flex-column gap-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <span key={idx} className="adm-skeleton d-block" style={{ width: "100%", height: 28 }} />
                  ))}
                </div>
              ) : categoryBreakdown.length === 0 ? (
                <div className="adm-empty py-3">
                  <div className="adm-empty-icon"><FiPackage /></div>
                  <div className="adm-empty-title">{t("dashboard.ops.noCategoryData")}</div>
                </div>
              ) : (
                <div className="adm-cat-bars">
                  {categoryBreakdown.map((cat) => {
                    const maxVal = Math.max(categoryBreakdown[0]?.value || 1, 1);
                    const pct = Math.max(3, Math.round((cat.value / maxVal) * 100));
                    return (
                      <div className="adm-cat-bar-row" key={cat.name}>
                        <div className="adm-cat-bar-top">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span className="fw-semibold">{cat.name}</span>
                            <span className="adm-pill adm-pill-neutral" style={{ padding: "1px 8px", fontSize: "0.7rem" }}>
                              {t("dashboard.ops.catSkus", { count: cat.skuCount })}
                            </span>
                            <span className="small text-muted tabular-nums">
                              {t("dashboard.ops.catUnits", { count: cat.units })}
                            </span>
                          </div>
                          <span className="fw-bold tabular-nums">{formatCurrency(cat.value)}</span>
                        </div>
                        <div className="adm-progress-track mt-1" style={{ height: 8 }}>
                          <div
                            className="adm-progress-fill"
                            style={{
                              width: `${pct}%`,
                              background: "linear-gradient(90deg, var(--adm-primary), #6366f1)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Low Stock Alerts & Quick Restock */}
      <Row className="g-3 mb-4">
        <Col xs={12}>
          <div className="adm-card">
            <div className="adm-card-header flex-wrap">
              <div>
                <h2 className="adm-card-title">
                  <FiAlertTriangle
                    size={17}
                    style={{ color: lowStockParts.length > 0 ? "var(--adm-rose)" : "var(--adm-emerald)" }}
                    aria-hidden="true"
                  />
                  <span>{t("dashboard.lowStockWidget.title")}</span>
                </h2>
                <div className="small text-muted mt-1">
                  {t("dashboard.lowStockWidget.subtitle")}
                </div>
              </div>
              <div className="d-flex align-items-center gap-2">
                <span className={`adm-pill ${lowStockParts.length > 0 ? "adm-pill-amber" : "adm-pill-emerald"}`}>
                  <span className="adm-pill-dot" />
                  {t("dashboard.lowStockWidget.countBadge", { count: lowStockParts.length })}
                </span>
                <Button
                  variant="outline-primary"
                  size="sm"
                  className="d-inline-flex align-items-center gap-1"
                  onClick={() => navigate("/products?stock=low")}
                >
                  <span>{t("dashboard.lowStockWidget.viewAllLow")}</span>
                  <FiArrowRight size={13} aria-hidden="true" />
                </Button>
              </div>
            </div>

            <div className="adm-card-body">
              {loading ? (
                <div className="d-flex flex-column gap-2">
                  {[0, 1, 2].map((idx) => (
                    <span key={idx} className="adm-skeleton d-block" style={{ width: "100%", height: 50, borderRadius: 10 }} />
                  ))}
                </div>
              ) : lowStockParts.length === 0 ? (
                <div className="adm-empty py-3">
                  <div className="adm-empty-icon" style={{ background: "var(--adm-emerald-soft)", color: "var(--adm-emerald)" }}>
                    <FiCheckCircle />
                  </div>
                  <div className="adm-empty-title">{t("dashboard.lowStockWidget.allGoodTitle")}</div>
                  <div className="adm-empty-desc">{t("dashboard.lowStockWidget.allGoodDesc")}</div>
                </div>
              ) : (
                <div className="adm-lowstock-grid">
                  {lowStockParts.slice(0, 8).map((part) => {
                    const out = part.quantityInStock <= 0;
                    const busy10 = restockingKey === `${part.id}-10`;
                    const busy25 = restockingKey === `${part.id}-25`;
                    const rowBusy = busy10 || busy25;
                    return (
                      <div className="adm-lowstock-item" key={part.id}>
                        <ProductThumb
                          src={part.imageUrl}
                          alt={part.name}
                          categoryName={part.categoryName || ""}
                          size={40}
                        />
                        <div className="adm-min-w-0 flex-grow-1">
                          <div className="fw-semibold text-truncate" style={{ fontSize: "0.86rem" }} title={part.name}>
                            {part.name}
                          </div>
                          <div className="d-flex align-items-center gap-2 mt-1 flex-wrap">
                            <span className="adm-code-chip">{part.sku}</span>
                            <span
                              className={`adm-pill ${out ? "adm-pill-rose" : "adm-pill-amber"}`}
                              style={{ padding: "1px 8px", fontSize: "0.7rem" }}
                            >
                              {out
                                ? t("dashboard.lowStockWidget.outOfStock")
                                : t("dashboard.lowStockWidget.leftCount", { count: part.quantityInStock })}
                            </span>
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="d-flex align-items-center gap-1 flex-shrink-0">
                            <button
                              type="button"
                              className="adm-restock-btn"
                              disabled={rowBusy}
                              onClick={() => handleQuickRestock(part, 10)}
                              title={`+10 ${part.name}`}
                            >
                              {busy10 ? <Spinner size="sm" animation="border" /> : "+10"}
                            </button>
                            <button
                              type="button"
                              className="adm-restock-btn is-primary"
                              disabled={rowBusy}
                              onClick={() => handleQuickRestock(part, 25)}
                              title={`+25 ${part.name}`}
                            >
                              {busy25 ? <Spinner size="sm" animation="border" /> : "+25"}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Back-in-Stock Alerts Subscribers */}
      <Row className="g-3 mb-4">
        <Col xs={12}>
          <div className="adm-card">
            <div className="adm-card-header flex-wrap">
              <div>
                <h2 className="adm-card-title">
                  <FiBell
                    size={17}
                    style={{ color: pendingAlertsCount > 0 ? "var(--adm-amber)" : "var(--adm-emerald)" }}
                    aria-hidden="true"
                  />
                  <span>{t("dashboard.stockAlerts.title")}</span>
                </h2>
                <div className="small text-muted mt-1">
                  {t("dashboard.stockAlerts.subtitle")}
                </div>
              </div>
              <span
                className={`adm-pill ${
                  pendingAlertsCount > 0 ? "adm-pill-amber" : "adm-pill-emerald"
                }`}
              >
                <span className="adm-pill-dot" />
                {t("dashboard.stockAlerts.pendingBadge", { count: pendingAlertsCount })}
              </span>
            </div>

            <div className="adm-card-body">
              {loading ? (
                <div className="d-flex flex-column gap-2">
                  {[0, 1].map((idx) => (
                    <span key={idx} className="adm-skeleton d-block" style={{ width: "100%", height: 54, borderRadius: 10 }} />
                  ))}
                </div>
              ) : groupedStockAlerts.length === 0 ? (
                <div className="adm-empty py-3">
                  <div className="adm-empty-icon" style={{ background: "var(--adm-emerald-soft)", color: "var(--adm-emerald)" }}>
                    <FiCheckCircle />
                  </div>
                  <div className="adm-empty-title">{t("dashboard.stockAlerts.emptyTitle")}</div>
                  <div className="adm-empty-desc">{t("dashboard.stockAlerts.emptyDesc")}</div>
                </div>
              ) : (
                <div className="adm-alerts-list">
                  {groupedStockAlerts.map((group) => {
                    const catalogPart = allCatalogParts.find((p) => p.id === group.partId);
                    const busyKey = `${group.partId}-10`;
                    const isBusy = restockingKey === busyKey;
                    return (
                      <div className="adm-alert-group-row" key={group.partId}>
                        <div className="adm-min-w-0 flex-grow-1">
                          <div className="d-flex align-items-center gap-2 flex-wrap">
                            <span className="fw-semibold" style={{ fontSize: "0.9rem" }}>
                              {group.partName}
                            </span>
                            {group.partSku && <span className="adm-code-chip">{group.partSku}</span>}
                            <span className="adm-pill adm-pill-rose" style={{ padding: "1px 8px", fontSize: "0.7rem" }}>
                              {t("dashboard.lowStockWidget.leftCount", { count: group.quantityInStock })}
                            </span>
                            <span className="adm-pill adm-pill-amber" style={{ padding: "1px 8px", fontSize: "0.7rem" }}>
                              {t("dashboard.stockAlerts.waitlistCount", { count: group.subscribers.length })}
                            </span>
                          </div>
                          <div className="adm-alert-emails mt-2">
                            {group.subscribers.map((sub) => (
                              <span key={sub.id} className="adm-alert-email-chip" title={sub.createdAt ? new Date(sub.createdAt).toLocaleString(locale) : undefined}>
                                {sub.email}
                              </span>
                            ))}
                          </div>
                        </div>

                        {isAdmin && catalogPart && (
                          <button
                            type="button"
                            className="adm-restock-btn is-primary flex-shrink-0"
                            disabled={isBusy}
                            onClick={() => handleQuickRestock(catalogPart, 10)}
                          >
                            {isBusy ? (
                              <Spinner size="sm" animation="border" />
                            ) : (
                              t("dashboard.stockAlerts.restockNotify")
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Newsletter Subscribers Card */}
      <Row className="g-3 mb-4">
        <Col xs={12}>
          <div className="adm-card">
            <div className="adm-card-header flex-wrap">
              <div>
                <h2 className="adm-card-title">
                  <FiMail size={17} style={{ color: "var(--adm-sky)" }} aria-hidden="true" />
                  <span>{t("dashboard.newsletter.title")}</span>
                </h2>
                <div className="small text-muted mt-1">
                  {t("dashboard.newsletter.subtitle")}
                </div>
              </div>
              <div className="d-flex align-items-center gap-2 flex-wrap">
                <span className="adm-pill adm-pill-sky tabular-nums">
                  <span className="adm-pill-dot" />
                  {t("dashboard.newsletter.countBadge", { count: newsletter.count })}
                </span>
                <Button
                  variant="outline-secondary"
                  size="sm"
                  className="d-inline-flex align-items-center gap-2 adm-btn-surface"
                  onClick={handleExportNewsletterCsv}
                  disabled={loading || newsletter.items.length === 0}
                >
                  <FiDownload size={13} aria-hidden="true" />
                  <span>{t("common.exportCsv")}</span>
                </Button>
              </div>
            </div>

            <div className="adm-card-body">
              {loading ? (
                <div className="d-flex flex-column gap-2">
                  {[0, 1, 2].map((idx) => (
                    <span key={idx} className="adm-skeleton d-block" style={{ width: "100%", height: 34 }} />
                  ))}
                </div>
              ) : newsletter.items.length === 0 ? (
                <div className="adm-empty py-3">
                  <div className="adm-empty-icon">
                    <FiMail />
                  </div>
                  <div className="adm-empty-title">{t("dashboard.newsletter.emptyTitle")}</div>
                  <div className="adm-empty-desc">{t("dashboard.newsletter.emptyDesc")}</div>
                </div>
              ) : (
                <div className="adm-newsletter-grid">
                  {newsletter.items.slice(0, 6).map((sub, idx) => (
                    <div className="adm-newsletter-row" key={sub.id ?? `${sub.email}-${idx}`}>
                      <span className="fw-medium text-truncate" style={{ fontSize: "0.85rem" }} title={sub.email}>
                        {sub.email}
                      </span>
                      <span className="small text-muted text-nowrap tabular-nums">
                        {sub.subscribedAt
                          ? new Date(sub.subscribedAt).toLocaleDateString(locale, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </Col>
      </Row>

      {/* Recent Orders + Admin Activity Logs */}
      <Row className="g-3">
        <Col xl={isAdmin ? 7 : 12}>
          <div className="adm-card h-100">
            <div className="adm-card-header">
              <h2 className="adm-card-title">
                <FiShoppingBag size={16} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                <span>{t("dashboard.recentOrdersTitle")}</span>
              </h2>
              <Button
                variant="outline-primary"
                size="sm"
                className="d-inline-flex align-items-center gap-1"
                onClick={() => navigate("/orders")}
              >
                <span>{t("common.viewAll")}</span>
                <FiArrowRight size={14} aria-hidden="true" />
              </Button>
            </div>

            <div className="table-responsive">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>{t("dashboard.colOrder")}</th>
                    <th>{t("dashboard.colCustomer")}</th>
                    <th>{t("dashboard.colStatus")}</th>
                    <th className="text-end">{t("dashboard.colTotal")}</th>
                    <th>{t("dashboard.colDate")}</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    Array.from({ length: 5 }).map((_, i) => (
                      <tr key={i}>
                        <td><span className="adm-skeleton" style={{ width: 52, height: 16 }} /></td>
                        <td><span className="adm-skeleton" style={{ width: 120, height: 16 }} /></td>
                        <td><span className="adm-skeleton" style={{ width: 76, height: 22, borderRadius: 999 }} /></td>
                        <td className="text-end"><span className="adm-skeleton" style={{ width: 64, height: 16 }} /></td>
                        <td><span className="adm-skeleton" style={{ width: 100, height: 16 }} /></td>
                      </tr>
                    ))
                  ) : displayedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={5}>
                        <div className="adm-empty py-4">
                          <div className="adm-empty-icon">
                            <FiShoppingBag />
                          </div>
                          <div className="adm-empty-title">{t("dashboard.noRecentOrdersTitle")}</div>
                          <div className="adm-empty-desc">{t("dashboard.noRecentOrdersDesc")}</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    displayedOrders.map((o) => {
                      const st = orderStatus(o);
                      return (
                        <tr
                          key={orderId(o)}
                          className="adm-row-clickable"
                          onClick={() => navigate("/orders")}
                        >
                          <td>
                            <span className="adm-code-chip">#{orderId(o)}</span>
                          </td>
                          <td className="fw-medium">{orderCustomerText(o)}</td>
                          <td>
                            <span className={getStatusClass(st)}>
                              <span className="adm-pill-dot" />
                              {formatStatusLabel(st, t)}
                            </span>
                          </td>
                          <td className="text-end fw-semibold tabular-nums">
                            {formatCurrency(orderTotal(o))}
                          </td>
                          <td className="text-muted small text-nowrap">{orderDate(o)}</td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Col>

        {isAdmin && (
          <Col xl={5}>
            <div className="adm-card h-100">
              <div className="adm-card-header">
                <h2 className="adm-card-title">
                  <FiClock size={16} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                  <span>{t("dashboard.adminActivity")}</span>
                </h2>
                <span className="adm-pill adm-pill-neutral">
                  {t("dashboard.latestLogs", { count: adminLogs.length })}
                </span>
              </div>
              <div className="adm-card-body py-2">
                {loading ? (
                  <div className="d-flex flex-column gap-3 py-2">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="d-flex gap-3 align-items-center">
                        <span className="adm-skeleton" style={{ width: 30, height: 30, borderRadius: 9 }} />
                        <div className="flex-grow-1">
                          <div className="adm-skeleton mb-1" style={{ width: "85%", height: 14 }} />
                          <div className="adm-skeleton" style={{ width: "55%", height: 11 }} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : adminLogs.length === 0 ? (
                  <div className="adm-empty py-4">
                    <div className="adm-empty-icon">
                      <FiActivity />
                    </div>
                    <div className="adm-empty-title">{t("dashboard.noActivityTitle")}</div>
                    <div className="adm-empty-desc">{t("dashboard.noActivityDesc")}</div>
                  </div>
                ) : (
                  <div className="adm-timeline">
                    {adminLogs.map((log, idx) => {
                      const action = log.action ?? log.message ?? log.Message ?? "—";
                      const userEmail =
                        log.userEmail ??
                        log.user ??
                        log.performedBy ??
                        log.PerformedBy ??
                        t("common.system");
                      const ts = log.timestamp ?? log.Timestamp ?? log.occurredAt ?? log.OccurredAt;
                      const key = log.id ?? log.Id ?? `${ts}-${idx}`;
                      const { Icon, bg, color } = getLogStyle(action);

                      return (
                        <div className="adm-timeline-item" key={key}>
                          <div
                            className="adm-timeline-icon"
                            style={{ background: bg, color }}
                            aria-hidden="true"
                          >
                            <Icon />
                          </div>
                          <div className="adm-timeline-content">
                            <div className="adm-timeline-action">{action}</div>
                            <div className="adm-timeline-meta">
                              <span className="fw-medium">{userEmail}</span>
                              <span>·</span>
                              <span>
                                {ts
                                  ? new Date(ts).toLocaleString(locale, {
                                      month: "short",
                                      day: "numeric",
                                      hour: "2-digit",
                                      minute: "2-digit",
                                    })
                                  : "—"}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </Col>
        )}
      </Row>
    </div>
  );
}
