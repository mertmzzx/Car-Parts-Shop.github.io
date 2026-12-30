import { useEffect, useState } from "react";
import { Alert, Button, Col, Form, Row, Spinner } from "react-bootstrap";
import { BsCheckCircleFill, BsGeoAlt } from "react-icons/bs";
import { getMyAddress, saveMyAddress } from "../../services/addressService";
import { useI18n } from "../../context/I18nContext";

const empty = {
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "BG",
  phone: "",
};

export default function Addresses() {
  const { t } = useI18n();
  const [model, setModel] = useState(empty);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [ok, setOk] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await getMyAddress();
        if (alive && a) setModel({ ...empty, ...a });
      } catch {
        if (alive) setError(t("account.addrLoadErr"));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (e) => {
    const { name, value } = e.target;
    setOk(false);
    setModel((m) => ({ ...m, [name]: value }));
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setOk(false);

    if (!model.addressLine1.trim() || !model.city.trim() || !model.postalCode.trim() || !model.country.trim()) {
      setError(t("account.addrValidation"));
      return;
    }

    setSaving(true);
    try {
      await saveMyAddress(model);
      setOk(true);
    } catch {
      setError(t("account.addrSaveErr"));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="vstack gap-3">
        <div className="skeleton skeleton-text lg" style={{ width: 200 }} />
        <div className="skeleton" style={{ height: 260, borderRadius: 12 }} />
      </div>
    );
  }

  return (
    <div className="vstack gap-4">
      <div className="d-flex align-items-center gap-3">
        <span className="kpi-icon blue"><BsGeoAlt size={19} /></span>
        <div>
          <div className="section-eyebrow">{t("account.addrEyebrow")}</div>
          <h1 className="h3 fw-bold mb-0">{t("account.addrTitle")}</h1>
        </div>
      </div>

      {ok && (
        <Alert variant="success" className="d-flex align-items-center gap-2 py-2 mb-0">
          <BsCheckCircleFill /> {t("account.addrSaved")}
        </Alert>
      )}
      {error && <Alert variant="danger" className="py-2 mb-0">{error}</Alert>}

      <Form onSubmit={onSubmit} noValidate>
        <Row className="g-3">
          <Col xs={12}>
            <Form.Label>{t("checkout.address1")}</Form.Label>
            <Form.Control
              name="addressLine1"
              placeholder={t("account.addrLine1Placeholder")}
              value={model.addressLine1}
              onChange={onChange}
              required
            />
          </Col>

          <Col xs={12}>
            <Form.Label>{t("checkout.address2")}</Form.Label>
            <Form.Control
              name="addressLine2"
              placeholder={t("account.addrLine2Placeholder")}
              value={model.addressLine2}
              onChange={onChange}
            />
          </Col>

          <Col md={4}>
            <Form.Label>{t("checkout.city")}</Form.Label>
            <Form.Control name="city" value={model.city} onChange={onChange} required />
          </Col>

          <Col md={4}>
            <Form.Label>{t("checkout.state")}</Form.Label>
            <Form.Control name="state" value={model.state} onChange={onChange} />
          </Col>

          <Col md={4}>
            <Form.Label>{t("checkout.postalCode")}</Form.Label>
            <Form.Control name="postalCode" value={model.postalCode} onChange={onChange} required />
          </Col>

          <Col md={6}>
            <Form.Label>{t("checkout.country")}</Form.Label>
            <Form.Control name="country" value={model.country} onChange={onChange} required />
          </Col>

          <Col md={6}>
            <Form.Label>{t("checkout.phone")}</Form.Label>
            <Form.Control name="phone" placeholder="+359 …" value={model.phone} onChange={onChange} />
          </Col>

          <Col xs={12} className="pt-2">
            <Button type="submit" className="btn-brand px-4" disabled={saving}>
              {saving ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                  {t("common.saving")}
                </>
              ) : (
                t("account.saveAddress")
              )}
            </Button>
          </Col>
        </Row>
      </Form>
    </div>
  );
}
