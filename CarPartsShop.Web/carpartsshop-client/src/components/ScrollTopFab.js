import { useEffect, useState } from "react";
import { BsArrowUp } from "react-icons/bs";
import { useI18n } from "../context/I18nContext";

export default function ScrollTopFab() {
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => setVisible(window.scrollY > 500);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      className="scroll-top-fab no-print"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      aria-label={t("common.backToTop")}
      title={t("common.backToTop")}
    >
      <BsArrowUp size={18} />
    </button>
  );
}
