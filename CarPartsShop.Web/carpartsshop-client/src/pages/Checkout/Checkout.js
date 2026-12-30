import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Container, Row, Col, Alert, Button, Spinner, Badge } from "react-bootstrap";
import {
  BsCheck2,
  BsGeoAlt,
  BsTruck,
  BsCashCoin,
  BsCreditCard2Front,
  BsArrowLeft,
  BsShieldLock,
} from "react-icons/bs";
import { placeOrder } from "../../services/orderService";
import { getMyAddress } from "../../services/addressService";
import { getPaymentConfig, createCheckoutSession } from "../../services/paymentService";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useI18n } from "../../context/I18nContext";
import { formatMoney } from "../../utilities/format";
import VirtualCardPreview from "../../components/VirtualCardPreview";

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
  const { t, lang } = useI18n();

  const [loading, setLoading] = useState(true);
  const [savedAddress, setSavedAddress] = useState(null);
  const [useSaved, setUseSaved] = useState(true);
  const [override, setOverride] = useState(emptyOverride);
  const [shipping, setShipping] = useState("Standard");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [demoCard, setDemoCard] = useState({ name: "", number: "", expiry: "", cvv: "" });
  const [placing, setPlacing] = useState(false);
  const [redirectingStripe, setRedirectingStripe] = useState(false);
  const [error, setError] = useState("");

  const { data: paymentConfig } = useQuery({
    queryKey: ["payment-config"],
    queryFn: getPaymentConfig,
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const stripeEnabled = Boolean(paymentConfig?.stripeEnabled);

  useEffect(() => {
    if (!stripeEnabled && paymentMethod === "Stripe") {
      setPaymentMethod("Cash");
    }
  }, [stripeEnabled, paymentMethod]);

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

    const selectedMethod =
      paymentMethod === "Stripe" && stripeEnabled
        ? "Stripe"
        : paymentMethod === "DemoCard"
        ? "DemoCard"
        : "Cash";

    try {
      const res = await placeOrder({
        items: cartRows,
        useSavedAddress: useSaved,
        addressOverride: useSaved ? null : override,
        shippingMethod: shipping,
        paymentMethod: selectedMethod,
      });

      const orderId = res?.id;

      if (selectedMethod === "Stripe" && orderId) {
        setRedirectingStripe(true);
        try {
          const basePath = (import.meta.env.BASE_URL || "/").replace(/\/$/, "");
          const origin = window.location.origin;
          const successUrl = `${origin}${basePath}/account/orders/${orderId}?payment=success`;
          const cancelUrl = `${origin}${basePath}/account/orders/${orderId}?payment=cancelled`;
          const session = await createCheckoutSession({ orderId, successUrl, cancelUrl });
          if (session?.url) {
            clearCart();
            window.location.assign(session.url);
            return;
          }
          throw new Error("Stripe session URL missing.");
        } catch {
          setRedirectingStripe(false);
          clearCart();
          navigate(`/account/orders/${orderId}`, {
            replace: true,
            state: {
              order: res,
              paymentWarning: t("checkout.stripeError", { id: orderId }),
            },
          });
          return;
        }
      }

      clearCart();
      navigate("/account/orders", { replace: true, state: { placedOrderId: orderId } });
    } catch (err) {
      const msg =
        err?.response?.data?.title ||
        err?.response?.data ||
        err?.message ||
        t("checkout.placeError");
      setError(typeof msg === "string" ? msg : t("checkout.placeError"));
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
          <h2 className="h4 fw-bold mb-2">{t("checkout.emptyTitle")}</h2>
          <p className="text-muted small mb-4">{t("checkout.emptyText")}</p>
          <Button as={Link} to="/products" className="btn-brand px-4">
            {t("home.browseCatalog")}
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
          <div className="section-eyebrow">{t("checkout.eyebrow")}</div>
          <h1 className="h2 fw-bold mb-0">{t("checkout.title")}</h1>
        </div>

        <div className="checkout-steps" aria-label="Checkout progress">
          <Link to="/cart" className="checkout-step done text-decoration-none">
            <span className="checkout-step-num"><BsCheck2 size={14} /></span> {t("cart.stepCart")}
          </Link>
          <span className="checkout-step-sep" />
          <span className="checkout-step active">
            <span className="checkout-step-num">2</span> {t("cart.stepCheckout")}
          </span>
          <span className="checkout-step-sep" />
          <span className="checkout-step">
            <span className="checkout-step-num">3</span> {t("cart.stepDone")}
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
                <h2 className="h5 fw-bold mb-0">{t("checkout.deliveryTitle")}</h2>
              </div>

              <div className="vstack gap-3">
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
                        {t("checkout.useSaved")}
                        {!savedAddress && (
                          <span className="text-muted fw-normal"> {t("checkout.noneSaved")}</span>
                        )}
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
                            <div className="text-muted">
                              {t("checkout.phone")}: {savedAddress.phone}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="small text-muted mt-1">
                          {t("checkout.noSavedHint")}{" "}
                          <Link to="/account/addresses">{t("common.account")} → {t("account.addresses")}</Link>.
                        </div>
                      )}
                    </div>
                  </div>
                </label>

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
                    <span className="fw-semibold">{t("checkout.enterDifferent")}</span>
                  </div>
                </label>

                {!useSaved && (
                  <div className="border rounded-3 p-3 bg-light animate-fade-up">
                    <div className="row g-3">
                      <div className="col-md-6">
                        <label className="form-label">{t("checkout.firstName")}</label>
                        <input
                          className="form-control"
                          name="firstName"
                          value={override.firstName}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">{t("checkout.lastName")}</label>
                        <input
                          className="form-control"
                          name="lastName"
                          value={override.lastName}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">{t("checkout.address1")}</label>
                        <input
                          className="form-control"
                          name="addressLine1"
                          value={override.addressLine1}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-12">
                        <label className="form-label">{t("checkout.address2")}</label>
                        <input
                          className="form-control"
                          name="addressLine2"
                          value={override.addressLine2}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">{t("checkout.city")}</label>
                        <input
                          className="form-control"
                          name="city"
                          value={override.city}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">{t("checkout.state")}</label>
                        <input
                          className="form-control"
                          name="state"
                          value={override.state}
                          onChange={onChangeOverride}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">{t("checkout.postalCode")}</label>
                        <input
                          className="form-control"
                          name="postalCode"
                          value={override.postalCode}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">{t("checkout.country")}</label>
                        <input
                          className="form-control"
                          name="country"
                          value={override.country}
                          onChange={onChangeOverride}
                          required={!useSaved}
                        />
                      </div>
                      <div className="col-md-6">
                        <label className="form-label">{t("checkout.phone")}</label>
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
                <h2 className="h5 fw-bold mb-0">{t("checkout.shippingTitle")}</h2>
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
                        <div className="fw-semibold">{t("checkout.standard")}</div>
                        <div className="small text-muted">{t("checkout.standardDesc")}</div>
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
                        <div className="fw-semibold">{t("checkout.express")}</div>
                        <div className="small text-muted">{t("checkout.expressDesc")}</div>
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
                <h2 className="h5 fw-bold mb-0">{t("checkout.paymentTitle")}</h2>
              </div>

              <div className="vstack gap-3">
                {stripeEnabled && (
                  <label
                    htmlFor="pmStripe"
                    className={`option-card d-block${paymentMethod === "Stripe" ? " is-selected" : ""}`}
                  >
                    <div className="d-flex align-items-start gap-2">
                      <input
                        className="form-check-input mt-1"
                        type="radio"
                        id="pmStripe"
                        name="paymentMethod"
                        value="Stripe"
                        checked={paymentMethod === "Stripe"}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                      />
                      <div className="flex-grow-1">
                        <div className="d-flex flex-wrap align-items-center gap-2">
                          <BsCreditCard2Front className="text-primary" size={16} />
                          <span className="fw-semibold">{t("checkout.stripeTitle")}</span>
                          <Badge bg="primary" pill className="fw-semibold" style={{ fontSize: "0.7rem" }}>
                            {t("checkout.stripeBadge")}
                          </Badge>
                        </div>
                        <div className="small text-muted mt-1">{t("checkout.stripeDesc")}</div>
                      </div>
                    </div>
                  </label>
                )}

                <label
                  htmlFor="pmDemoCard"
                  className={`option-card d-block${paymentMethod === "DemoCard" ? " is-selected" : ""}`}
                >
                  <div className="d-flex align-items-start gap-2">
                    <input
                      className="form-check-input mt-1"
                      type="radio"
                      id="pmDemoCard"
                      name="paymentMethod"
                      value="DemoCard"
                      checked={paymentMethod === "DemoCard"}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                    />
                    <div className="flex-grow-1">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <BsCreditCard2Front className="text-primary" size={16} />
                        <span className="fw-semibold">{t("checkout.demoCardTitle")}</span>
                        <Badge bg="warning" text="dark" pill className="fw-semibold" style={{ fontSize: "0.68rem" }}>
                          {t("checkout.demoBadge")}
                        </Badge>
                      </div>
                      <div className="small text-muted mt-1">{t("checkout.demoCardDesc")}</div>
                    </div>
                  </div>
                </label>

                {paymentMethod === "DemoCard" && (
                  <VirtualCardPreview
                    card={demoCard}
                    onChange={setDemoCard}
                    onFillTest={() =>
                      setDemoCard({
                        name: "ALEX PETROV",
                        number: "4242 4242 4242 4242",
                        expiry: "12/28",
                        cvv: "123",
                      })
                    }
                  />
                )}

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
                      <div className="fw-semibold">{t("checkout.cashTitle")}</div>
                      <div className="small text-muted">{t("checkout.cashDesc")}</div>
                    </div>
                  </div>
                </label>
              </div>
            </div>

            <div>
              <Button
                as={Link}
                to="/cart"
                variant="outline-secondary"
                size="sm"
                className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
              >
                <BsArrowLeft size={14} /> {t("checkout.backToCart")}
              </Button>
            </div>
          </Col>

          {/* Right column: Sticky Order Summary */}
          <Col lg={4}>
            <div className="summary-sticky">
              <div className="surface-card p-4">
                <h2 className="h5 fw-bold mb-3">{t("checkout.summaryTitle")}</h2>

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
                          <div className="text-muted">
                            {t("common.qty")}: {qty}
                          </div>
                        </div>
                        <div className="fw-semibold tabular-nums flex-shrink-0">
                          {formatMoney(price * qty, lang)}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="d-flex justify-content-between small text-muted mb-2">
                  <span>{t("cart.shipping")} ({shipping === "Express" ? t("checkout.express") : t("checkout.standard")})</span>
                  <span>{t("checkout.shippingConfirm")}</span>
                </div>

                <hr />

                <div className="d-flex justify-content-between align-items-baseline mb-4">
                  <span className="fw-bold">{t("checkout.itemsTotal")}</span>
                  <span className="h4 fw-bold mb-0 tabular-nums">{formatMoney(total, lang)}</span>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  className="btn-brand w-100"
                  disabled={!canPlace || placing || redirectingStripe}
                >
                  {redirectingStripe ? (
                    <>
                      <Spinner as="span" animation="border" size="sm" className="me-2" />
                      {t("checkout.redirectingStripe")}
                    </>
                  ) : placing ? (
                    <>
                      <Spinner as="span" animation="border" size="sm" className="me-2" />
                      {t("checkout.placing")}
                    </>
                  ) : paymentMethod === "Stripe" && stripeEnabled ? (
                    t("checkout.payWithCard")
                  ) : (
                    t("checkout.placeOrder")
                  )}
                </Button>

                {!canPlace && (
                  <div className="small text-muted text-center mt-2">
                    {useSaved ? t("checkout.needSavedAddr") : t("checkout.needFields")}
                  </div>
                )}

                <div className="d-flex align-items-center justify-content-center gap-2 small text-muted mt-3">
                  <BsShieldLock className="text-success" />
                  <span>{t("checkout.protected")}</span>
                </div>
              </div>
            </div>
          </Col>
        </Row>
      </form>
    </Container>
  );
}
