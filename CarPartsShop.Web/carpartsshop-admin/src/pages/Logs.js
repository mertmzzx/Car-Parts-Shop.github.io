import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Form, InputGroup, Alert } from "react-bootstrap";
import {
  FiFileText,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiDownload,
  FiList,
  FiClock,
  FiUsers,
  FiActivity,
  FiCalendar,
  FiTrash2,
  FiAlertTriangle,
  FiLock,
  FiShield,
  FiPackage,
  FiCheckCircle,
  FiTruck,
  FiShoppingBag,
  FiTag,
  FiLayers,
  FiMessageSquare,
  FiEdit3,
} from "react-icons/fi";
import http from "../api/http";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ToastBar, { useToasts } from "../components/ToastBar";

const ACTION_FILTERS = ["All", "Order", "Part", "User", "Promo", "Bundle", "Review"];

function readApiError(err) {
  const r = err?.response;
  if (!r) return err?.message || "Network error";
  if (typeof r.data === "string") return r.data;
  if (r.data?.detail) return r.data.detail;
  if (r.data?.message) return r.data.message;
  if (r.data?.title) return r.data.title;
  try {
    return JSON.stringify(r.data);
  } catch {
    return `HTTP ${r.status}`;
  }
}

function mapLog(log, idx) {
  const ts = log.timestamp ?? log.Timestamp ?? log.occurredAt ?? log.OccurredAt ?? log.createdAt ?? null;
  const action = log.action ?? log.Action ?? log.message ?? log.Message ?? "—";
  const userEmail = log.userEmail ?? log.UserEmail ?? log.user ?? log.performedBy ?? log.PerformedBy ?? "System";
  const details = log.details ?? log.Details ?? "";
  return {
    id: log.id ?? log.Id ?? `${ts || "log"}-${idx}`,
    action: String(action),
    details: String(details || ""),
    userEmail: String(userEmail),
    timestamp: ts,
  };
}

function detectCategory(action = "") {
  const a = action.toLowerCase();
  if (a.includes("bundle")) return "Bundle";
  if (a.includes("promo") || a.includes("coupon")) return "Promo";
  if (a.includes("review")) return "Review";
  if (a.includes("order") || a.includes("shipped") || a.includes("delivered") || a.includes("cancel")) return "Order";
  if (a.includes("part") || a.includes("product") || a.includes("stock")) return "Part";
  if (a.includes("user") || a.includes("role") || a.includes("lock")) return "User";
  return "System";
}

function getLogStyle(action = "") {
  const a = action.toLowerCase();
  if (a.includes("delete")) return { Icon: FiTrash2, bg: "var(--adm-rose-soft)", color: "var(--adm-rose)" };
  if (a.includes("cancel")) return { Icon: FiAlertTriangle, bg: "var(--adm-rose-soft)", color: "var(--adm-rose)" };
  if (a.includes("lock")) return { Icon: FiLock, bg: "var(--adm-amber-soft)", color: "var(--adm-amber)" };
  if (a.includes("role")) return { Icon: FiShield, bg: "var(--adm-primary-soft)", color: "var(--adm-primary)" };
  if (a.includes("bundle")) return { Icon: FiLayers, bg: "var(--adm-primary-soft)", color: "var(--adm-primary)" };
  if (a.includes("promo")) return { Icon: FiTag, bg: "var(--adm-amber-soft)", color: "var(--adm-amber)" };
  if (a.includes("review")) return { Icon: FiMessageSquare, bg: "var(--adm-sky-soft)", color: "var(--adm-sky)" };
  if (a.includes("product") || a.includes("part") || a.includes("stock"))
    return { Icon: FiPackage, bg: "var(--adm-emerald-soft)", color: "var(--adm-emerald)" };
  if (a.includes("delivered")) return { Icon: FiCheckCircle, bg: "var(--adm-emerald-soft)", color: "var(--adm-emerald)" };
  if (a.includes("shipped")) return { Icon: FiTruck, bg: "var(--adm-sky-soft)", color: "var(--adm-sky)" };
  if (a.includes("order")) return { Icon: FiShoppingBag, bg: "var(--adm-sky-soft)", color: "var(--adm-sky)" };
  return { Icon: FiEdit3, bg: "var(--adm-surface-hover)", color: "var(--adm-text-secondary)" };
}

