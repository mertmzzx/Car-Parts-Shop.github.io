import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Container, Row, Col, Form, Button, Badge, Alert, Spinner } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsWrenchAdjustable,
  BsSpeedometer2,
  BsArrowRight,
  BsCarFront,
  BsCheckCircleFill,
  BsExclamationTriangleFill,
  BsClockHistory,
} from "react-icons/bs";
import { getMaintenanceSchedule } from "../../services/garageService";
import { useGarage } from "../../context/GarageContext";
import { useVehiclesData } from "../../components/VehicleSelector";
import { useI18n } from "../../context/I18nContext";
import { translateCategoryName } from "../../i18n/translations";
import { formatMoney } from "../../utilities/format";

function getStatusInfo(status, t) {
  const s = String(status || "").toLowerCase();
  if (s.includes("due") || s.includes("overdue") || s.includes("now")) {
    return { tone: "due", badgeBg: "danger", label: t("maintenance.statusDue"), Icon: BsExclamationTriangleFill };
  }
  if (s.includes("upcom") || s.includes("soon")) {
    return { tone: "upcoming", badgeBg: "warning", text: "dark", label: t("maintenance.statusUpcoming"), Icon: BsClockHistory };
  }
  return { tone: "ok", badgeBg: "success", label: t("maintenance.statusOk"), Icon: BsCheckCircleFill };
}

