import "bootstrap/dist/css/bootstrap.min.css";
import "./styles/global.css";

import React from "react";
import ReactDOM from "react-dom/client";
import App from "./app/App";

const RELOAD_KEY = "ssp_chunk_reload_at";
const APP_BASE = "/Car-Parts-Shop.github.io";

// Guarded one-time reload when a lazy chunk fails after a new deploy
window.addEventListener("vite:preloadError", (event) => {
  event.preventDefault();
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last > 15_000) {
      sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
      window.location.reload();
    }
  } catch {
    window.location.reload();
  }
});

// Restore deep SPA route forwarded by public/404.html on GitHub Pages
try {
  const redirect = sessionStorage.getItem("ssp_spa_redirect");
  if (redirect && redirect.startsWith(APP_BASE) && !redirect.startsWith(`${APP_BASE}/admin`)) {
    sessionStorage.removeItem("ssp_spa_redirect");
    window.history.replaceState(null, "", redirect);
  }
} catch {
  // ignore storage errors
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
