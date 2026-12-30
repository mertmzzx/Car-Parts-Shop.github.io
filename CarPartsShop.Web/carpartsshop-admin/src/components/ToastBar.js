import { useCallback, useEffect, useRef, useState } from "react";
import { FiCheckCircle, FiAlertCircle, FiInfo, FiAlertTriangle, FiX } from "react-icons/fi";

export function useToasts(defaultDuration = 4200) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef({});

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (timersRef.current[id]) {
      clearTimeout(timersRef.current[id]);
      delete timersRef.current[id];
    }
  }, []);

  const notify = useCallback(
    (message, type = "info", duration = defaultDuration) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      if (duration > 0) {
        timersRef.current[id] = setTimeout(() => {
          dismiss(id);
        }, duration);
      }
      return id;
    },
    [defaultDuration, dismiss]
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach(clearTimeout);
    };
  }, []);

  return { toasts, notify, dismiss };
}

const ICONS = {
  success: { Icon: FiCheckCircle, color: "#059669" },
  error: { Icon: FiAlertCircle, color: "#e11d48" },
  warning: { Icon: FiAlertTriangle, color: "#d97706" },
  info: { Icon: FiInfo, color: "#4f46e5" },
};

export default function ToastBar({ toasts, onDismiss }) {
  if (!toasts?.length) return null;

  return (
    <div className="adm-toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => {
        const cfg = ICONS[t.type] || ICONS.info;
        const { Icon, color } = cfg;
        return (
          <div key={t.id} className={`adm-toast adm-toast-${t.type || "info"}`}>
            <Icon size={18} style={{ color, flexShrink: 0, marginTop: 1 }} aria-hidden="true" />
            <div style={{ lineHeight: 1.4 }}>{t.message}</div>
            <button
              type="button"
              className="adm-toast-close"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(t.id)}
            >
              <FiX />
            </button>
          </div>
        );
      })}
    </div>
  );
}
