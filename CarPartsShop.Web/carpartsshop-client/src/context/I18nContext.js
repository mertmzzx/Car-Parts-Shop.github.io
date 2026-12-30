import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "../i18n/translations";

const LANG_KEY = "ssp_lang_v1";

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "bg" || saved === "en") return saved;
  } catch {
    // ignore storage errors
  }
  const nav = typeof navigator !== "undefined" ? (navigator.language || "").toLowerCase() : "";
  return nav.startsWith("bg") ? "bg" : "en";
}

function getByPath(obj, key) {
  if (!obj || !key) return undefined;
  return key.split(".").reduce((acc, part) => (acc && typeof acc === "object" ? acc[part] : undefined), obj);
}

const I18nCtx = createContext({
  lang: "en",
  setLang: () => {},
  toggleLang: () => {},
  t: (k) => k,
});

export function useI18n() {
  return useContext(I18nCtx);
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(detectInitialLang);

  const setLang = useCallback((next) => {
    const normalized = next === "bg" ? "bg" : "en";
    setLangState(normalized);
    try {
      localStorage.setItem(LANG_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next = prev === "bg" ? "en" : "bg";
      try {
        localStorage.setItem(LANG_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const t = useCallback(
    (key, vars) => {
      let str = getByPath(translations[lang], key) ?? getByPath(translations.en, key) ?? key;
      if (typeof str === "string" && vars && typeof vars === "object") {
        Object.entries(vars).forEach(([k, v]) => {
          str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
        });
      }
      return str;
    },
    [lang]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t }),
    [lang, setLang, toggleLang, t]
  );

  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>;
}
