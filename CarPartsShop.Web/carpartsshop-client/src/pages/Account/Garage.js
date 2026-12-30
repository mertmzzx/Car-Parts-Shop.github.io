import { useMemo, useRef, useState } from "react";
import { Row, Col, Form, Button, Badge, Alert, Spinner, InputGroup } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsCarFront,
  BsPlusLg,
  BsStarFill,
  BsTrash,
  BsPencil,
  BsSearch,
  BsCheckCircleFill,
  BsMagic,
  BsUpcScan,
  BsJournalText,
  BsChevronDown,
  BsChevronUp,
} from "react-icons/bs";
import { useGarage } from "../../context/GarageContext";
import { useToast } from "../../context/ToastContext";
import { useVehiclesData } from "../../components/VehicleSelector";
import ServiceLogsPanel from "../../components/ServiceLogsPanel";
import { useI18n } from "../../context/I18nContext";
import { decodeVin } from "../../services/garageService";

const DEMO_VINS = [
  "WBA3B1C50DF441234", // BMW
  "WAUZZZ8V4FA098765", // Audi
  "WDD2050401F554321", // Mercedes-Benz
  "WVWZZZAUZJW112233", // VW
  "JTDKN3DU9E0334455", // Toyota
];

const emptyForm = {
  nickname: "",
  make: "",
  model: "",
  year: "",
  engine: "",
  vin: "",
  isDefault: false,
};

