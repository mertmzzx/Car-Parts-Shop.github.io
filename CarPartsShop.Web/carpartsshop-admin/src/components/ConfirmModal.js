import { Modal, Button, Spinner } from "react-bootstrap";
import { FiAlertTriangle } from "react-icons/fi";

export default function ConfirmModal({
  show,
  title = "Confirm action",
  message,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  busy = false,
  onConfirm,
  onCancel,
}) {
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
          <span>{title}</span>
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className="text-secondary" style={{ fontSize: "0.92rem", lineHeight: 1.55 }}>
        {message}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={onConfirm} disabled={busy}>
          {busy ? (
            <>
              <Spinner size="sm" animation="border" className="me-2" />
              Working…
            </>
          ) : (
            confirmLabel
          )}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
