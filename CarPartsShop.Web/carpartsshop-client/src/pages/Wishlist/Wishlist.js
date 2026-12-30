import { Container, Row, Col, Button } from "react-bootstrap";
import { Link } from "react-router-dom";
import { BsHeart, BsTrash, BsArrowRight, BsCartPlus } from "react-icons/bs";
import { useWishlist } from "../../context/WishlistContext";
import { useCart } from "../../context/CartContext";
import { useToast } from "../../context/ToastContext";
import { useI18n } from "../../context/I18nContext";
import ProductCard from "../../components/ProductCard";

export default function Wishlist() {
  const { items, count, clear, loading } = useWishlist();
  const { add } = useCart();
  const toast = useToast();
  const { t } = useI18n();

  const inStockItems = items.filter(
    (p) => typeof p.quantityInStock !== "number" || p.quantityInStock > 0
  );

  function handleMoveAllToCart() {
    if (!inStockItems.length) {
      toast.warning(t("wishlist.noInStock"));
      return;
    }
    inStockItems.forEach((p) => add(p, 1));
    toast.success(t("wishlist.movedAll", { count: inStockItems.length }));
  }

  return (
    <Container fluid="xl" className="px-3 px-md-4 py-4">
      <div className="d-flex flex-wrap justify-content-between align-items-end gap-3 mb-4">
        <div>
          <div className="section-eyebrow">{t("wishlist.eyebrow")}</div>
          <h1 className="h2 fw-bold mb-1">
            {t("wishlist.title")}{" "}
            {count > 0 && <span className="text-muted fw-normal fs-5">({count})</span>}
          </h1>
          <div className="text-muted small">{t("wishlist.subtitle")}</div>
        </div>

        {count > 0 && (
          <div className="d-flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="btn-brand rounded-pill px-3 d-inline-flex align-items-center gap-1"
              onClick={handleMoveAllToCart}
            >
              <BsCartPlus size={14} /> {t("wishlist.moveAllToCart")}
            </Button>
            <Button
              type="button"
              variant="outline-danger"
              size="sm"
              className="rounded-pill px-3 d-inline-flex align-items-center gap-1"
              onClick={clear}
            >
              <BsTrash size={13} /> {t("wishlist.clearAll")}
            </Button>
          </div>
        )}
      </div>

      {loading && items.length === 0 ? (
        <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Col key={i}>
              <div className="product-card p-0">
                <div className="skeleton" style={{ aspectRatio: "4 / 3", borderRadius: 0 }} />
                <div className="p-3 vstack gap-2">
                  <div className="skeleton skeleton-text" style={{ width: "45%" }} />
                  <div className="skeleton skeleton-text lg" style={{ width: "86%" }} />
                </div>
              </div>
            </Col>
          ))}
        </Row>
      ) : items.length === 0 ? (
        <div className="empty-state mx-auto" style={{ maxWidth: 520 }}>
          <div className="empty-state-icon">
            <BsHeart size={26} />
          </div>
          <h2 className="h4 fw-bold mb-2">{t("wishlist.emptyTitle")}</h2>
          <p className="text-muted small mb-4">{t("wishlist.emptyText")}</p>
          <Button as={Link} to="/products" className="btn-brand px-4">
            {t("home.browseCatalog")} <BsArrowRight className="ms-2" />
          </Button>
        </div>
      ) : (
        <Row xs={1} sm={2} md={3} lg={4} className="g-3 g-md-4">
          {items.map((p, idx) => (
            <Col key={p.id}>
              <ProductCard product={p} onAdd={add} staggerIndex={idx} />
            </Col>
          ))}
        </Row>
      )}
    </Container>
  );
}
