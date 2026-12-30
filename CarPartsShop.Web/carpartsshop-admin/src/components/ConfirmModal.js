import { Modal, Button, Spinner } from "react-bootstrap";
import { FiAlertTriangle } from "react-icons/fi";
import { useI18n } from "../i18n/I18nContext";

export default function ConfirmModal({
  show,
  title,
  message,
  confirmLabel,
  cancelLabel,
  variant = "danger",
  busy = false,
  onConfirm,
  onCancel,
}) {
  const { t } = useI18n();

  return (
    <Modal show={show} onHide={busy ? undefined : onCancel} centered backdrop="static">
      <Modal.Header closeButton={!busy}>
        <Modal.Title className="d-flex align-items-center gap-2">
          <span
            className="d-inline-grid"
            style={{
              placeItems: "center",
              width: 32,
              height: 32,
              borderRadius: 9,
              background: variant === "danger" ? "#fff1f2" : "#eef2ff",
              color: variant === "danger" ? "#e11d48" : "#4f46e5",
            }}
          >
            <FiAlertTriangle size={16} aria-hidden="true" />
          </span>
          <span>{title || t("common.confirm")}</span>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="text-secondary" style={{ fontSize: "0.92rem", lineHeight: 1.55 }}>
        {message}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel || t("common.cancel")}
        </Button>
        <Button variant={variant} onClick={onConfirm} disabled={busy}>
          {busy ? (
            <>
              <Spinner size="sm" animation="border" className="me-2" />
              {t("common.working")}
            </>
          ) : (
            confirmLabel || t("common.confirm")
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