export default function Logs() {
  const { t, locale } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [actionFilter, setActionFilter] = useState("All");
  const [viewMode, setViewMode] = useState("table"); // "table" | "timeline"

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 320);
    return () => clearTimeout(timer);
  }, [search]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/logs", {
        params: {
          take: 200,
          q: debouncedSearch || undefined,
          action: actionFilter !== "All" ? actionFilter : undefined,
        },
      });
      const items = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
        ? res.data.items
        : [];
      setLogs(items.map(mapLog));
    } catch (err) {
      setError(t("logs.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, actionFilter, t]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  // Client-side backup filter in case backend ignores q/action params
  const displayedLogs = useMemo(() => {
    const q = debouncedSearch.toLowerCase();
    return logs.filter((log) => {
      if (actionFilter !== "All") {
        const matchesAction =
          log.action.toLowerCase().includes(actionFilter.toLowerCase()) ||
          detectCategory(log.action).toLowerCase() === actionFilter.toLowerCase();
        if (!matchesAction) return false;
      }
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.userEmail.toLowerCase().includes(q)
      );
    });
  }, [logs, debouncedSearch, actionFilter]);

  const stats = useMemo(() => {
    const actors = new Set(logs.map((l) => l.userEmail.toLowerCase()));
    const todayStr = new Date().toISOString().slice(0, 10);
    const todayCount = logs.filter((l) => l.timestamp && String(l.timestamp).slice(0, 10) === todayStr).length;
    return {
      total: logs.length,
      actors: actors.size,
      today: todayCount,
      showing: displayedLogs.length,
    };
  }, [logs, displayedLogs.length]);

  const handleExportCsv = () => {
    if (!displayedLogs.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("common.id") },
      { key: "action", label: t("logs.colAction"), format: (v) => detectCategory(v) },
      { key: "action", label: t("logs.colEvent") },
      { key: "details", label: t("logs.colDetails") },
      { key: "userEmail", label: t("logs.colActor") },
      { key: "timestamp", label: t("logs.colTimestamp") },
    ];
    downloadCsv(`audit-logs-${new Date().toISOString().slice(0, 10)}.csv`, columns, displayedLogs);
    notify(t("common.exportedCsv", { count: displayedLogs.length }), "success");
  };

  const kpiCards = [
    { key: "total", label: t("logs.kpiTotal"), value: stats.total, meta: t("logs.kpiTotalMeta"), tone: "primary", Icon: FiFileText },
    { key: "actors", label: t("logs.kpiActors"), value: stats.actors, meta: t("logs.kpiActorsMeta"), tone: "sky", Icon: FiUsers },
    { key: "today", label: t("logs.kpiToday"), value: stats.today, meta: t("logs.kpiTodayMeta"), tone: "emerald", Icon: FiCalendar },
    { key: "showing", label: t("logs.kpiFiltered"), value: stats.showing, meta: t("logs.kpiFilteredMeta"), tone: "amber", Icon: FiActivity },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("logs.title")}</h1>
          <p className="adm-page-subtitle">{t("logs.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <div className="adm-view-toggle" role="group" aria-label={t("logs.viewToggleAria")}>
            <button
              type="button"
              className={`adm-view-btn${viewMode === "table" ? " is-active" : ""}`}
              onClick={() => setViewMode("table")}
              title={t("logs.tableView")}
              aria-pressed={viewMode === "table"}
            >
              <FiList size={14} aria-hidden="true" />
              <span>{t("logs.tableView")}</span>
            </button>
            <button
              type="button"
              className={`adm-view-btn${viewMode === "timeline" ? " is-active" : ""}`}
              onClick={() => setViewMode("timeline")}
              title={t("logs.timelineView")}
              aria-pressed={viewMode === "timeline"}
            >
              <FiClock size={14} aria-hidden="true" />
              <span>{t("logs.timelineView")}</span>
            </button>
          </div>

          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || displayedLogs.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadLogs}
            disabled={loading}
          >
            <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
            <span>{t("common.refresh")}</span>
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="danger" dismissible onClose={() => setError("")} className="mb-3">
          {error}
        </Alert>
      )}

      {/* KPI Row */}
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
                {loading ? <span className="adm-skeleton" style={{ width: 72, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("logs.filterAria")}>
            {ACTION_FILTERS.map((cat) => (
              <button
                key={cat}
                type="button"
                className={`adm-filter-chip${actionFilter === cat ? " is-active" : ""}`}
                onClick={() => setActionFilter(cat)}
              >
                {t(`logs.categories.${cat}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("logs.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("logs.searchAria")}
            />
            {search && (
              <Button
                variant="outline-secondary"
                onClick={() => setSearch("")}
                aria-label={t("common.clearSearch")}
              >
                <FiX size={15} />
              </Button>
            )}
          </InputGroup>
        </div>

        {/* Content */}
        {loading ? (
          <div className="p-4 d-flex flex-column gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="adm-skeleton d-block" style={{ width: "100%", height: 38 }} />
            ))}
          </div>
        ) : displayedLogs.length === 0 ? (
          <div className="adm-empty">
            <div className="adm-empty-icon"><FiFileText /></div>
            <div className="adm-empty-title">{t("logs.noLogsTitle")}</div>
            <div className="adm-empty-desc">
              {debouncedSearch || actionFilter !== "All"
                ? t("logs.noLogsFilterDesc")
                : t("logs.noLogsEmptyDesc")}
            </div>
          </div>
        ) : viewMode === "table" ? (
          <div className="table-responsive">
            <table className="adm-table">
              <thead>
                <tr>
                  <th style={{ width: 130 }}>{t("logs.colAction")}</th>
                  <th style={{ minWidth: 260 }}>{t("logs.colEvent")}</th>
                  <th>{t("logs.colActor")}</th>
                  <th className="text-nowrap">{t("logs.colTimestamp")}</th>
                </tr>
              </thead>
              <tbody>
                {displayedLogs.map((log) => {
                  const category = detectCategory(log.action);
                  const { Icon, bg, color } = getLogStyle(log.action);
                  return (
                    <tr key={log.id}>
                      <td>
                        <span
                          className="adm-pill"
                          style={{ background: bg, color, borderColor: "transparent" }}
                        >
                          <Icon size={12} aria-hidden="true" />
                          {t(`logs.categories.${category}`) || category}
                        </span>
                      </td>
                      <td>
                        <div className="fw-medium" style={{ fontSize: "0.86rem" }}>
                          {log.action}
                        </div>
                        {log.details && (
                          <div className="small text-muted mt-1">{log.details}</div>
                        )}
                      </td>
                      <td>
                        <span className="adm-code-chip">{log.userEmail}</span>
                      </td>
                      <td className="small text-muted text-nowrap tabular-nums">
                        {log.timestamp
                          ? new Date(log.timestamp).toLocaleString(locale, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                              second: "2-digit",
                            })
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="adm-card-body">
            <div className="adm-timeline">
              {displayedLogs.map((log) => {
                const { Icon, bg, color } = getLogStyle(log.action);
                const category = detectCategory(log.action);
                return (
                  <div className="adm-timeline-item" key={log.id}>
                    <div
                      className="adm-timeline-icon"
                      style={{ background: bg, color }}
                      aria-hidden="true"
                    >
                      <Icon />
                    </div>
                    <div className="adm-timeline-content">
                      <div className="d-flex align-items-center gap-2 flex-wrap">
                        <span className="adm-timeline-action">{log.action}</span>
                        <span
                          className="adm-pill adm-pill-neutral"
                          style={{ padding: "1px 7px", fontSize: "0.68rem" }}
                        >
                          {t(`logs.categories.${category}`) || category}
                        </span>
                      </div>
                      {log.details && (
                        <div className="small text-muted mt-1">{log.details}</div>
                      )}
                      <div className="adm-timeline-meta mt-1">
                        <span className="fw-medium">{log.userEmail}</span>
                        <span>·</span>
                        <span>
                          {log.timestamp
                            ? new Date(log.timestamp).toLocaleString(locale, {
                                year: "numeric",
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
          </div>
        )}

        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{displayedLogs.length}</strong>{" "}
            {t("common.of")} <strong>{logs.length}</strong> {t("logs.showingSummary")}
          </small>
        </div>
      </div>
    </div>
  );
}
