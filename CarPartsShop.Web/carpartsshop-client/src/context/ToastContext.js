import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import {
  BsCheckCircleFill,
  BsExclamationTriangleFill,
  BsInfoCircleFill,
  BsXCircleFill,
  BsX,
} from "react-icons/bs";

const ToastCtx = createContext({
  show: () => {},
  success: () => {},
  info: () => {},
  warning: () => {},
  error: () => {},
});

export function useToast() {
  return useContext(ToastCtx);
}

const ICONS = {
  success: BsCheckCircleFill,
  info: BsInfoCircleFill,
  warning: BsExclamationTriangleFill,
  error: BsXCircleFill,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const idRef = useRef(0);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback(
    (message, variant = "info", duration = 2800) => {
      if (!message) return;
      const id = ++idRef.current;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      window.setTimeout(() => {
        dismiss(id);
      }, duration);
    },
    [dismiss]
  );

  const success = useCallback((msg, duration) => show(msg, "success", duration), [show]);
  const info = useCallback((msg, duration) => show(msg, "info", duration), [show]);
  const warning = useCallback((msg, duration) => show(msg, "warning", duration), [show]);
  const error = useCallback((msg, duration) => show(msg, "error", duration), [show]);

  const value = useMemo(
    () => ({ show, success, info, warning, error }),
    [show, success, info, warning, error]
  );

  return (
    <ToastCtx.Provider value={value}>
      {children}
      {toasts.length > 0 && (
        <div className="ssp-toast-stack no-print" role="status" aria-live="polite">
          {toasts.map((toast) => {
            const Icon = ICONS[toast.variant] || BsInfoCircleFill;
            return (
              <div key={toast.id} className={`ssp-toast is-${toast.variant}`}>
                <Icon size={16} className="ssp-toast-icon flex-shrink-0" />
                <span className="ssp-toast-msg">{toast.message}</span>
                <button
                  type="button"
                  className="ssp-toast-close"
                  onClick={() => dismiss(toast.id)}
                  aria-label="Dismiss"
                >
                  <BsX size={16} />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastCtx.Provider>
  );
}
