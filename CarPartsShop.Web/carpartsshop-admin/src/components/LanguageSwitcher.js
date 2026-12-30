import { useI18n } from "../i18n/I18nContext";

export default function LanguageSwitcher({ className = "" }) {
  const { lang, setLang } = useI18n();

  return (
    <div
      className={`adm-lang-switch ${className}`.trim()}
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        className={`adm-lang-btn${lang === "bg" ? " is-active" : ""}`}
        aria-pressed={lang === "bg"}
        onClick={() => setLang("bg")}
      >
        BG
      </button>
      <button
        type="button"
        className={`adm-lang-btn${lang === "en" ? " is-active" : ""}`}
        aria-pressed={lang === "en"}
        onClick={() => setLang("en")}
      >
        EN
      </button>
    </div>
  );
}