export default function Garage() {
  const { t } = useI18n();
  const toast = useToast();
  const { vehicles, loading, addVehicle, updateVehicle, removeVehicle, setDefaultVehicle } =
    useGarage();
  const { data: vehicleOptions } = useVehiclesData();

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [openLogId, setOpenLogId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [decodingVin, setDecodingVin] = useState(false);
  const [vinHint, setVinHint] = useState("");
  const demoVinIdxRef = useRef(0);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const makes = vehicleOptions?.makes ?? [];
  const models = useMemo(() => {
    if (!form.make || !vehicleOptions?.modelsByMake) return [];
    const exact = vehicleOptions.modelsByMake[form.make];
    if (Array.isArray(exact)) return exact;
    const match = Object.keys(vehicleOptions.modelsByMake).find(
      (k) => k.toLowerCase() === form.make.toLowerCase()
    );
    return match ? vehicleOptions.modelsByMake[match] || [] : [];
  }, [vehicleOptions?.modelsByMake, form.make]);

  const years = useMemo(() => {
    const min = vehicleOptions?.minYear ?? 1995;
    const max = vehicleOptions?.maxYear ?? new Date().getFullYear();
    const list = [];
    for (let y = max; y >= min; y -= 1) list.push(y);
    return list;
  }, [vehicleOptions?.minYear, vehicleOptions?.maxYear]);

  function startEdit(v) {
    setEditingId(v.id);
    setForm({
      nickname: v.nickname || "",
      make: v.make || "",
      model: v.model || "",
      year: v.year ? String(v.year) : "",
      engine: v.engine || "",
      vin: v.vin || "",
      isDefault: !!v.isDefault,
    });
    setError("");
    setSuccess("");
  }

  function cancelEdit() {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setVinHint("");
  }

  async function runVinDecode(vinValue) {
    const clean = String(vinValue ?? form.vin).trim().toUpperCase();
    setError("");
    setVinHint("");
    if (clean.length < 3) {
      setError(t("garage.vinInvalid"));
      return;
    }
    setDecodingVin(true);
    try {
      const res = await decodeVin(clean);
      if (!res.valid || !res.make) {
        setError(res.message || t("garage.vinInvalid"));
        return;
      }
      setForm((f) => ({
        ...f,
        vin: res.vin || clean,
        make: res.make || f.make,
        model: res.model || f.model,
        year: res.year ? String(res.year) : f.year,
        engine: res.engine || f.engine,
      }));
      const msg = t("garage.vinDecoded", {
        make: res.make,
        model: res.model,
        year: res.year || "—",
      });
      setVinHint(msg);
      toast.success(
        t("toasts.vinFilled", {
          make: res.make,
          model: res.model,
          year: res.year || "—",
        })
      );
    } catch {
      setError(t("garage.vinInvalid"));
    } finally {
      setDecodingVin(false);
    }
  }

  function handleDemoVin() {
    const vin = DEMO_VINS[demoVinIdxRef.current % DEMO_VINS.length];
    demoVinIdxRef.current += 1;
    setForm((f) => ({ ...f, vin }));
    runVinDecode(vin);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!form.make.trim() || !form.model.trim()) {
      setError(t("garage.validation"));
      return;
    }

    setSaving(true);
    try {
      const payload = {
        nickname: form.nickname.trim(),
        make: form.make.trim(),
        model: form.model.trim(),
        year: form.year ? Number(form.year) : null,
        engine: form.engine.trim(),
        vin: form.vin.trim(),
        isDefault: form.isDefault,
      };
      if (editingId != null) {
        await updateVehicle(editingId, payload);
        setSuccess(t("garage.updated"));
      } else {
        await addVehicle(payload);
        setSuccess(t("garage.added"));
      }
      setEditingId(null);
      setForm(emptyForm);
    } catch {
      setError(t("garage.saveError"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="vstack gap-4">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3">
        <div className="d-flex align-items-center gap-3">
          <span className="kpi-icon blue">
            <BsCarFront size={20} />
          </span>
          <div>
            <div className="section-eyebrow">{t("garage.eyebrow")}</div>
            <h1 className="h3 fw-bold mb-0">{t("garage.title")}</h1>
            <div className="text-muted small">{t("garage.subtitle")}</div>
          </div>
        </div>
        <Button
          as={Link}
          to="/maintenance"
          size="sm"
          variant="outline-primary"
          className="rounded-pill px-3 fw-semibold"
        >
          {t("maintenance.plannerBtn")} →
        </Button>
      </div>

      {success && (
        <Alert variant="success" className="d-flex align-items-center gap-2 py-2 mb-0">
          <BsCheckCircleFill /> {success}
        </Alert>
      )}
      {error && <Alert variant="danger" className="py-2 mb-0">{error}</Alert>}

      {/* Saved vehicles list */}
      {loading && vehicles.length === 0 ? (
        <div className="skeleton" style={{ height: 110, borderRadius: 12 }} />
      ) : vehicles.length === 0 ? (
        <div className="empty-state py-4">
          <div className="empty-state-icon" style={{ width: 50, height: 50 }}>
            <BsCarFront size={22} />
          </div>
          <h2 className="h6 fw-bold mb-1">{t("garage.emptyTitle")}</h2>
          <p className="text-muted small mb-0">{t("garage.emptyText")}</p>
        </div>
      ) : (
        <div className="vstack gap-3">
          {vehicles.map((v) => {
            const shopUrl = `/products?make=${encodeURIComponent(v.make)}&model=${encodeURIComponent(v.model)}${
              v.year ? `&year=${encodeURIComponent(v.year)}` : ""
            }`;
            return (
              <div
                key={v.id}
                className={`garage-vehicle-card${v.isDefault ? " is-default" : ""}`}
              >
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                  <div className="min-w-0">
                    <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
                      <span className="fw-bold fs-6">
                        {v.nickname || `${v.make} ${v.model}`}
                      </span>
                      {v.isDefault && (
                        <Badge bg="primary" pill className="d-inline-flex align-items-center gap-1 fw-semibold">
                          <BsStarFill size={10} /> {t("garage.activeBadge")}
                        </Badge>
                      )}
                    </div>
                    <div className="text-secondary small fw-medium">
                      {v.make} {v.model}
                      {v.year ? ` · ${v.year}` : ""}
                      {v.engine ? ` · ${v.engine}` : ""}
                    </div>
                    {v.vin && (
                      <div className="text-muted small mt-1 tabular-nums">
                        VIN: {v.vin}
                      </div>
                    )}
                  </div>

                  <div className="d-flex flex-wrap align-items-center gap-2">
                    <Button
                      as={Link}
                      to={shopUrl}
                      size="sm"
                      className="btn-brand rounded-pill px-3 d-inline-flex align-items-center gap-1"
                    >
                      <BsSearch size={12} /> {t("garage.shopParts")}
                    </Button>
                    {!v.isDefault && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline-primary"
                        className="rounded-pill px-3"
                        onClick={() => setDefaultVehicle(v.id)}
                      >
                        {t("garage.setActive")}
                      </Button>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant={openLogId === v.id ? "primary" : "outline-secondary"}
                      className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
                      onClick={() => setOpenLogId((cur) => (cur === v.id ? null : v.id))}
                      aria-expanded={openLogId === v.id}
                    >
                      <BsJournalText size={12} />
                      <span>{t("serviceLog.button")}</span>
                      {openLogId === v.id ? <BsChevronUp size={10} /> : <BsChevronDown size={10} />}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline-secondary"
                      className="rounded-circle p-0 d-inline-flex align-items-center justify-content-center"
                      style={{ width: 32, height: 32 }}
                      onClick={() => startEdit(v)}
                      aria-label={t("garage.edit")}
                      title={t("garage.edit")}
                    >
                      <BsPencil size={13} />
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline-danger"
                      className="rounded-circle p-0 d-inline-flex align-items-center justify-content-center"
                      style={{ width: 32, height: 32 }}
                      onClick={() => removeVehicle(v.id)}
                      aria-label={t("garage.delete")}
                      title={t("garage.delete")}
                    >
                      <BsTrash size={13} />
                    </Button>
                  </div>
                </div>

                {openLogId === v.id && <ServiceLogsPanel vehicle={v} />}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit form */}
      <div className="border-top pt-4">
        <h2 className="h5 fw-bold mb-3 d-inline-flex align-items-center gap-2">
          <BsPlusLg className="text-primary" size={16} />
          {editingId != null ? t("garage.editTitle") : t("garage.addTitle")}
        </h2>

        <Form onSubmit={handleSubmit} noValidate>
          {/* Interactive Simulated VIN Decoder Bar */}
          <div className="vin-decoder-box mb-3">
            <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
              <div className="d-inline-flex align-items-center gap-2 small fw-bold">
                <BsUpcScan className="text-primary" size={15} />
                <span>{t("garage.vinDecode")}</span>
                <span className="text-muted fw-normal" style={{ fontSize: "0.74rem" }}>
                  · {t("garage.vinSimNote")}
                </span>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline-primary"
                className="rounded-pill px-3 d-inline-flex align-items-center gap-1 fw-semibold"
                onClick={handleDemoVin}
                disabled={decodingVin}
              >
                <BsMagic size={12} /> {t("garage.demoVin")}
              </Button>
            </div>
            <InputGroup size="sm">
              <Form.Control
                value={form.vin}
                onChange={(e) => setForm((f) => ({ ...f, vin: e.target.value.toUpperCase() }))}
                placeholder="WBA3B1C50DF441234"
                maxLength={17}
                className="text-uppercase tabular-nums"
              />
              <Button
                type="button"
                className="btn-brand px-3"
                onClick={() => runVinDecode()}
                disabled={decodingVin}
              >
                {decodingVin ? (
                  <>
                    <Spinner as="span" animation="border" size="sm" className="me-1" />
                    {t("garage.vinDecoding")}
                  </>
                ) : (
                  t("garage.vinDecode")
                )}
              </Button>
            </InputGroup>
            {vinHint && (
              <div className="small text-success fw-semibold mt-2 d-flex align-items-center gap-1">
                <BsCheckCircleFill size={13} /> {vinHint}
              </div>
            )}
          </div>

          <Row className="g-3">
            <Col md={4}>
              <Form.Label>{t("garage.nickname")}</Form.Label>
              <Form.Control
                value={form.nickname}
                onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
                placeholder={t("garage.nicknamePlaceholder")}
              />
            </Col>

            <Col md={4}>
              <Form.Label>{t("vehicle.make")} *</Form.Label>
              <Form.Select
                value={form.make}
                onChange={(e) => setForm((f) => ({ ...f, make: e.target.value, model: "" }))}
                required
              >
                <option value="">{t("vehicle.anyMake")}</option>
                {makes.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Form.Select>
            </Col>

            <Col md={4}>
              <Form.Label>{t("vehicle.model")} *</Form.Label>
              {models.length > 0 ? (
                <Form.Select
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  required
                >
                  <option value="">{t("vehicle.anyModel")}</option>
                  {models.map((md) => (
                    <option key={md} value={md}>{md}</option>
                  ))}
                </Form.Select>
              ) : (
                <Form.Control
                  value={form.model}
                  onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))}
                  placeholder="Golf, C-Class, 3 Series…"
                  required
                />
              )}
            </Col>

            <Col sm={4}>
              <Form.Label>{t("vehicle.year")}</Form.Label>
              <Form.Select
                value={form.year}
                onChange={(e) => setForm((f) => ({ ...f, year: e.target.value }))}
              >
                <option value="">{t("vehicle.anyYear")}</option>
                {years.map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </Form.Select>
            </Col>

            <Col sm={4}>
              <Form.Label>{t("garage.engine")}</Form.Label>
              <Form.Control
                value={form.engine}
                onChange={(e) => setForm((f) => ({ ...f, engine: e.target.value }))}
                placeholder="2.0 TDI, 3.0i…"
              />
            </Col>

            <Col sm={4}>
              <Form.Label>{t("garage.vin")}</Form.Label>
              <Form.Control
                value={form.vin}
                onChange={(e) => setForm((f) => ({ ...f, vin: e.target.value.toUpperCase() }))}
                placeholder="WVWZZZ…"
                maxLength={17}
              />
            </Col>

            <Col xs={12}>
              <Form.Check
                type="checkbox"
                id="garageDefault"
                label={t("garage.makeActive")}
                checked={form.isDefault}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
              />
            </Col>

            <Col xs={12} className="d-flex flex-wrap gap-2">
              <Button type="submit" className="btn-brand px-4" disabled={saving}>
                {saving ? (
                  <>
                    <Spinner as="span" animation="border" size="sm" className="me-2" />
                    {t("common.saving")}
                  </>
                ) : editingId != null ? (
                  t("account.saveChanges")
                ) : (
                  t("garage.addBtn")
                )}
              </Button>
              {editingId != null && (
                <Button type="button" variant="outline-secondary" onClick={cancelEdit}>
                  {t("common.cancel")}
                </Button>
              )}
            </Col>
          </Row>
        </Form>
      </div>
    </div>
  );
}
