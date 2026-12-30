import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Row, Col, Button, Spinner } from "react-bootstrap";
import {
  BsCartX,
  BsTrash,
  BsArrowLeft,
  BsArrowRight,
  BsShieldCheck,
  BsTruck,
  BsTag,
  BsX,
  BsCartPlus,
} from "react-icons/bs";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../context/I18nContext";
import { validatePromoCode } from "../../services/promoService";
import { getPartRecommendations } from "../../services/productService";
import { formatMoney } from "../../utilities/format";
import { resolveImageUrl, handleImageError } from "../../utilities/image";
import FreeShippingBar from "../../components/FreeShippingBar";
import { estimateOrder } from "../../services/orderService";
import { useQuery } from "@tanstack/react-query";

const DEMO_PROMO_CODES = ["WELCOME10", "GARAGE15", "VIP20"];

export default function Cart() {
  const navigate = useNavigate();
  const { items, add, remove, clear, setQty, count } = useCart();
  const toast = useToast();
  const { t, lang } = useI18n();

  const subtotal = useMemo(
    () =>
      (items || []).reduce(
        (sum, it) => sum + (Number(it.price) || 0) * (Number(it.qty) || 0),
        0
      ),
    [items]
  );

  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState("");

  const discountAmount = appliedPromo?.discountAmount ?? 0;

  const { data: estimate } = useQuery({
    queryKey: [
      "order-estimate",
      (items || []).map((i) => `${i.id}:${i.qty}`).join(","),
      appliedPromo?.code || "",
    ],
    queryFn: () =>
      estimateOrder({
        items: (items || []).map((i) => ({ partId: i.id, quantity: i.qty })),
        promoCode: appliedPromo?.code || null,
      }),
    enabled: (items || []).length > 0,
    staleTime: 15_000,
  });

  const firstItemId = items?.[0]?.id ?? null;

  const { data: rawRecs = [] } = useQuery({
    queryKey: ["cart-cross-sell", firstItemId],
    queryFn: () => getPartRecommendations(firstItemId, 4),
    enabled: firstItemId != null,
    staleTime: 2 * 60_000,
  });

  const crossSell = useMemo(() => {
    const inCart = new Set((items || []).map((i) => String(i.id)));
    return rawRecs.filter((r) => !inCart.has(String(r.id ?? r.Id))).slice(0, 3);
  }, [rawRecs, items]);

  const taxRate = 0.0;
  const shipping = estimate?.shippingCost ?? 0;
  const tax = subtotal * taxRate;
  const total = Math.max(0, subtotal + tax - discountAmount);

  async function applyPromo(codeOverride) {
    const code = String(codeOverride ?? promoInput).trim().toUpperCase();
    setPromoError("");
    if (!code) {
      setPromoError(t("promo.empty"));
      return;
    }
    setPromoLoading(true);
    try {
      const res = await validatePromoCode({ code, subtotal });
      if (!res.valid) {
        setAppliedPromo(null);
        setPromoError(res.message || t("promo.invalid"));
      } else {
        setAppliedPromo(res);
        setPromoInput(res.code);
        toast.success(t("promo.applied", { code: res.code, percent: res.discountPercent }));
        try {
          sessionStorage.setItem("ssp_promo_code", res.code);
        } catch {}
      }
    } catch (err) {
      setAppliedPromo(null);
      const msg = err?.response?.data?.message || err?.response?.data || t("promo.invalid");
      setPromoError(typeof msg === "string" ? msg : t("promo.invalid"));
    } finally {
      setPromoLoading(false);
    }
  }

  function removePromo() {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoError("");
    try {
      sessionStorage.removeItem("ssp_promo_code");
    } catch {}
  }

  function clampQty(v) {
    const n = Number(v);
    if (!Number.isFinite(n)) return 1;
    return Math.max(1, Math.min(99, Math.round(n)));
  }

  if (!items || items.length === 0) {
    return (
      <Container fluid="xl" className="px-3 px-md-4 py-5">
        <div className="empty-state mx-auto" style={{ maxWidth: 520 }}>
          <div className="empty-state-icon">
            <BsCartX size={28} />
          </div>
          <h1 className="h4 fw-bold mb-2">{t("cart.emptyTitle")}</h1>
          <p className="text-muted small mb-4">{t("cart.emptyText")}</p>
          <Button as={Link} to="/products" className="btn-brand px-4">
            {t("home.browseCatalog")} <BsArrowRight className="ms-2" />
          </Button>
        </div>
      </Container>
    );
  }

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      {/* Header + Steps */}
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
        <div>
          <div className="section-eyebrow">{t("cart.eyebrow")}</div>
          <h1 className="h2 fw-bold mb-0">
            {t("cart.title")}{" "}
            <span className="text-muted fw-normal fs-5">({count})</span>
          </h1>
        </div>

        <div className="checkout-steps" aria-label="Checkout progress">
          <span className="checkout-step active">
            <span className="checkout-step-num">1</span> {t("cart.stepCart")}
          </span>
          <span className="checkout-step-sep" />
          <span className="checkout-step">
            <span className="checkout-step-num">2</span> {t("cart.stepCheckout")}
          </span>
          <span className="checkout-step-sep" />
          <span className="checkout-step">
            <span className="checkout-step-num">3</span> {t("cart.stepDone")}
          </span>
        </div>
      </div>

      <Row className="g-4 align-items-start">
        {/* Cart Items */}
        <Col lg={8}>
          <div className="surface-card p-3 p-md-4">
            <div className="d-flex align-items-center justify-content-between pb-3 border-bottom">
              <span className="fw-bold">
                {items.length} {items.length === 1 ? t("common.item") : t("common.items")}
              </span>
              <Button
                variant="link"
                size="sm"
                className="text-danger text-decoration-none p-0 d-inline-flex align-items-center gap-1"
                onClick={clear}
              >
                <BsTrash size={14} /> {t("cart.clearCart")}
              </Button>
            </div>

            <div>
              {items.map((it) => {
                const lineTotal = (Number(it.price) || 0) * (Number(it.qty) || 0);
                const src = resolveImageUrl(it.imageUrl, it.name, it.categoryName);

                return (
                  <div key={it.id} className="cart-item-row">
                    <Link to={`/products/${it.id}`}>
                      <img
                        src={src}
                        alt={it.name}
                        loading="lazy"
                        decoding="async"
                        onError={handleImageError(it.name)}
                        className="cart-item-thumb"
                      />
                    </Link>

                    <div className="min-w-0">
                      <Link
                        to={`/products/${it.id}`}
                        className="fw-bold text-dark d-block text-truncate"
                      >
                        {it.name}
                      </Link>
                      <div className="text-muted small">
                        {it.sku ? `${t("common.sku")}: ${it.sku} · ` : ""}
                        <span className="tabular-nums">
                          {formatMoney(it.price, lang)} {t("cart.each")}
                        </span>
                      </div>
                    </div>

                    <div className="cart-item-actions d-flex align-items-center gap-3">
                      <div className="qty-stepper sm">
                        <button
                          type="button"
                          onClick={() => setQty(it.id, Math.max(1, (Number(it.qty) || 1) - 1))}
                          aria-label={t("product.decreaseQty")}
                        >
                          −
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={it.qty}
                          onChange={(e) => setQty(it.id, clampQty(e.target.value))}
                          aria-label={t("product.quantity")}
                        />
                        <button
                          type="button"
                          onClick={() => setQty(it.id, Math.min(99, (Number(it.qty) || 1) + 1))}
                          aria-label={t("product.increaseQty")}
                        >
                          +
                        </button>
                      </div>

                      <div className="text-end" style={{ minWidth: 82 }}>
                        <div className="fw-bold tabular-nums">{formatMoney(lineTotal, lang)}</div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger border-0 rounded-circle d-inline-flex align-items-center justify-content-center"
                        style={{ width: 32, height: 32 }}
                        onClick={() => remove(it.id)}
                        aria-label={t("cart.removeItem")}
                        title={t("cart.removeItem")}
                      >
                        <BsTrash size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-3">
            <Button
              as={Link}
              to="/products"
              variant="outline-secondary"
              className="rounded-pill px-3 btn-sm d-inline-flex align-items-center gap-1"
            >
              <BsArrowLeft size={14} /> {t("cart.continueShopping")}
            </Button>
          </div>

          {/* Smart Cross-Sell Strip */}
          {crossSell.length > 0 && (
            <div className="surface-card p-3 p-md-4 mt-4">
              <div className="section-eyebrow">{t("cart.crossSellEyebrow")}</div>
              <h2 className="h5 fw-bold mb-3">{t("cart.crossSellTitle")}</h2>
              <Row xs={1} sm={3} className="g-3">
                {crossSell.map((rec) => {
                  const rid = rec.id ?? rec.Id;
                  const rname = rec.name ?? rec.Name ?? "Auto Part";
                  const rprice = Number(rec.price ?? rec.Price ?? 0);
                  const rcat = rec.categoryName ?? rec.CategoryName ?? "";
                  const rsku = rec.sku ?? rec.Sku ?? "";
                  return (
                    <Col key={rid}>
                      <div className="cross-sell-card h-100 d-flex flex-column">
                        <Link to={`/products/${rid}`} className="cross-sell-media">
                          <img
                            src={resolveImageUrl(rec.imageUrl ?? rec.ImageUrl, rname, rcat, rsku)}
                            alt={rname}
                            onError={handleImageError(rname)}
                            className="w-100 h-100 object-fit-cover"
                          />
                        </Link>
                        <div className="p-2 d-flex flex-column flex-grow-1">
                          <Link
                            to={`/products/${rid}`}
                            className="fw-semibold small text-truncate-2 cross-sell-title text-decoration-none mb-2"
                          >
                            {rname}
                          </Link>
                          <div className="mt-auto d-flex align-items-center justify-content-between gap-2">
                            <span className="fw-bold small text-primary tabular-nums">
                              {formatMoney(rprice, lang)}
                            </span>
                            <Button
                              type="button"
                              size="sm"
                              className="btn-brand rounded-pill px-2 py-1 d-inline-flex align-items-center gap-1"
                              style={{ fontSize: "0.74rem" }}
                              onClick={() => {
                                add(rec, 1);
                                toast.success(t("toasts.addedToCart", { name: rname }));
                              }}
                            >
                              <BsCartPlus size={12} /> + {t("common.add")}
                            </Button>
                          </div>
                        </div>
                      </div>
                    </Col>
                  );
                })}
              </Row>
            </div>
          )}
        </Col>

        {/* Summary */}
        <Col lg={4}>
          <div className="summary-sticky">
            <div className="surface-card p-4">
              <h2 className="h5 fw-bold mb-3">{t("cart.summaryTitle")}</h2>

              <FreeShippingBar
                subtotal={subtotal}
                threshold={estimate?.freeShippingThreshold ?? 150}
                remaining={estimate?.remainingForFreeShipping}
                className="mb-3"
              />

              <div className="vstack gap-2 small">
                <div className="d-flex justify-content-between">
                  <span className="text-muted">{t("cart.subtotal", { count })}</span>
                  <span className="fw-semibold tabular-nums">{formatMoney(subtotal, lang)}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">{t("cart.tax")}</span>
                  <span className="tabular-nums">{formatMoney(tax, lang)}</span>
                </div>
                <div className="d-flex justify-content-between">
                  <span className="text-muted">{t("cart.shipping")}</span>
                  <span className="text-success fw-semibold">{t("cart.shippingCalc")}</span>
                </div>
                {appliedPromo && discountAmount > 0 && (
                  <div className="d-flex justify-content-between text-success fw-semibold">
                    <span>{t("promo.discount", { code: appliedPromo.code })}</span>
                    <span className="tabular-nums">−{formatMoney(discountAmount, lang)}</span>
                  </div>
                )}
              </div>

              {/* Promo Code Box */}
              <div className="promo-box mt-3">
                <div className="d-flex align-items-center gap-1 small fw-semibold mb-2">
                  <BsTag className="text-primary" size={14} />
                  <span>{t("promo.label")}</span>
                </div>
                {appliedPromo ? (
                  <div className="promo-applied-pill d-flex align-items-center justify-content-between gap-2">
                    <span className="small fw-semibold">
                      {t("promo.applied", {
                        code: appliedPromo.code,
                        percent: appliedPromo.discountPercent,
                      })}
                    </span>
                    <button
                      type="button"
                      className="btn btn-sm p-0 text-danger border-0 bg-transparent"
                      onClick={removePromo}
                      aria-label={t("promo.remove")}
                    >
                      <BsX size={18} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="input-group input-group-sm">
                      <input
                        type="text"
                        className="form-control text-uppercase"
                        placeholder={t("promo.placeholder")}
                        value={promoInput}
                        onChange={(e) => {
                          setPromoInput(e.target.value.toUpperCase());
                          setPromoError("");
                        }}
                        aria-label={t("promo.label")}
                      />
                      <Button
                        type="button"
                        variant="outline-primary"
                        disabled={promoLoading}
                        onClick={() => applyPromo()}
                      >
                        {promoLoading ? (
                          <Spinner as="span" animation="border" size="sm" />
                        ) : (
                          t("promo.apply")
                        )}
                      </Button>
                    </div>
                    {promoError && <div className="small text-danger mt-1">{promoError}</div>}
                    <div className="d-flex flex-wrap align-items-center gap-1 mt-2">
                      <span className="text-muted" style={{ fontSize: "0.72rem" }}>
                        {t("promo.tryHint")}
                      </span>
                      {DEMO_PROMO_CODES.map((code) => (
                        <button
                          key={code}
                          type="button"
                          className="promo-hint-chip"
                          onClick={() => applyPromo(code)}
                          disabled={promoLoading}
                        >
                          {code}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <hr className="my-3" />

              <div className="d-flex justify-content-between align-items-baseline mb-4">
                <span className="fw-bold">{t("cart.total")}</span>
                <span className="h4 fw-bold mb-0 tabular-nums">{formatMoney(total, lang)}</span>
              </div>

              <div className="d-grid gap-2">
                <Button size="lg" className="btn-brand" onClick={() => navigate("/checkout")}>
                  {t("cart.proceedCheckout")} <BsArrowRight className="ms-2" />
                </Button>
              </div>

              <div className="vstack gap-2 mt-4 pt-3 border-top small text-muted">
                <div className="d-flex align-items-center gap-2">
                  <BsTruck className="text-primary flex-shrink-0" />
                  <span>{t("cart.perk1")}</span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <BsShieldCheck className="text-success flex-shrink-0" />
                  <span>{t("cart.perk2")}</span>
                </div>
              </div>
            </div>
          </div>
        </Col>
      </Row>
    </Container>
  );
}
