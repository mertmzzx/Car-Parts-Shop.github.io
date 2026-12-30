import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Form, InputGroup, Alert } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  FiMessageSquare,
  FiStar,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiTrash2,
  FiCheckCircle,
  FiAlertTriangle,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

const STAR_FILTERS = ["All", 5, 4, 3, 2, 1];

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

function mapReview(r) {
  return {
    id: r.id ?? r.Id,
    partId: r.partId ?? r.PartId,
    partName: r.partName ?? r.PartName ?? "—",
    partSku: r.partSku ?? r.PartSku ?? "",
    authorName: r.authorName ?? r.AuthorName ?? "Anonymous",
    rating: Number(r.rating ?? r.Rating ?? 0),
    title: r.title ?? r.Title ?? "",
    comment: r.comment ?? r.Comment ?? "",
    verifiedPurchase: Boolean(r.verifiedPurchase ?? r.VerifiedPurchase),
    createdAt: r.createdAt ?? r.CreatedAt ?? null,
  };
}

function StarRatingDisplay({ rating }) {
  const rounded = Math.round(Number(rating || 0));
  return (
    <span className="adm-stars" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <FiStar
          key={n}
          size={13}
          className={n <= rounded ? "is-filled" : "is-empty"}
          aria-hidden="true"
        />
      ))}
      <span className="adm-stars-num">{Number(rating || 0).toFixed(1)}</span>
    </span>
  );
}

