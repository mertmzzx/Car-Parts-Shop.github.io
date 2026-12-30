import { Modal, Button, Table, Badge } from "react-bootstrap";
import { Link } from "react-router-dom";
import {
  BsArrowLeftRight,
  BsCartPlus,
  BsStarFill,
  BsTrash,
  BsX,
} from "react-icons/bs";
import { useCompare } from "../context/CompareContext";
import { useCart } from "../context/CartContext";
import { useI18n } from "../context/I18nContext";
import { resolveImageUrl, handleImageError } from "../utilities/image";
import { formatMoney, formatVehicleFitment } from "../utilities/format";

export default function CompareBar() {
  const { items, count, max, isOpen, remove, clear, openModal, closeModal } = useCompare();
  const { add } = useCart();
  const { t, lang } = useI18n();

  if (count === 0) return null;

  return (
    <>
      {/* Sticky bottom compare bar (only shown when ≥1 item selected) */}
      <div className="compare-bar no-print" role="region" aria-label={t("compare.barLabel")}>
        <div className="container-xl d-flex flex-wrap align-items-center justify-content-between gap-2 px-3 px-md-4">
          <div className="d-flex align-items-center gap-2 min-w-0 flex-wrap">
            <span className="compare-bar-title d-inline-flex align-items-center gap-2">
              <BsArrowLeftRight size={15} />
              <span>
                {t("compare.selected", { count, max })}
              </span>
            </span>

            <div className="d-flex align-items-center gap-2 flex-wrap">
              {items.map((it) => (
                <div key={it.id} className="compare-chip">
                  <img
                    src={resolveImageUrl(it.imageUrl, it.name, it.categoryName)}
                    alt={it.name}
                    onError={handleImageError(it.name)}
                  />
                  <span className="text-truncate" style={{ maxWidth: 110 }}>
                    {it.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => remove(it.id)}
                    aria-label={t("compare.remove")}
                    className="compare-chip-x"
                  >
                    <BsX size={14} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 ms-auto">
            <Button
              type="button"
              size="sm"
              variant="outline-light"
              className="rounded-pill px-3"
              onClick={clear}
            >
              <BsTrash size={12} className="me-1" />
              {t("common.clear")}
            </Button>
            <Button
              type="button"
              size="sm"
              className="btn-accent rounded-pill px-3 fw-bold"
              onClick={openModal}
            >
              {t("compare.compareNow")} ({count})
            </Button>
          </div>
        </div>
      </div>

      {/* Side-by-side comparison modal */}
      <Modal show={isOpen} onHide={closeModal} size="xl" centered scrollable>
        <Modal.Header closeButton>
          <Modal.Title className="h5 fw-bold d-inline-flex align-items-center gap-2">
            <BsArrowLeftRight className="text-primary" />
            {t("compare.modalTitle")}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className="p-0">
          <Table responsive className="compare-table mb-0 align-middle">
            <thead>
              <tr>
                <th className="compare-row-label" style={{ width: 170 }}>
                  {t("compare.attribute")}
                </th>
                {items.map((it) => (
                  <th key={it.id} className="text-center" style={{ minWidth: 210 }}>
                    <div className="position-relative pt-2">
                      <button
                        type="button"
                        className="compare-modal-remove"
                        onClick={() => remove(it.id)}
                        aria-label={t("compare.remove")}
                        title={t("compare.remove")}
                      >
                        <BsX size={15} />
                      </button>
                      <Link to={`/products/${it.id}`} onClick={closeModal} className="d-inline-block mb-2">
                        <img
                          src={resolveImageUrl(it.imageUrl, it.name, it.categoryName)}
                          alt={it.name}
                          onError={handleImageError(it.name)}
                          className="compare-thumb"
                        />
                      </Link>
                      <div>
                        <Link
                          to={`/products/${it.id}`}
                          onClick={closeModal}
                          className="fw-bold small d-block text-truncate-2"
                        >
                          {it.name}
                        </Link>
                      </div>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th className="compare-row-label">{t("compare.price")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center fw-bold fs-5 text-primary tabular-nums">
                    {formatMoney(it.price, lang)}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("specs.brand")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center">
                    {it.brand || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("specs.sku")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center small tabular-nums">
                    {it.sku || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("specs.oemNumber")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center small tabular-nums">
                    {it.oemNumber || "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("specs.warranty")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center small">
                    {it.warrantyMonths
                      ? t("specs.warrantyMonths", { months: it.warrantyMonths })
                      : "—"}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("compare.rating")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center small">
                    {it.reviewCount > 0 ? (
                      <span className="d-inline-flex align-items-center gap-1 fw-semibold">
                        <BsStarFill size={12} className="star-filled" />
                        <span className="tabular-nums">{it.averageRating.toFixed(1)}</span>
                        <span className="text-muted">({it.reviewCount})</span>
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("vehicle.compatibility")}</th>
                {items.map((it) => (
                  <td key={it.id} className="text-center small">
                    {formatVehicleFitment(it) || t("vehicle.universalFit")}
                  </td>
                ))}
              </tr>
              <tr>
                <th className="compare-row-label">{t("compare.stock")}</th>
                {items.map((it) => {
                  const stock = it.quantityInStock;
                  const out = typeof stock === "number" && stock <= 0;
                  const low = typeof stock === "number" && stock > 0 && stock <= 5;
                  return (
                    <td key={it.id} className="text-center">
                      {typeof stock === "number" ? (
                        <Badge bg={out ? "danger" : low ? "warning" : "success"} text={low ? "dark" : undefined} pill>
                          {out
                            ? t("common.outOfStock")
                            : low
                            ? t("common.lowStock", { count: stock })
                            : t("common.inStock")}
                        </Badge>
                      ) : (
                        "—"
                      )}
                    </td>
                  );
                })}
              </tr>
              <tr>
                <th className="compare-row-label" />
                {items.map((it) => {
                  const out = typeof it.quantityInStock === "number" && it.quantityInStock <= 0;
                  return (
                    <td key={it.id} className="text-center py-3">
                      <Button
                        size="sm"
                        className="btn-brand rounded-pill px-3 d-inline-flex align-items-center gap-1"
                        disabled={out}
                        onClick={() => add(it)}
                      >
                        <BsCartPlus size={14} />
                        {out ? t("common.soldOut") : t("product.addToCart")}
                      </Button>
                    </td>
                  );
                })}
              </tr>
            </tbody>
          </Table>
        </Modal.Body>
        <Modal.Footer className="d-flex justify-content-between">
          <Button variant="outline-danger" size="sm" onClick={clear}>
            {t("common.clear")}
          </Button>
          <Button variant="secondary" size="sm" onClick={closeModal}>
            {t("common.close")}
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
