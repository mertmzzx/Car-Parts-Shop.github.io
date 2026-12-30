import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { translations } from "./translations";

const STORAGE_KEY = "adm_lang";
const I18nContext = createContext(null);

function resolvePath(obj, path) {
  return path.split(".").reduce((acc, part) => (acc && acc[part] !== undefined ? acc[part] : undefined), obj);
}

function interpolate(str, vars) {
  if (typeof str !== "string" || !vars) return str;
  return str.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    vars[key] !== undefined && vars[key] !== null ? String(vars[key]) : ""
  );
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved === "bg" || saved === "en" ? saved : "en";
    } catch {
      return "en";
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // ignore storage errors
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const setLang = useCallback((next) => {
    setLangState(next === "bg" ? "bg" : "en");
  }, []);

  const toggleLang = useCallback(() => {
    setLangState((prev) => (prev === "bg" ? "en" : "bg"));
  }, []);

  const t = useCallback(
    (key, vars) => {
      const dict = translations[lang] || translations.en;
      const val = resolvePath(dict, key) ?? resolvePath(translations.en, key) ?? key;
      return typeof val === "string" ? interpolate(val, vars) : val;
    },
    [lang]
  );

  const locale = lang === "bg" ? "bg-BG" : "en-IE";

  const formatMoney = useCallback(
    (amount) => {
      const num = Number(amount || 0);
      return num.toLocaleString(locale, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
    },
    [locale]
  );

  const formatCurrency = useCallback(
    (amount) => {
      const num = Number(amount || 0);
      try {
        return new Intl.NumberFormat(locale, {
          style: "currency",
          currency: "EUR",
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }).format(num);
      } catch {
        return `€${formatMoney(num)}`;
      }
    },
    [locale, formatMoney]
  );

  const value = useMemo(
    () => ({ lang, setLang, toggleLang, t, locale, formatMoney, formatCurrency }),
    [lang, setLang, toggleLang, t, locale, formatMoney, formatCurrency]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useI18n must be used within I18nProvider");
  }
  return ctx;
}
