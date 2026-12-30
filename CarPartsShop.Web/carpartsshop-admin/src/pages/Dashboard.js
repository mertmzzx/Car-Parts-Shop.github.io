import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Alert } from "react-bootstrap";
import { useNavigate } from "react-router-dom";
import {
  FiShoppingBag,
  FiUsers,
  FiDollarSign,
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
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";

const STATUS_META = [
  { key: "Pending", label: "Pending", color: "#d97706" },
  { key: "Shipped", label: "Shipped", color: "#0284c7" },
  { key: "Delivered", label: "Delivered", color: "#059669" },
  { key: "Cancelled", label: "Cancelled", color: "#e11d48" },
];

function formatMoney(n) {
  const num = Number(n || 0);
  return num.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function getStatusClass(status) {
  const k = String(status || "").toLowerCase();
  if (k === "pending") return "adm-pill adm-pill-pending";
  if (k === "shipped") return "adm-pill adm-pill-shipped";
  if (k === "delivered") return "adm-pill adm-pill-delivered";
  if (k === "cancelled" || k === "canceled") return "adm-pill adm-pill-cancelled";
  return "adm-pill adm-pill-neutral";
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

function StatusDonutChart({ counts, total }) {
  const size = 168;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;

  let offset = 0;
  const segments = STATUS_META.map((meta) => {
    const val = counts[meta.key] || 0;
    const pct = total > 0 ? val / total : 0;
    const dash = pct * circumference;
    const seg = { ...meta, val, pct, dash, offset };
    offset += dash;
    return seg;
  });

  return (
    <div className="adm-donut-wrap">
      <div className="adm-donut-svg-box">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label="Orders by status chart">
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
                    style={{ transition: "stroke-dasharray 0.55s ease, stroke-dashoffset 0.55s ease" }}
                  />
                ) : null
              )}
          </g>
        </svg>
        <div className="adm-donut-center">
          <span className="adm-donut-total">{total}</span>
          <span className="adm-donut-label">Orders</span>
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

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [summary, setSummary] = useState({
    totalOrders: 0,
    totalUsers: 0,
    totalRevenue: 0,
    lowStockCount: 0,
  });
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [recentOrders, setRecentOrders] = useState([]);
  const [adminLogs, setAdminLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    const failed = [];

    const tasks = [
      http
        .get("/api/orders/recent", { params: { limit: 25 } })
        .then((res) => setRecentOrders(Array.isArray(res.data) ? res.data : []))
        .catch(() => failed.push("recent orders")),
      http
        .get("/api/parts", { params: { page: 1, pageSize: 1 } })
        .then((res) => {
          const t = Number(res.headers?.["x-total-count"] ?? res.data?.total ?? 0);
          setCatalogTotal(Number.isFinite(t) ? t : 0);
        })
        .catch(() => failed.push("catalog count")),
    ];

    if (isAdmin) {
      tasks.push(
        http
          .get("/api/admin/stats")
          .then((res) => setSummary((prev) => ({ ...prev, ...(res.data || {}) })))
          .catch(() => failed.push("stats")),
        http
          .get("/api/admin/logs", { params: { take: 10 } })
          .then((res) => setAdminLogs(Array.isArray(res.data) ? res.data : []))
          .catch(() => failed.push("activity logs"))
      );
    }

    await Promise.all(tasks);

    if (failed.length) {
      setError(`Could not load: ${failed.join(", ")}. Please try refreshing.`);
    }
    setLastUpdated(new Date());
    setLoading(false);
  }, [isAdmin]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const statusCounts = useMemo(() => {
    const counts = { Pending: 0, Shipped: 0, Delivered: 0, Cancelled: 0 };
    for (const o of recentOrders) {
      const s = String(o.status ?? o.Status ?? "");
      if (s === "Pending") counts.Pending += 1;
      else if (s === "Shipped") counts.Shipped += 1;
      else if (s === "Delivered") counts.Delivered += 1;
      else if (s === "Cancelled" || s === "Canceled") counts.Cancelled += 1;
    }
    return counts;
  }, [recentOrders]);

  const recentVolume = useMemo(
    () => recentOrders.reduce((acc, o) => acc + Number(o.total ?? o.Total ?? 0), 0),
    [recentOrders]
  );

  const displayedOrders = useMemo(() => recentOrders.slice(0, 6), [recentOrders]);

  const kpiCards = isAdmin
    ? [
        {
          key: "orders",
          label: "Total Orders",
          value: summary.totalOrders ?? 0,
          meta: `${statusCounts.Pending} pending in recent`,
          tone: "primary",
          Icon: FiShoppingBag,
        },
        {
          key: "revenue",
          label: "Total Revenue",
          value: `$${formatMoney(summary.totalRevenue)}`,
          meta: "Cumulative order value",
          tone: "emerald",
          Icon: FiDollarSign,
        },
        {
          key: "users",
          label: "Total Users",
          value: summary.totalUsers ?? 0,
          meta: "Registered accounts",
          tone: "sky",
          Icon: FiUsers,
        },
        {
          key: "lowstock",
          label: "Low Stock Parts",
          value: summary.lowStockCount ?? 0,
          meta: `Out of ${catalogTotal} catalog parts`,
          tone: (summary.lowStockCount ?? 0) > 0 ? "rose" : "amber",
          Icon: FiAlertTriangle,
        },
      ]
    : [
        {
          key: "recent-orders",
          label: "Recent Orders",
          value: recentOrders.length,
          meta: "Latest 25 order window",
          tone: "primary",
          Icon: FiShoppingBag,
        },
        {
          key: "recent-vol",
          label: "Recent Volume",
          value: `$${formatMoney(recentVolume)}`,
          meta: "Across latest orders",
          tone: "emerald",
          Icon: FiDollarSign,
        },
        {
          key: "pending",
          label: "Pending Orders",
          value: statusCounts.Pending,
          meta: "Awaiting fulfillment",
          tone: "amber",
          Icon: FiClock,
        },
        {
          key: "catalog",
          label: "Catalog Parts",
          value: catalogTotal,
          meta: "Active inventory SKUs",
          tone: "sky",
          Icon: FiPackage,
        },
      ];

  const orderId = (o) => o.id ?? o.Id;
  const orderCustomerText = (o) =>
    o.customerName && o.customerName !== "-"
      ? o.customerName
      : o.customer ?? `Customer #${o.customerId ?? o.CustomerId ?? "?"}`;
  const orderStatus = (o) => o.status ?? o.Status ?? "Unknown";
  const orderTotal = (o) => o.total ?? o.Total ?? 0;
  const orderDate = (o) => {
    const raw = o.createdAt ?? o.CreatedAt;
    if (!raw) return "—";
    return new Date(raw).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="adm-page-enter">
      {/* Page Header */}
      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">Executive Overview</h1>
          <p className="adm-page-subtitle">
            {lastUpdated
              ? `Live store snapshot · Updated ${lastUpdated.toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}`
              : "Loading live store metrics…"}
          </p>
        </div>
        <Button
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-2 bg-white"
          onClick={loadDashboard}
          disabled={loading}
        >
          <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
          <span>{loading ? "Refreshing…" : "Refresh"}</span>
        </Button>
      </div>

      {error && (
        <Alert variant="warning" dismissible onClose={() => setError("")} className="mb-4">
          {error}
        </Alert>
      )}

      {/* KPI Cards */}
      <Row className="g-3 mb-4 adm-stagger">
        {kpiCards.map(({ key, label, value, meta, tone, Icon }) => (
          <Col key={key} xs={12} sm={6} xl={3}>
            <div className={`adm-kpi-card adm-kpi-${tone}`}>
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

      {/* Distribution Chart + Quick Actions */}
      <Row className="g-3 mb-4">
        <Col lg={7}>
          <div className="adm-card h-100">
            <div className="adm-card-header">
              <h2 className="adm-card-title">
                <FiActivity size={17} style={{ color: "var(--adm-primary)" }} aria-hidden="true" />
                <span>Order Status Breakdown</span>
              </h2>
              <span className="adm-pill adm-pill-neutral">
                Last {recentOrders.length} orders
              </span>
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
                  <div className="adm-empty-icon"><FiShoppingBag /></div>
                  <div className="adm-empty-title">No order data yet</div>
                  <div className="adm-empty-desc">
                    Status distribution will appear automatically as orders are placed.
                  </div>
                </div>
              ) : (
                <StatusDonutChart counts={statusCounts} total={recentOrders.length} />
              )}
            </div>
          </div>
        </Col>

        <Col lg={5}>
          <div className="adm-card h-100">
            <div className="adm-card-header">
              <h2 className="adm-card-title">Quick Actions</h2>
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
                  <div className="adm-quick-action-title">Manage Orders</div>
                  <div className="adm-quick-action-desc">Review status, details & fulfillment</div>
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
                  <div className="adm-quick-action-title">Manage Products</div>
                  <div className="adm-quick-action-desc">
                    {catalogTotal} parts · Stock & pricing updates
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
                    <div className="adm-quick-action-title">Manage Users</div>
                    <div className="adm-quick-action-desc">
                      Roles, access control & account status
                    </div>
                  </div>
                  <FiArrowRight className="adm-quick-action-arrow" />
                </button>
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
                <span>Recent Orders</span>
              </h2>
              <Button
                variant="outline-primary"
                size="sm"
                className="d-inline-flex align-items-center gap-1"
                onClick={() => navigate("/orders")}
              >
                <span>View all</span>
                <FiArrowRight size={14} aria-hidden="true" />
              </Button>
            </div>

            <div className="table-responsive">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Status</th>
                    <th className="text-end">Total</th>
                    <th>Date</th>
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
                          <div className="adm-empty-icon"><FiShoppingBag /></div>
                          <div className="adm-empty-title">No recent orders</div>
                          <div className="adm-empty-desc">New customer orders will appear here.</div>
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
                              {st}
                            </span>
                          </td>
                          <td className="text-end fw-semibold tabular-nums">
                            ${formatMoney(orderTotal(o))}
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
                  <span>Admin Activity</span>
                </h2>
                <span className="adm-pill adm-pill-neutral">Latest {adminLogs.length}</span>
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
                    <div className="adm-empty-icon"><FiActivity /></div>
                    <div className="adm-empty-title">No admin activity</div>
                    <div className="adm-empty-desc">
                      Changes to orders, products, and users will be logged here.
                    </div>
                  </div>
                ) : (
                  <div className="adm-timeline">
                    {adminLogs.map((log, idx) => {
                      const action = log.action ?? log.message ?? log.Message ?? "—";
                      const userEmail =
                        log.userEmail ?? log.user ?? log.performedBy ?? log.PerformedBy ?? "System";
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
                                  ? new Date(ts).toLocaleString(undefined, {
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
