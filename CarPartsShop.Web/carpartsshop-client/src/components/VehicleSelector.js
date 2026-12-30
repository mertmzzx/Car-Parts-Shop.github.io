import { useMemo } from "react";
import { Form, Button, Row, Col } from "react-bootstrap";
import { useQuery } from "@tanstack/react-query";
import { BsCarFront, BsSearch, BsXCircle } from "react-icons/bs";
import { getVehicles } from "../services/productService";
import { useI18n } from "../context/I18nContext";

export function useVehiclesData() {
  return useQuery({
    queryKey: ["vehicles"],
    queryFn: getVehicles,
    staleTime: 10 * 60_000,
  });
}

/**
 * Sleek Vehicle Fitment Selector bar for Home hero/banner.
 * Calls onApply({ make, model, year }) on submit.
 */
export default function VehicleSelectorBar({
  make,
  model,
  year,
  onChangeMake,
  onChangeModel,
  onChangeYear,
  onApply,
  onReset,
}) {
  const { t } = useI18n();
  const { data } = useVehiclesData();

  const makes = data?.makes ?? [];
  const models = useMemo(() => {
    if (!make || !data?.modelsByMake) return [];
    const exact = data.modelsByMake[make];
    if (Array.isArray(exact)) return exact;
    const matchKey = Object.keys(data.modelsByMake).find(
      (k) => k.toLowerCase() === make.toLowerCase()
    );
    return matchKey ? data.modelsByMake[matchKey] || [] : [];
  }, [data?.modelsByMake, make]);

  const years = useMemo(() => {
    const min = data?.minYear ?? 1995;
    const max = data?.maxYear ?? new Date().getFullYear();
    const list = [];
    for (let y = max; y >= min; y -= 1) list.push(y);
    return list;
  }, [data?.minYear, data?.maxYear]);

  const hasSelection = !!(make || model || year);

  return (
    <div className="vehicle-bar-card">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <div className="d-flex align-items-center gap-2">
          <span className="vehicle-bar-icon">
            <BsCarFront size={18} />
          </span>
          <div>
            <h2 className="h6 fw-bold mb-0">{t("vehicle.title")}</h2>
            <div className="text-muted small">{t("vehicle.subtitle")}</div>
          </div>
        </div>
        {hasSelection && onReset && (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="text-danger text-decoration-none p-0 d-inline-flex align-items-center gap-1 fw-semibold"
            onClick={onReset}
          >
            <BsXCircle size={13} /> {t("vehicle.resetVehicle")}
          </Button>
        )}
      </div>

      <Form
        onSubmit={(e) => {
          e.preventDefault();
          onApply?.({ make, model, year });
        }}
      >
        <Row className="g-2 align-items-end">
          <Col xs={12} sm={4} lg={3}>
            <Form.Label className="small mb-1">{t("vehicle.make")}</Form.Label>
            <Form.Select
              value={make}
              onChange={(e) => {
                onChangeMake?.(e.target.value);
                onChangeModel?.("");
              }}
              aria-label={t("vehicle.make")}
            >
              <option value="">{t("vehicle.anyMake")}</option>
              {makes.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={12} sm={4} lg={3}>
            <Form.Label className="small mb-1">{t("vehicle.model")}</Form.Label>
            <Form.Select
              value={model}
              onChange={(e) => onChangeModel?.(e.target.value)}
              disabled={!make || models.length === 0}
              aria-label={t("vehicle.model")}
            >
              <option value="">{t("vehicle.anyModel")}</option>
              {models.map((md) => (
                <option key={md} value={md}>
                  {md}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={12} sm={4} lg={3}>
            <Form.Label className="small mb-1">{t("vehicle.year")}</Form.Label>
            <Form.Select
              value={year}
              onChange={(e) => onChangeYear?.(e.target.value)}
              aria-label={t("vehicle.year")}
            >
              <option value="">{t("vehicle.anyYear")}</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </Form.Select>
          </Col>

          <Col xs={12} lg={3}>
            <Button
              type="submit"
              className="btn-brand w-100 d-inline-flex align-items-center justify-content-center gap-2"
              style={{ height: 42 }}
            >
              <BsSearch size={14} />
              <span>{t("vehicle.findParts")}</span>
            </Button>
          </Col>
        </Row>
      </Form>
    </div>
  );
}
