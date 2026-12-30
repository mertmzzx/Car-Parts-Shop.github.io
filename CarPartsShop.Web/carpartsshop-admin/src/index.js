import ReactDOM from "react-dom/client";
import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/index.css";
import "./styles/admin.css";
import App from "./App";
import { AuthProvider } from "./auth/AuthContext";
import { I18nProvider } from "./i18n/I18nContext";
import { ThemeProvider } from "./context/ThemeContext";
import ErrorBoundary from "./components/ErrorBoundary";

// Deploy-safe lazy chunk recovery: reload once if a stale chunk 404s after a new deploy
const PRELOAD_RELOAD_KEY = "adm_vite_preload_reloaded";

window.addEventListener("vite:preloadError", (event) => {
  try {
    if (!sessionStorage.getItem(PRELOAD_RELOAD_KEY)) {
      sessionStorage.setItem(PRELOAD_RELOAD_KEY, "1");
      event.preventDefault();
      window.location.reload();
    }
  } catch {
    // ignore storage errors
  }
});

// Clear the reload guard once the app boots cleanly
try {
  window.setTimeout(() => {
    sessionStorage.removeItem(PRELOAD_RELOAD_KEY);
  }, 5000);
} catch {
  // ignore storage errors
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <ThemeProvider>
    <I18nProvider>
      <ErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    </I18nProvider>
  </ThemeProvider>
);
