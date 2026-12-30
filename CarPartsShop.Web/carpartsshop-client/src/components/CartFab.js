import { Link, useLocation } from "react-router-dom";
import { BsCart3 } from "react-icons/bs";
import { useCart } from "../context/CartContext";
import { useI18n } from "../context/I18nContext";

const HIDDEN_PATHS = ["/login", "/register", "/forgot-password", "/reset-password", "/cart", "/checkout"];

export default function CartFab() {
  const { count } = useCart();
  const { t } = useI18n();
  const location = useLocation();

  if (HIDDEN_PATHS.includes(location.pathname)) return null;

  return (
    <Link
      to="/cart"
      className="cart-fab"
      aria-label={t("nav.cartLabel", { count })}
      title={t("footer.cart")}
    >
      <BsCart3 size={22} />
      {count > 0 && (
        <span key={count} className="cart-fab-badge">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </Link>
  );
}