export default function Reviews() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");

  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [starFilter, setStarFilter] = useState("All");
  const [search, setSearch] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/reviews", { params: { take: 100 } });
      const items = Array.isArray(res.data)
        ? res.data
        : Array.isArray(res.data?.items)
        ? res.data.items
        : [];
      setReviews(items.map(mapReview));
    } catch (err) {
      setError(t("reviews.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const stats = useMemo(() => {
    const total = reviews.length;
    if (total === 0) {
      return { total: 0, average: 0, verified: 0, verifiedPct: 0, lowRatings: 0 };
    }
    const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
    const verified = reviews.filter((r) => r.verifiedPurchase).length;
    const lowRatings = reviews.filter((r) => r.rating > 0 && r.rating <= 2).length;
    return {
      total,
      average: sum / total,
      verified,
      verifiedPct: Math.round((verified / total) * 100),
      lowRatings,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((r) => {
      if (starFilter !== "All" && Math.round(r.rating) !== starFilter) return false;
      if (!q) return true;
      return (
        r.partName.toLowerCase().includes(q) ||
        r.partSku.toLowerCase().includes(q) ||
        r.authorName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.comment.toLowerCase().includes(q)
      );
    });
  }, [reviews, starFilter, search]);

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/parts/${deleteTarget.partId}/reviews/${deleteTarget.id}`);
      setReviews((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      notify(t("reviews.deletedSuccess"), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("reviews.deleteFailed", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const kpiCards = [
    {
      key: "total",
      label: t("reviews.kpiTotal"),
      value: stats.total,
      meta: t("reviews.kpiTotalMeta"),
      tone: "primary",
      Icon: FiMessageSquare,
    },
    {
      key: "avg",
      label: t("reviews.kpiAverage"),
      value: stats.total > 0 ? `${stats.average.toFixed(2)} ★` : "—",
      meta: t("reviews.kpiAverageMeta"),
      tone: "amber",
      Icon: FiStar,
    },
    {
      key: "verified",
      label: t("reviews.kpiVerified"),
      value: stats.verified,
      meta: t("reviews.kpiVerifiedMeta", { pct: stats.verifiedPct }),
      tone: "emerald",
      Icon: FiCheckCircle,
    },
    {
      key: "low",
      label: t("reviews.kpiLowRatings"),
      value: stats.lowRatings,
      meta: t("reviews.kpiLowRatingsMeta"),
      tone: stats.lowRatings > 0 ? "rose" : "sky",
      Icon: FiAlertTriangle,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("reviews.title")}</h1>
          <p className="adm-page-subtitle">{t("reviews.subtitle")}</p>
        </div>

        <Button
          variant="outline-secondary"
          size="sm"
          className="d-inline-flex align-items-center gap-2 adm-btn-surface"
          onClick={loadReviews}
          disabled={loading}
        >
          <FiRefreshCw size={14} className={loading ? "spin-slow" : ""} aria-hidden="true" />
          <span>{t("common.refresh")}</span>
        </Button>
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
                {loading ? <span className="adm-skeleton" style={{ width: 84, height: 30 }} /> : value}
              </div>
              <div className="adm-kpi-meta">{meta}</div>
            </div>
          </Col>
        ))}
      </Row>

      <div className="adm-card">
        {/* Toolbar */}
        <div className="adm-toolbar">
          <div className="adm-filter-chips" role="group" aria-label={t("reviews.filterStarAria")}>
            {STAR_FILTERS.map((s) => (
              <button
                key={String(s)}
                type="button"
                className={`adm-filter-chip${starFilter === s ? " is-active" : ""}`}
                onClick={() => setStarFilter(s)}
              >
                {s === "All" ? t("status.All") : t("reviews.starOption", { stars: s })}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("reviews.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("reviews.searchAria")}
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

        {/* Table */}
        <div className="table-responsive">
          <table className="adm-table">
            <thead>
              <tr>
                <th>{t("reviews.colPart")}</th>
                <th>{t("reviews.colAuthor")}</th>
                <th>{t("reviews.colRating")}</th>
                <th style={{ minWidth: 260 }}>{t("reviews.colReview")}</th>
                <th>{t("reviews.colDate")}</th>
                {isAdmin && (
                  <th className="text-end" style={{ width: 90 }}>
                    {t("reviews.colActions")}
                  </th>
                )}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 150, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: 82, height: 14 }} />
                    </td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 110, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: 96, height: 18, borderRadius: 999 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 18 }} /></td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 180, height: 14 }} />
                      <div className="adm-skeleton" style={{ width: "90%", height: 12 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 100, height: 14 }} /></td>
                    {isAdmin && (
                      <td className="text-end">
                        <span className="adm-skeleton" style={{ width: 34, height: 28 }} />
                      </td>
                    )}
                  </tr>
                ))
              ) : filteredReviews.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 6 : 5}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiMessageSquare />
                      </div>
                      <div className="adm-empty-title">{t("reviews.noReviewsTitle")}</div>
                      <div className="adm-empty-desc">
                        {starFilter !== "All" || search.trim()
                          ? t("reviews.noReviewsFilterDesc")
                          : t("reviews.noReviewsEmptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredReviews.map((review) => (
                  <tr key={review.id}>
                    <td>
                      <div className="d-flex flex-column gap-1">
                        <Link
                          to="/products"
                          className="fw-semibold text-decoration-none adm-part-link"
                          title={review.partName}
                        >
                          {review.partName}
                        </Link>
                        {review.partSku && (
                          <span className="adm-code-chip" style={{ width: "fit-content" }}>
                            {review.partSku}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="fw-medium mb-1">{review.authorName}</div>
                      {review.verifiedPurchase && (
                        <span
                          className="adm-pill adm-pill-emerald"
                          style={{ padding: "2px 8px", fontSize: "0.7rem" }}
                        >
                          <FiCheckCircle size={11} aria-hidden="true" />
                          {t("reviews.verifiedPurchase")}
                        </span>
                      )}
                    </td>

                    <td className="text-nowrap">
                      <StarRatingDisplay rating={review.rating} />
                    </td>

                    <td>
                      <div className="fw-semibold" style={{ fontSize: "0.86rem" }}>
                        {review.title || t("reviews.noTitle")}
                      </div>
                      {review.comment && (
                        <div className="small text-muted mt-1 adm-review-comment">
                          {review.comment}
                        </div>
                      )}
                    </td>

                    <td className="text-muted small text-nowrap">
                      {review.createdAt
                        ? new Date(review.createdAt).toLocaleDateString(locale, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })
                        : "—"}
                    </td>

                    {isAdmin && (
                      <td className="text-end">
                        <Button
                          size="sm"
                          variant="outline-danger"
                          title={t("reviews.deleteTitle")}
                          aria-label={`${t("reviews.deleteTitle")} #${review.id}`}
                          onClick={() => setDeleteTarget(review)}
                        >
                          <FiTrash2 size={14} />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Footer Summary */}
        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{filteredReviews.length}</strong>{" "}
            {t("common.of")} <strong>{reviews.length}</strong> {t("reviews.showingSummary")}
          </small>
        </div>
      </div>

      {/* Delete Confirm Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("reviews.deleteModalTitle")}
        message={
          deleteTarget
            ? t("reviews.deleteModalMessage", {
                author: deleteTarget.authorName,
                part: deleteTarget.partName,
              })
            : ""
        }
        confirmLabel={t("reviews.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
