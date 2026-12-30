import { Modal, Button } from "react-bootstrap";
import { FiHelpCircle } from "react-icons/fi";
import { useI18n } from "../i18n/I18nContext";

export default function ShortcutsModal({ show, onClose }) {
  const { t } = useI18n();

  const shortcuts = [
    { keys: ["Ctrl K", "⌘ K"], desc: t("shortcuts.commandPalette") },
    { keys: ["?"], desc: t("shortcuts.help") },
    { keys: ["Esc"], desc: t("shortcuts.closeModal") },
    { keys: ["↑", "↓"], desc: t("shortcuts.navigatePalette") },
    { keys: ["Enter"], desc: t("shortcuts.openSelected") },
  ];

  return (
    <Modal show={show} onHide={onClose} centered>
      <Modal.Header closeButton>
        <Modal.Title className="d-flex align-items-center gap-2">
          <span className="adm-shortcuts-icon" aria-hidden="true">
            <FiHelpCircle size={17} />
          </span>
          <span>{t("shortcuts.title")}</span>
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <p className="small text-muted mb-3">{t("shortcuts.subtitle")}</p>
        <div className="adm-shortcuts-list">
          {shortcuts.map((item, idx) => (
            <div className="adm-shortcut-row" key={idx}>
              <span className="adm-shortcut-desc">{item.desc}</span>
              <span className="adm-shortcut-keys">
                {item.keys.map((k, kIdx) => (
                  <span key={k} className="d-inline-flex align-items-center gap-1">
                    {kIdx > 0 && <span className="small text-muted">/</span>}
                    <kbd className="adm-kbd adm-kbd-lg">{k}</kbd>
                  </span>
                ))}
              </span>
            </div>
          ))}
        </div>
      </Modal.Body>

      <Modal.Footer>
        <Button variant="secondary" size="sm" onClick={onClose}>
          {t("common.close")}
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
