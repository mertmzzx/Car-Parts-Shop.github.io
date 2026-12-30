import { useEffect, useState } from "react";
import { Alert, Button, Col, Form, Row, Spinner } from "react-bootstrap";
import { BsCheckCircleFill, BsGeoAlt } from "react-icons/bs";
import { getMyAddress, saveMyAddress } from "../../services/addressService";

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
        if (alive) setError("Could not load your saved address.");
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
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
      setError("Please fill in address line 1, city, postal code, and country.");
      return;
    }

    setSaving(true);
    try {
      await saveMyAddress(model);
      setOk(true);
    } catch {
      setError("Failed to save your address. Please try again.");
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
          <div className="section-eyebrow">Shipping details</div>
          <h1 className="h3 fw-bold mb-0">Delivery Address</h1>
        </div>
      </div>

      {ok && (
        <Alert variant="success" className="d-flex align-items-center gap-2 py-2 mb-0">
          <BsCheckCircleFill /> Address saved successfully. It will be available during checkout.
        </Alert>
      )}
      {error && <Alert variant="danger" className="py-2 mb-0">{error}</Alert>}

      <Form onSubmit={onSubmit} noValidate>
        <Row className="g-3">
          <Col xs={12}>
            <Form.Label>Address line 1 *</Form.Label>
            <Form.Control
              name="addressLine1"
              placeholder="Street name and building number"
              value={model.addressLine1}
              onChange={onChange}
              required
            />
          </Col>

          <Col xs={12}>
            <Form.Label>Address line 2</Form.Label>
            <Form.Control
              name="addressLine2"
              placeholder="Apartment, suite, entrance (optional)"
              value={model.addressLine2}
              onChange={onChange}
            />
          </Col>

          <Col md={4}>
            <Form.Label>City *</Form.Label>
            <Form.Control
              name="city"
              value={model.city}
              onChange={onChange}
              required
            />
          </Col>

          <Col md={4}>
            <Form.Label>State / Region</Form.Label>
            <Form.Control
              name="state"
              value={model.state}
              onChange={onChange}
            />
          </Col>

          <Col md={4}>
            <Form.Label>Postal code *</Form.Label>
            <Form.Control
              name="postalCode"
              value={model.postalCode}
              onChange={onChange}
              required
            />
          </Col>

          <Col md={6}>
            <Form.Label>Country *</Form.Label>
            <Form.Control
              name="country"
              value={model.country}
              onChange={onChange}
              required
            />
          </Col>

          <Col md={6}>
            <Form.Label>Phone</Form.Label>
            <Form.Control
              name="phone"
              placeholder="+359 …"
              value={model.phone}
              onChange={onChange}
            />
          </Col>

          <Col xs={12} className="pt-2">
            <Button type="submit" className="btn-brand px-4" disabled={saving}>
              {saving ? (
                <>
                  <Spinner as="span" animation="border" size="sm" className="me-2" />
                  Saving…
                </>
              ) : (
                "Save Address"
              )}
            </Button>
          </Col>
        </Row>
      </Form>
    </div>
  );
}
