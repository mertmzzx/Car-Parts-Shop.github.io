import { useCallback, useEffect, useState } from "react";
import { Row, Col, Form, Button, Spinner, Alert, Badge } from "react-bootstrap";
import { BsTrash, BsPlusLg, BsJournalText, BsCalendarEvent, BsSpeedometer2 } from "react-icons/bs";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useI18n } from "../context/I18nContext";
import { translateCategoryName } from "../i18n/translations";
import { formatMoney, formatDateShort } from "../utilities/format";
import { getServiceLogs, addServiceLog, deleteServiceLog } from "../services/garageService";

const LS_KEY = "ssp_service_logs_v1";
const LOG_CATEGORIES = ["Brakes", "Engine", "Filters", "Suspension", "Lighting", "Electrical", "Other"];

function readAllLocal() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeVehicleLocal(vehicleId, list) {
  try {
    const all = readAllLocal();
    all[String(vehicleId)] = list;
    localStorage.setItem(LS_KEY, JSON.stringify(all));
  } catch {
    // ignore storage errors
  }
}

function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export default function ServiceLogsPanel({ vehicle }) {
  const { isAuthenticated } = useAuth() ?? {};
  const toast = useToast();
  const { t, lang } = useI18n();
  const vehicleId = vehicle?.id;
  const isLocalVehicle = String(vehicleId || "").startsWith("local_") || !isAuthenticated;

  const [logs, setLogs] = useState([]);
  const [totalCost, setTotalCost] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    serviceDate: todayIso(),
    mileageKm: "",
    title: "",
    category: "Filters",
    costEur: "",
    notes: "",
  });

  const load = useCallback(async () => {
    if (!vehicleId) return;
    setLoading(true);
    setError("");
    try {
      if (isLocalVehicle) {
        const list = readAllLocal()[String(vehicleId)] || [];
        setLogs(list);
        setTotalCost(list.reduce((s, x) => s + (Number(x.costEur) || 0), 0));
      } else {
        const res = await getServiceLogs(vehicleId);
        setLogs(res.items || []);
        setTotalCost(res.totalCostEur ?? 0);
      }
    } catch {
      setError(t("serviceLog.loadError"));
    } finally {
      setLoading(false);
    }
  }, [vehicleId, isLocalVehicle, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    if (!form.title.trim()) {
      setError(t("serviceLog.titleRequired"));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        serviceDate: form.serviceDate || todayIso(),
        mileageKm: Number(form.mileageKm) || 0,
        title: form.title.trim(),
        category: form.category || "Other",
        costEur: Number(form.costEur) || 0,
        notes: form.notes.trim(),
      };

      if (isLocalVehicle) {
        const created = { id: `log_${Date.now()}`, vehicleId, ...payload };
        const next = [created, ...logs];
        writeVehicleLocal(vehicleId, next);
        setLogs(next);
        setTotalCost(next.reduce((s, x) => s + (Number(x.costEur) || 0), 0));
      } else {
        await addServiceLog(vehicleId, payload);
        await load();
      }

      setForm({
        serviceDate: todayIso(),
        mileageKm: "",
        title: "",
        category: "Filters",
        costEur: "",
        notes: "",
      });
      toast.success(t("serviceLog.added"));
    } catch {
      setError(t("serviceLog.saveError"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(logId) {
    setDeletingId(logId);
    setError("");
    try {
      if (isLocalVehicle) {
        const next = logs.filter((x) => String(x.id) !== String(logId));
        writeVehicleLocal(vehicleId, next);
        setLogs(next);
        setTotalCost(next.reduce((s, x) => s + (Number(x.costEur) || 0), 0));
      } else {
        await deleteServiceLog(vehicleId, logId);
        await load();
      }
      toast.info(t("serviceLog.deleted"));
    } catch {
      setError(t("serviceLog.deleteError"));
    } finally {
      setDeletingId(null);
    }
  }

  const numFmt = new Intl.NumberFormat(lang === "bg" ? "bg-BG" : undefined);

  return (
    <div className="service-log-panel mt-3 pt-3 border-top">
      {/* Header summary */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="d-inline-flex align-items-center gap-2 fw-bold small">
          <BsJournalText className="text-primary" size={15} />
          <span>{t("serviceLog.title")}</span>
          <Badge bg="secondary" pill className="fw-semibold">
            {logs.length}
          </Badge>
        </div>
        <div className="small fw-semibold">
          <span className="text-muted me-1">{t("serviceLog.totalSpent")}:</span>
          <span className="text-primary tabular-nums">{formatMoney(totalCost, lang)}</span>
        </div>
      </div>

      {error && <Alert variant="danger" className="py-2 small">{error}</Alert>}

      {/* Add Service Record Form */}
      <Form onSubmit={handleAdd} className="service-log-form mb-3">
        <Row className="g-2 align-items-end">
          <Col xs={6} sm={4} md={3}>
            <Form.Label className="small mb-1">{t("serviceLog.date")}</Form.Label>
            <Form.Control
              type="date"
              size="sm"
              value={form.serviceDate}
              onChange={(e) => setForm((f) => ({ ...f, serviceDate: e.target.value }))}
            />
          </Col>
          <Col xs={6} sm={4} md={2}>
            <Form.Label className="small mb-1">{t("serviceLog.mileage")}</Form.Label>
            <Form.Control
              type="number"
              size="sm"
              min={0}
              placeholder="85000"
              value={form.mileageKm}
              onChange={(e) => setForm((f) => ({ ...f, mileageKm: e.target.value }))}
            />
          </Col>
          <Col xs={12} sm={4} md={4}>
            <Form.Label className="small mb-1">{t("serviceLog.recordTitle")} *</Form.Label>
            <Form.Control
              size="sm"
              placeholder={t("serviceLog.recordPlaceholder")}
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              required
            />
          </Col>
          <Col xs={6} sm={6} md={3}>
            <Form.Label className="small mb-1">{t("serviceLog.category")}</Form.Label>
            <Form.Select
              size="sm"
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
            >
              {LOG_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {translateCategoryName(cat, lang)}
                </option>
              ))}
            </Form.Select>
          </Col>
          <Col xs={6} sm={6} md={3}>
            <Form.Label className="small mb-1">{t("serviceLog.cost")}</Form.Label>
            <Form.Control
              type="number"
              size="sm"
              min={0}
              step="0.01"
              placeholder="120.00"
              value={form.costEur}
              onChange={(e) => setForm((f) => ({ ...f, costEur: e.target.value }))}
            />
          </Col>
          <Col xs={12} md={6}>
            <Form.Label className="small mb-1">{t("serviceLog.notes")}</Form.Label>
            <Form.Control
              size="sm"
              placeholder={t("serviceLog.notesPlaceholder")}
              value={form.notes}
              onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            />
          </Col>
          <Col xs={12} md={3}>
            <Button
              type="submit"
              size="sm"
              className="btn-brand w-100 d-inline-flex align-items-center justify-content-center gap-1"
              disabled={saving}
            >
              {saving ? (
                <Spinner as="span" animation="border" size="sm" />
              ) : (
                <>
                  <BsPlusLg size={12} /> {t("serviceLog.add")}
                </>
              )}
            </Button>
          </Col>
        </Row>
      </Form>

      {/* Records List */}
      {loading ? (
        <div className="d-flex justify-content-center py-3">
          <Spinner animation="border" size="sm" variant="primary" />
        </div>
      ) : logs.length === 0 ? (
        <div className="small text-muted text-center py-2">{t("serviceLog.empty")}</div>
      ) : (
        <div className="vstack gap-2">
          {logs.map((log) => (
            <div key={log.id} className="service-log-row">
              <div className="min-w-0 flex-grow-1">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="fw-semibold small">{log.title}</span>
                  {log.category && (
                    <Badge bg="primary-subtle" text="primary" pill style={{ fontSize: "0.66rem" }}>
                      {translateCategoryName(log.category, lang)}
                    </Badge>
                  )}
                </div>
                <div className="d-flex flex-wrap align-items-center gap-3 text-muted mt-1" style={{ fontSize: "0.74rem" }}>
                  <span className="d-inline-flex align-items-center gap-1">
                    <BsCalendarEvent size={11} />
                    {formatDateShort(log.serviceDate, lang)}
                  </span>
                  {log.mileageKm > 0 && (
                    <span className="d-inline-flex align-items-center gap-1 tabular-nums">
                      <BsSpeedometer2 size={11} />
                      {numFmt.format(log.mileageKm)} km
                    </span>
                  )}
                  {log.notes && <span>{log.notes}</span>}
                </div>
              </div>

              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                <span className="fw-bold small tabular-nums">
                  {formatMoney(log.costEur, lang)}
                </span>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger border-0 rounded-circle p-0 d-inline-flex align-items-center justify-content-center"
                  style={{ width: 28, height: 28 }}
                  disabled={deletingId === log.id}
                  onClick={() => handleDelete(log.id)}
                  aria-label={t("serviceLog.delete")}
                  title={t("serviceLog.delete")}
                >
                  <BsTrash size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
