import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Row, Col, Button } from "react-bootstrap";
import {
  BsCartX,
  BsTrash,
  BsArrowLeft,
  BsArrowRight,
  BsShieldCheck,
  BsTruck,
} from "react-icons/bs";
import { useCart } from "../../context/CartContext";
import { useI18n } from "../../context/I18nContext";
import { formatMoney } from "../../utilities/format";
import { resolveImageUrl, handleImageError } from "../../utilities/image";

export default function Cart() {
  const navigate = useNavigate();
  const { items, remove, clear, setQty, count } = useCart();
  const { t, lang } = useI18n();

  const subtotal = useMemo(
    () =>
      (items || []).reduce(
        (sum, it) => sum + (Number(it.price) || 0) * (Number(it.qty) || 0),
        0
      ),
    [items]
  );

  const taxRate = 0.0;
  const shipping = 0;
  const tax = subtotal * taxRate;
  const total = subtotal + tax + shipping;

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
                const src = resolveImageUrl(it.imageUrl, it.name);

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
        </Col>

        {/* Summary */}
        <Col lg={4}>
          <div className="summary-sticky">
            <div className="surface-card p-4">
              <h2 className="h5 fw-bold mb-3">{t("cart.summaryTitle")}</h2>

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
