import { useCallback, useEffect, useMemo, useState } from "react";
import { Row, Col, Button, Modal, Form, InputGroup, Alert, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  FiHelpCircle,
  FiSearch,
  FiX,
  FiRefreshCw,
  FiDownload,
  FiTrash2,
  FiCheckCircle,
  FiClock,
  FiEdit3,
  FiMessageCircle,
} from "react-icons/fi";
import http from "../api/http";
import { useAuth } from "../auth/AuthContext";
import { useI18n } from "../i18n/I18nContext";
import { downloadCsv } from "../utilities/csv";
import ConfirmModal from "../components/ConfirmModal";
import ToastBar, { useToasts } from "../components/ToastBar";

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

function mapQuestion(q) {
  const answer = q.answer ?? q.Answer ?? "";
  return {
    id: q.id ?? q.Id,
    partId: q.partId ?? q.PartId,
    partName: q.partName ?? q.PartName ?? "—",
    partSku: q.partSku ?? q.PartSku ?? "",
    authorName: q.authorName ?? q.AuthorName ?? q.askedBy ?? q.AskedBy ?? "Customer",
    question: q.question ?? q.Question ?? q.text ?? q.Text ?? "",
    answer: answer || "",
    answeredBy: q.answeredBy ?? q.AnsweredBy ?? "",
    createdAt: q.createdAt ?? q.CreatedAt ?? null,
    answeredAt: q.answeredAt ?? q.AnsweredAt ?? null,
  };
}