export default function Maintenance() {
  const { t, lang } = useI18n();
  const { activeVehicle } = useGarage();
  const { data: vehicleOptions } = useVehiclesData();

  const [mileage, setMileage] = useState(65000);
  const [debouncedMileage, setDebouncedMileage] = useState(65000);
  const [make, setMake] = useState(activeVehicle?.make || "");

  useEffect(() => {
    if (activeVehicle?.make && !make) {
      setMake(activeVehicle.make);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeVehicle?.make]);

  // Smooth debounce while dragging the slider
  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedMileage(mileage), 220);
    return () => window.clearTimeout(id);
  }, [mileage]);

  const { data, isLoading, isFetching, isError } = useQuery({
    queryKey: ["maintenance-schedule", debouncedMileage, make],
    queryFn: () => getMaintenanceSchedule({ mileageKm: debouncedMileage, make }),
    placeholderData: (prev) => prev,
    staleTime: 60_000,
  });

  const makes = vehicleOptions?.makes ?? [];
  const items = data?.items ?? [];

  const summary = useMemo(() => {
    let due = 0;
    let upcoming = 0;
    let ok = 0;
    for (const it of items) {
      const s = String(it.status || "").toLowerCase();
      if (s.includes("due") || s.includes("overdue") || s.includes("now")) due += 1;
      else if (s.includes("upcom") || s.includes("soon")) upcoming += 1;
      else ok += 1;
    }
    return { due, upcoming, ok };
  }, [items]);

  const numFmt = useMemo(
    () => new Intl.NumberFormat(lang === "bg" ? "bg-BG" : undefined),
    [lang]
  );

  return (
    <div className="maintenance-page">
      {/* Hero */}
      <section className="hero-obsidian py-5">
        <Container fluid="xl" className="px-3 px-md-4">
          <div className="animate-fade-up" style={{ maxWidth: 680 }}>
            <div className="hero-eyebrow mb-3">
              <span className="hero-eyebrow-dot" aria-hidden="true" />
              {t("maintenance.eyebrow")}
            </div>
            <h1 className="hero-title mb-2" style={{ fontSize: "clamp(1.9rem, 3.8vw, 2.8rem)" }}>
              {t("maintenance.title1")}{" "}
              <span className="hero-title-accent">{t("maintenance.title2")}</span>
            </h1>
            <p className="hero-subtitle mb-0">{t("maintenance.subtitle")}</p>
          </div>
        </Container>
      </section>

      <Container fluid="xl" className="px-3 px-md-4 py-5">
        {/* Controls Panel */}
        <div className="surface-card p-4 mb-4">
          <Row className="g-4 align-items-center">
            <Col lg={6}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <Form.Label className="mb-0 fw-bold d-inline-flex align-items-center gap-2">
                  <BsSpeedometer2 className="text-primary" size={17} />
                  {t("maintenance.mileageLabel")}
                </Form.Label>
                <div className="d-inline-flex align-items-center gap-2">
                  <Form.Control
                    type="number"
                    size="sm"
                    min={0}
                    max={300000}
                    step={1000}
                    value={mileage}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        setMileage(Math.max(0, Math.min(300000, Math.round(val))));
                      }
                    }}
                    className="text-end fw-bold tabular-nums"
                    style={{ width: 112 }}
                    aria-label={t("maintenance.mileageLabel")}
                  />
                  <span className="small text-muted fw-semibold">km</span>
                </div>
              </div>

              <Form.Range
                min={0}
                max={300000}
                step={1000}
                value={mileage}
                onChange={(e) => setMileage(Number(e.target.value))}
                aria-label={t("maintenance.mileageLabel")}
              />
              <div className="d-flex justify-content-between small text-muted tabular-nums">
                <span>0 km</span>
                <span>150,000 km</span>
                <span>300,000 km</span>
              </div>
            </Col>

            <Col sm={6} lg={3}>
              <Form.Label className="fw-bold d-inline-flex align-items-center gap-2">
                <BsCarFront className="text-primary" size={15} />
                {t("vehicle.make")}
              </Form.Label>
              <Form.Select value={make} onChange={(e) => setMake(e.target.value)}>
                <option value="">{t("vehicle.anyMake")}</option>
                {makes.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
              </Form.Select>
            </Col>

            <Col sm={6} lg={3}>
              <div className="maint-due-summary h-100">
                <div className="small text-muted fw-semibold mb-1">{t("maintenance.totalDueCost")}</div>
                <div className="h4 fw-bold mb-0 tabular-nums text-primary">
                  {formatMoney(data?.totalDueCostEur ?? 0, lang)}
                </div>
                <div className="d-flex flex-wrap gap-2 mt-2 small">
                  <span className="text-danger fw-semibold">{summary.due} {t("maintenance.statusDue")}</span>
                  <span className="text-warning fw-semibold">{summary.upcoming} {t("maintenance.statusUpcoming")}</span>
                  <span className="text-success fw-semibold">{summary.ok} {t("maintenance.statusOk")}</span>
                </div>
              </div>
            </Col>
          </Row>
        </div>

        {isError && <Alert variant="warning">{t("maintenance.loadError")}</Alert>}

        {isLoading ? (
          <div className="d-flex justify-content-center py-5">
            <Spinner animation="border" variant="primary" />
          </div>
        ) : (
          <div style={{ opacity: isFetching ? 0.72 : 1, transition: "opacity 160ms ease" }}>
            <Row className="g-3 g-md-4">
              {items.map((it, idx) => {
                const st = getStatusInfo(it.status, t);
                const Icon = st.Icon;
                const interval = Math.max(1, it.intervalKm || 15000);
                const used = Math.max(0, interval - Math.max(0, it.kmRemaining));
                const progressPct =
                  st.tone === "due" ? 100 : Math.min(100, Math.round((used / interval) * 100));
                const catLabel = translateCategoryName(it.category, lang) || it.category;
                const shopUrl = `/products?category=${encodeURIComponent(it.category.toLowerCase())}`;

                return (
                  <Col key={it.key ?? idx} md={6} lg={4} className="stagger-card" style={{ "--stagger-idx": idx }}>
                    <article className={`maint-card is-${st.tone} h-100 d-flex flex-column`}>
                      <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                        <div className="d-flex align-items-center gap-2 min-w-0">
                          <BsWrenchAdjustable className="flex-shrink-0 maint-card-icon" size={16} />
                          <h2 className="h6 fw-bold mb-0">{it.name}</h2>
                        </div>
                        <Badge
                          bg={st.badgeBg}
                          text={st.text}
                          pill
                          className="d-inline-flex align-items-center gap-1 flex-shrink-0 fw-semibold"
                        >
                          <Icon size={11} />
                          {st.label}
                        </Badge>
                      </div>

                      <div className="small text-muted mb-3">
                        {t("maintenance.interval")}: <strong className="tabular-nums">{numFmt.format(it.intervalKm)} km</strong>
                        {" · "}
                        {t("maintenance.nextDue")}: <strong className="tabular-nums">{numFmt.format(it.nextDueKm)} km</strong>
                      </div>

                      {/* Progress bar toward next interval */}
                      <div className="mb-3">
                        <div className="d-flex justify-content-between small mb-1">
                          <span className="fw-semibold">
                            {it.kmRemaining <= 0
                              ? t("maintenance.dueNowKm")
                              : t("maintenance.remainingKm", { km: numFmt.format(it.kmRemaining) })}
                          </span>
                          <span className="text-muted tabular-nums">{progressPct}%</span>
                        </div>
                        <div className="maint-progress-track">
                          <div
                            className={`maint-progress-fill is-${st.tone}`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>

                      <div className="mt-auto pt-3 border-top d-flex align-items-center justify-content-between gap-2">
                        <div>
                          <div className="text-muted" style={{ fontSize: "0.7rem" }}>
                            {t("maintenance.estCost")}
                          </div>
                          <div className="fw-bold tabular-nums">
                            {formatMoney(it.estimatedCostEur, lang)}
                          </div>
                        </div>

                        {it.category && (
                          <Button
                            as={Link}
                            to={shopUrl}
                            size="sm"
                            variant="outline-primary"
                            className="rounded-pill px-3 fw-semibold d-inline-flex align-items-center gap-1"
                          >
                            {t("maintenance.shopCategory", { category: catLabel })}
                            <BsArrowRight size={12} />
                          </Button>
                        )}
                      </div>
                    </article>
                  </Col>
                );
              })}
            </Row>

            <div className="text-center text-muted small mt-4">
              {t("maintenance.simDisclaimer")}
            </div>
          </div>
        )}
      </Container>
    </div>
  );
}
