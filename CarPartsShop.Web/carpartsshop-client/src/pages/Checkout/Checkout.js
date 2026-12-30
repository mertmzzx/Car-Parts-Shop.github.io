import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Row, Col, Alert, Button, Spinner } from "react-bootstrap";
import {
  BsCheck2,
  BsGeoAlt,
  BsTruck,
  BsCashCoin,
  BsArrowLeft,
  BsShieldLock,
} from "react-icons/bs";
import { placeOrder } from "../../services/orderService";
import { getMyAddress } from "../../services/addressService";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { formatMoney } from "../../utilities/format";

const emptyOverride = {
  firstName: "",
  lastName: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  state: "",
  postalCode: "",
  country: "BG",
  phone: "",
};

export default function Checkout() {
  const navigate = useNavigate();
  const { items, total, clearCart } = useCart();
  const { isAuthenticated } = useAuth();

  const [loading, setLoading] = useState(true);
  const [savedAddress, setSavedAddress] = useState(null);
  const [useSaved, setUseSaved] = useState(true);
  const [override, setOverride] = useState(emptyOverride);
  const [shipping, setShipping] = useState("Standard");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { replace: true, state: { from: { pathname: "/checkout" } } });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const a = await getMyAddress();
        if (alive) {
          setSavedAddress(a);
          setUseSaved(!!a);
        }
      } catch {
        if (alive) {
          setSavedAddress(null);
          setUseSaved(false);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Fixed bug: CartContext stores `qty`, not `quantity`
  const cartRows = useMemo(() => {
    return (items || []).map((it) => ({
      partId: it.partId ?? it.id,
      quantity: Math.max(1, Number(it.quantity ?? it.qty ?? 1)),
    }));
  }, [items]);

  const canPlace = useMemo(() => {
    if (!cartRows.length) return false;
    if (useSaved) return !!savedAddress;
    const { addressLine1, city, postalCode, country } = override;
    return !!addressLine1.trim() && !!city.trim() && !!postalCode.trim() && !!country.trim();
  }, [cartRows.length, useSaved, savedAddress, override]);

  const onChangeOverride = (e) => {
    const { name, value } = e.target;
    setOverride((o) => ({ ...o, [name]: value }));
  };

  const place = async (e) => {
    e.preventDefault();
    if (!canPlace || placing) return;
    setPlacing(true);
    setError("");

    try {
      const res = await placeOrder({
        items: cartRows,
        useSavedAddress: useSaved,
        addressOverride: useSaved ? null : override,
        shippingMethod: shipping,
        paymentMethod,
      });
      clearCart();
      navigate("/account/orders", { replace: true, state: { placedOrderId: res?.id } });
    } catch (err) {
      const msg =
        err?.response?.data?.title ||
        err?.response?.data ||
        err?.message ||
        "Failed to place order.";
      setError(typeof msg === "string" ? msg : "Failed to place order.");
    } finally {
      setPlacing(false);
    }
  };

  if (loading) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-4">
        <div className="skeleton skeleton-text lg mb-4" style={{ width: 220 }} />
        <Row className="g-4">
          <Col lg={8}>
            <div className="skeleton" style={{ height: 340, borderRadius: 16 }} />
          </Col>
          <Col lg={4}>
            <div className="skeleton" style={{ height: 260, borderRadius: 16 }} />
          </Col>
        </Row>
      </Container>
    );
  }

  if (!items?.length) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-5">
        <div className="empty-state mx-auto" style={{ maxWidth: 480 }}>
          <h2 className="h4 fw-bold mb-2">Your cart is empty</h2>
          <p className="text-muted small mb-4">Add parts before proceeding to checkout.</p>
          <Button as={Link} to="/products" className="btn-brand px-4">
            Browse Catalog
          </Button>
        </div>
      </Container>
    );
  }

  const savedName = [savedAddress?.firstName, savedAddress?.lastName].filter(Boolean).join(" ");

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Header + Steps */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <div className="section-eyebrow">Complete purchase</div>
          <h1 className="h2 fw-bold mb-0">Checkout</h1>
        </div>

        <div className="checkout-steps" aria-label="Checkout progress">
          <Link to="/cart" className="checkout-step done text-decoration-none">
            <span className="checkout-step-num"><BsCheck2 size={14} /></span> Cart
          </Link>
          <span className="checkout-step-sep" />
          <span className="checkout-step active">
            <span className="checkout-step-num">2</span> Checkout
          </span>
          <span className="checkout-step-sep" />
          <span className="checkout-step">
            <span className="checkout-step-num">3</span> Done
          </span>
        </div>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={place}>
        <Row className="g-4 align-items-start">
          {/* Left column */}
          <Col lg={8} className="vstack gap-4">
            {/* Address section */}
            <div className="surface-card p-3 p-md-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <span className="trust-icon-box" style={{ width: 36, height: 36 }}>
                  <BsGeoAlt size={17} />
                </span>
                <h2 className="h5 fw-bold mb-0">Delivery Address</h2>
              </div>

              <div className="vstack gap-3">
                {/* Saved address option */}
                <label
                  htmlFor="useSaved"
                  className={`option-card d-block${useSaved ? " is-selected" : ""}${
                    !savedAddress ? " is-disabled" : ""
                  }`}
                >
                  <div className="d-flex align-items-start gap-2">
                    <input
                      id="useSaved"
                      className="form-check-input mt-1"
                      type="radio"
                      name="addrMode"
                      checked={useSaved}
                      onChange={() => setUseSaved(true)}
                      disabled={!savedAddress}
                    />
                    <div className="min-w-0">
                      <div className="fw-semibold">
                        Use my saved address
                        {!savedAddress && <span className="text-muted fw-normal"> (none saved)</span>}
                      </div>
                      {savedAddress ? (
                        <div className="small text-secondary mt-1">
                          {savedName && <div className="fw-medium text-dark">{savedName}</div>}
                          <div>{savedAddress.addressLine1}</div>
                          {savedAddress.addressLine2 && <div>{savedAddress.addressLine2}</div>}
                          <div>
                            {[savedAddress.city, savedAddress.state].filter(Boolean).join(", ")}{" "}
                            {savedAddress.postalCode}
                          </div>
                          <div>{savedAddress.country}</div>
                          {savedAddress.phone && (
                            <div className="text-muted">Phone: {savedAddress.phone}</div>
                          )}
                        </div>
                      ) : (
                        <div className="small text-muted mt-1">
                          No address saved yet. Enter one below or save it in{" "}
                          <Link to="/account/addresses">Account → Addresses</Link>.
                        </div>
                      )}
                    </div>
                  </div>
                </label>

                {/* Override option */}
                <label
                  htmlFor="useTemp"
                  className={`option-card d-block${!useSaved ? " is-selected" : ""}`}
                >
                  <div className="d-flex align-items-center gap-2">
                    <input
                      id="useTemp"
                      className="form-check-input"
                      type="radio"
                      name="addrMode"
                      checked={!useSaved}
                      onChange={() => setUseSaved(false)}
                    />
                    <span className="fw-semibold">Enter a different address for this order</span>
                  </div>
                </label>

                {!useSaved && (
                  <div className="border rounded-3 p-3 bg-light animate-fade-up">
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label">First name</label>
                        <input
                          className="form-control"
                          name="firstName"
                          value={override.firstName}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Last name</label>
                        <input
                          className="form-control"
                          name="lastName"
                          value={override.lastName}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Address line 1 *</label>
                        <input
                          className="form-control"
                          name="addressLine1"
                          value={override.addressLine1}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">Address line 2</label>
                        <input
                          className="form-control"
                          name="addressLine2"
                          value={override.addressLine2}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">City *</label>
                        <input
                          className="form-control"
                          name="city"
                          value={override.city}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">State / Region</label>
                        <input
                          className="form-control"
                          name="state"
                          value={override.state}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Postal code *</label>
                        <input
                          className="form-control"
                          name="postalCode"
                          value={override.postalCode}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Country *</label>
                        <input
                          className="form-control"
                          name="country"
                          value={override.country}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">Phone</label>
                        <input
                          className="form-control"
                          name="phone"
                          value={override.phone}
                          onChange={onChangeOverride}
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Shipping section */}
            <div className="surface-card p-3 p-md-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <span className="trust-icon-box" style={{ width: 36, height: 36 }}>
                  <BsTruck size={17} />
                </span>
                <h2 className="h5 fw-bold mb-0">Shipping Method</h2>
              </div>

              <Row className="g-3">
                <Col sm={6}>
                  <label
                    htmlFor="shipStandard"
                    className={`option-card d-block h-100${shipping === "Standard" ? " is-selected" : ""}`}
                  >
                    <div className="d-flex align-items-start gap-2">
                      <input
                        className="form-check-input mt-1"
                        type="radio"
                        id="shipStandard"
                        name="shipping"
                        checked={shipping === "Standard"}
                        onChange={() => setShipping("Standard")}
                      />
                      <div>
                        <div className="fw-semibold">Standard Delivery</div>
                        <div className="small text-muted">Estimated 3–5 business days</div>
                      </div>
                    </div>
                  </label>
                </Col>
                <Col sm={6}>
                  <label
                    htmlFor="shipExpress"
                    className={`option-card d-block h-100${shipping === "Express" ? " is-selected" : ""}`}
                  >
                    <div className="d-flex align-items-start gap-2">
                      <input
                        className="form-check-input mt-1"
                        type="radio"
                        id="shipExpress"
                        name="shipping"
                        checked={shipping === "Express"}
                        onChange={() => setShipping("Express")}
                      />
                      <div>
                        <div className="fw-semibold">Express Courier</div>
                        <div className="small text-muted">Priority 1–2 business days</div>
                      </div>
                    </div>
                  </label>
                </Col>
              </Row>
            </div>

            {/* Payment section */}
            <div className="surface-card p-3 p-md-4">
              <div className="d-flex align-items-center gap-2 mb-3">
                <span className="trust-icon-box" style={{ width: 36, height: 36 }}>
                  <BsCashCoin size={17} />
                </span>
                <h2 className="h5 fw-bold mb-0">Payment Method</h2>
              </div>

              <label
                htmlFor="pmCash"
                className={`option-card d-block${paymentMethod === "Cash" ? " is-selected" : ""}`}
              >
                <div className="d-flex align-items-start gap-2">
                  <input
                    className="form-check-input mt-1"
                    type="radio"
                    id="pmCash"
                    name="paymentMethod"
                    value="Cash"
                    checked={paymentMethod === "Cash"}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                  />
                  <div>
                    <div className="fw-semibold">Cash on Delivery</div>
                    <div className="small text-muted">Pay directly when your order arrives</div>
                  </div>
                </div>
              </label>
            </div>

            <div>
              <Button
                as={Link}
                to="/cart"
                variant="outline-secondary"
                size="sm"
                className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
              >
                <BsArrowLeft size={14} /> Back to cart
              </Button>
            </div>
          </Col>

          {/* Right column: Sticky Order Summary */}
          <Col lg={4}>
            <div className="summary-sticky">
              <div className="surface-card p-4">
                <h2 className="h5 fw-bold mb-3">Order Summary</h2>

                <ul className="list-unstyled vstack gap-2 mb-3">
                  {(items || []).map((it) => {
                    const qty = Number(it.quantity ?? it.qty ?? 1);
                    const price = Number(it.price ?? it.unitPrice ?? 0);
                    return (
                      <li
                        key={it.partId ?? it.id}
                        className="d-flex justify-content-between align-items-start gap-2 pb-2 border-bottom small"
                      >
                        <div className="min-w-0">
                          <div className="fw-semibold text-truncate">{it.name}</div>
                          <div className="text-muted">Qty: {qty}</div>
                        </div>
                        <div className="fw-semibold tabular-nums flex-shrink-0">
                          {formatMoney(price * qty)}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="d-flex justify-content-between small text-muted mb-2">
                  <span>Shipping ({shipping})</span>
                  <span>Confirmed on invoice</span>
                </div>

                <hr />

                <div className="d-flex justify-content-between align-items-baseline mb-4">
                  <span className="fw-bold">Items Total</span>
                  <span className="h4 fw-bold mb-0 tabular-nums">{formatMoney(total)}</span>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="btn-brand w-100"
                  disabled={!canPlace || placing}
                >
                  {placing ? (
                    <>
                      <Spinner as="span" animation="border" size="sm" className="me-2" />
                      Placing order…
                    </>
                  ) : (
                    "Place Order"
                  )}
                </Button>

                {!canPlace && (
                  <div className="small text-muted text-center mt-2">
                    {useSaved
                      ? "Please add a delivery address to continue."
                      : "Fill Address line 1, City, Postal code, and Country."}
                  </div>
                )}

                <div className="d-flex align-items-center justify-content-center gap-2 small text-muted mt-3">
                  <BsShieldLock className="text-success" />
                  <span>Protected order submission</span>
                </div>
              </div>
            </div>
          </Col>
        </Row>
      </form>
    </Container>
  );
}