export default function Questions() {
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const { toasts, notify, dismiss } = useToasts();

  const roles = useMemo(() => (Array.isArray(user?.roles) ? user.roles : []), [user]);
  const isAdmin = roles.includes("Administrator");
  const canAnswer = isAdmin || roles.includes("SalesAssistant");

  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [filter, setFilter] = useState("all"); // "all" | "unanswered" | "answered"
  const [search, setSearch] = useState("");

  const [selected, setSelected] = useState(null);
  const [answerText, setAnswerText] = useState("");
  const [savingAnswer, setSavingAnswer] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadQuestions = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await http.get("/api/admin/questions");
      const items = Array.isArray(res.data?.items)
        ? res.data.items
        : Array.isArray(res.data)
        ? res.data
        : [];
      setQuestions(items.map(mapQuestion));
    } catch (err) {
      setError(t("questions.loadError", { error: readApiError(err) }));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const stats = useMemo(() => {
    const total = questions.length;
    const answered = questions.filter((q) => Boolean(q.answer.trim())).length;
    return { total, answered, unanswered: total - answered };
  }, [questions]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return questions.filter((item) => {
      const isAns = Boolean(item.answer.trim());
      if (filter === "unanswered" && isAns) return false;
      if (filter === "answered" && !isAns) return false;
      if (!q) return true;
      return (
        item.partName.toLowerCase().includes(q) ||
        item.partSku.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q)
      );
    });
  }, [questions, filter, search]);

  const openAnswerModal = (item) => {
    setSelected(item);
    setAnswerText(item.answer || "");
  };

  const closeModal = () => {
    if (savingAnswer) return;
    setSelected(null);
    setAnswerText("");
  };

  const handleSaveAnswer = async (e) => {
    e.preventDefault();
    if (!canAnswer || !selected || savingAnswer) return;
    const trimmed = answerText.trim();
    if (!trimmed) {
      notify(t("questions.validationAnswer"), "warning");
      return;
    }

    setSavingAnswer(true);
    try {
      const res = await http.patch(`/api/admin/questions/${selected.id}/answer`, {
        answer: trimmed,
      });
      const answeredAt =
        res.data?.answeredAt ?? res.data?.AnsweredAt ?? new Date().toISOString();
      const answeredBy =
        res.data?.answeredBy ?? res.data?.AnsweredBy ?? user?.email ?? "Staff";

      setQuestions((prev) =>
        prev.map((q) =>
          q.id === selected.id
            ? { ...q, answer: trimmed, answeredAt, answeredBy }
            : q
        )
      );
      notify(t("questions.answeredToast"), "success");
      setSelected(null);
      setAnswerText("");
    } catch (err) {
      notify(t("questions.answerFailed", { error: readApiError(err) }), "error");
    } finally {
      setSavingAnswer(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await http.delete(`/api/admin/questions/${deleteTarget.id}`);
      setQuestions((prev) => prev.filter((q) => q.id !== deleteTarget.id));
      if (selected?.id === deleteTarget.id) setSelected(null);
      notify(t("questions.deletedToast"), "success");
      setDeleteTarget(null);
    } catch (err) {
      notify(t("questions.deleteFailed", { error: readApiError(err) }), "error");
    } finally {
      setDeleting(false);
    }
  };

  const handleExportCsv = () => {
    if (!filteredQuestions.length) {
      notify(t("common.exportEmpty"), "warning");
      return;
    }
    const columns = [
      { key: "id", label: t("common.id") },
      { key: "partName", label: t("orders.colPart") },
      { key: "partSku", label: t("orders.colSku") },
      { key: "authorName", label: t("questions.colAuthor") },
      { key: "question", label: t("questions.colQuestion") },
      { key: "answer", label: t("questions.answerLabel") },
      {
        key: "answer",
        label: t("orders.colStatus"),
        format: (v) =>
          v && String(v).trim() ? t("questions.filters.answered") : t("questions.filters.unanswered"),
      },
      { key: "createdAt", label: t("questions.colAsked") },
      { key: "answeredAt", label: t("questions.answeredAtLabel") },
    ];
    downloadCsv(`questions-${new Date().toISOString().slice(0, 10)}.csv`, columns, filteredQuestions);
    notify(t("common.exportedCsv", { count: filteredQuestions.length }), "success");
  };

  const kpiCards = [
    {
      key: "total",
      label: t("questions.kpiTotal"),
      value: stats.total,
      meta: t("questions.kpiTotalMeta"),
      tone: "primary",
      Icon: FiHelpCircle,
    },
    {
      key: "unanswered",
      label: t("questions.kpiUnanswered"),
      value: stats.unanswered,
      meta: t("questions.kpiUnansweredMeta"),
      tone: stats.unanswered > 0 ? "amber" : "emerald",
      Icon: FiClock,
    },
    {
      key: "answered",
      label: t("questions.kpiAnswered"),
      value: stats.answered,
      meta: t("questions.kpiAnsweredMeta"),
      tone: "emerald",
      Icon: FiCheckCircle,
    },
  ];

  return (
    <div className="adm-page-enter">
      <ToastBar toasts={toasts} onDismiss={dismiss} />

      <div className="adm-page-header">
        <div>
          <h1 className="adm-page-title">{t("questions.title")}</h1>
          <p className="adm-page-subtitle">{t("questions.subtitle")}</p>
        </div>

        <div className="d-flex gap-2 flex-wrap">
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={handleExportCsv}
            disabled={loading || filteredQuestions.length === 0}
          >
            <FiDownload size={14} aria-hidden="true" />
            <span>{t("common.exportCsv")}</span>
          </Button>
          <Button
            variant="outline-secondary"
            size="sm"
            className="d-inline-flex align-items-center gap-2 adm-btn-surface"
            onClick={loadQuestions}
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
          <Col key={key} xs={12} md={4}>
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
          <div className="adm-filter-chips" role="group" aria-label={t("questions.filterAria")}>
            {["all", "unanswered", "answered"].map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-filter-chip${filter === st ? " is-active" : ""}`}
                onClick={() => setFilter(st)}
              >
                {t(`questions.filters.${st}`)}
              </button>
            ))}
          </div>

          <InputGroup style={{ maxWidth: 320 }}>
            <InputGroup.Text>
              <FiSearch size={15} aria-hidden="true" />
            </InputGroup.Text>
            <Form.Control
              placeholder={t("questions.searchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label={t("questions.searchAria")}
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
                <th>{t("orders.colPart")}</th>
                <th>{t("questions.colAuthor")}</th>
                <th style={{ minWidth: 260 }}>{t("questions.colQuestion")}</th>
                <th className="text-nowrap">{t("orders.colStatus")}</th>
                <th className="text-nowrap">{t("questions.colAsked")}</th>
                <th className="text-end text-nowrap" style={{ width: isAdmin ? 150 : 105 }}>
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: 140, height: 15 }} />
                      <div className="adm-skeleton" style={{ width: 78, height: 14 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 105, height: 16 }} /></td>
                    <td>
                      <div className="adm-skeleton mb-1" style={{ width: "88%", height: 14 }} />
                      <div className="adm-skeleton" style={{ width: "65%", height: 12 }} />
                    </td>
                    <td><span className="adm-skeleton" style={{ width: 88, height: 22, borderRadius: 999 }} /></td>
                    <td><span className="adm-skeleton" style={{ width: 92, height: 16 }} /></td>
                    <td className="text-end"><span className="adm-skeleton" style={{ width: 84, height: 28 }} /></td>
                  </tr>
                ))
              ) : filteredQuestions.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <div className="adm-empty">
                      <div className="adm-empty-icon">
                        <FiMessageCircle />
                      </div>
                      <div className="adm-empty-title">{t("questions.emptyTitle")}</div>
                      <div className="adm-empty-desc">
                        {filter !== "all" || search.trim()
                          ? t("questions.emptyFilterDesc")
                          : t("questions.emptyDesc")}
                      </div>
                    </div>
                  </td>
                </tr>
              ) : (
                filteredQuestions.map((item) => {
                  const isAnswered = Boolean(item.answer.trim());
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="d-flex flex-column gap-1">
                          <Link
                            to="/products"
                            className="fw-semibold text-decoration-none adm-part-link"
                            title={item.partName}
                          >
                            {item.partName}
                          </Link>
                          {item.partSku && (
                            <span className="adm-code-chip" style={{ width: "fit-content" }}>
                              {item.partSku}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="fw-medium">{item.authorName}</td>

                      <td>
                        <div className="fw-medium" style={{ fontSize: "0.86rem" }}>
                          {item.question}
                        </div>
                        {isAnswered && (
                          <div className="small text-muted mt-1 text-truncate" style={{ maxWidth: 360 }}>
                            <strong>{t("questions.answerPrefix")}:</strong> {item.answer}
                          </div>
                        )}
                      </td>

                      <td className="text-nowrap">
                        <span className={`adm-pill ${isAnswered ? "adm-pill-emerald" : "adm-pill-amber"}`}>
                          <span className="adm-pill-dot" />
                          {isAnswered
                            ? t("questions.filters.answered")
                            : t("questions.filters.unanswered")}
                        </span>
                      </td>

                      <td className="small text-muted text-nowrap">
                        {item.createdAt
                          ? new Date(item.createdAt).toLocaleDateString(locale, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </td>

                      <td className="text-end">
                        <div className="d-inline-flex align-items-center gap-2">
                          <Button
                            size="sm"
                            variant={isAnswered ? "outline-secondary" : "outline-primary"}
                            className="d-inline-flex align-items-center gap-1"
                            onClick={() => openAnswerModal(item)}
                            title={isAnswered ? t("questions.editAnswerBtn") : t("questions.answerBtn")}
                          >
                            <FiEdit3 size={13} aria-hidden="true" />
                            <span>
                              {isAnswered ? t("questions.editAnswerBtn") : t("questions.answerBtn")}
                            </span>
                          </Button>
                          {isAdmin && (
                            <Button
                              size="sm"
                              variant="outline-danger"
                              title={t("questions.deleteTitle")}
                              aria-label={`${t("questions.deleteTitle")} #${item.id}`}
                              onClick={() => setDeleteTarget(item)}
                            >
                              <FiTrash2 size={14} />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="adm-card-footer d-flex justify-content-between align-items-center flex-wrap gap-2">
          <small className="text-muted">
            {t("common.showing")} <strong>{filteredQuestions.length}</strong>{" "}
            {t("common.of")} <strong>{questions.length}</strong> {t("questions.showingSummary")}
          </small>
        </div>
      </div>

      {/* Answer / Edit Modal */}
      <Modal show={!!selected} onHide={closeModal} centered size="lg">
        {selected && (
          <Form onSubmit={handleSaveAnswer}>
            <Modal.Header closeButton={!savingAnswer}>
              <Modal.Title>
                {selected.answer.trim() ? t("questions.modalEditTitle") : t("questions.modalAnswerTitle")}
              </Modal.Title>
            </Modal.Header>

            <Modal.Body>
              <div className="adm-detail-box mb-3">
                <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                  <span className="adm-detail-label mb-0">
                    {selected.partName}{" "}
                    {selected.partSku && <span className="adm-code-chip ms-1">{selected.partSku}</span>}
                  </span>
                  <span className="small text-muted">{selected.authorName}</span>
                </div>
                <div className="adm-detail-value fw-semibold">{selected.question}</div>
              </div>

              <Form.Group controlId="qa-answer-input">
                <Form.Label className="small fw-semibold">{t("questions.answerLabel")} *</Form.Label>
                <Form.Control
                  as="textarea"
                  rows={4}
                  value={answerText}
                  onChange={(e) => setAnswerText(e.target.value)}
                  placeholder={t("questions.answerPlaceholder")}
                  disabled={!canAnswer || savingAnswer}
                  autoFocus
                  required
                />
              </Form.Group>

              {selected.answeredAt && (
                <div className="small text-muted mt-2">
                  {t("questions.answeredAtLabel")}: {new Date(selected.answeredAt).toLocaleString(locale)}
                  {selected.answeredBy ? ` · ${selected.answeredBy}` : ""}
                </div>
              )}
            </Modal.Body>

            <Modal.Footer>
              <Button variant="outline-secondary" onClick={closeModal} disabled={savingAnswer}>
                {t("common.cancel")}
              </Button>
              <button type="submit" className="btn btn-adm-primary" disabled={savingAnswer || !canAnswer}>
                {savingAnswer ? (
                  <>
                    <Spinner size="sm" animation="border" />
                    <span>{t("common.saving")}</span>
                  </>
                ) : (
                  t("questions.saveAnswerBtn")
                )}
              </button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>

      {/* Delete Confirm Modal */}
      <ConfirmModal
        show={!!deleteTarget}
        title={t("questions.deleteModalTitle")}
        message={
          deleteTarget
            ? t("questions.deleteModalMessage", { author: deleteTarget.authorName })
            : ""
        }
        confirmLabel={t("questions.deleteModalConfirm")}
        variant="danger"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
