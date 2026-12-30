import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BsCart3 } from "react-icons/bs";
import { useCart } from "../context/CartContext";
import { useI18n } from "../context/I18nContext";

const HIDDEN_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/cart", "/checkout"];

export default function CartFab() {
  const { count } = useCart();
  const { t } = useI18n();
  const location = useLocation();
  const [showMobile, setShowMobile] = useState(false);

  // Only show floating CartFab on narrow mobile when scrolled past the sticky header
  useEffect(() => {
    const update = () => {
      const isMobile = window.innerWidth < 768;
      setShowMobile(isMobile && window.scrollY > 220);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  if (HIDDEN_PATHS.includes(location.pathname) || !showMobile) return null;

  const label = t(count === 1 ? "nav.cartLabelOne" : "nav.cartLabel", { count });

  return (
    <Link
      to="/cart"
      className="cart-fab d-md-none"
      aria-label={label}
      title={t("footer.cart")}
    >
      <BsCart3 size={20} />
      {count > 0 && (
        <span key={count} className="cart-fab-badge">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
