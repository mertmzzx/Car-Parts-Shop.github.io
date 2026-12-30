import { svgPlaceholder } from "./image";

export function flyToCart(imgSrc, startEl, cartSelector = ".cart-fab") {
  // Respect reduced motion preference
  if (
    typeof window !== "undefined" &&
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    pulseCart(cartSelector);
    return;
  }

  const cartEl =
    document.querySelector(cartSelector) ||
    document.querySelector(".header-cart-link");

  if (!cartEl || !startEl) return;

  const startBox = startEl.getBoundingClientRect();
  const endBox = cartEl.getBoundingClientRect();

  const size = Math.min(96, Math.max(48, Math.min(startBox.width, startBox.height) * 0.65));
  const startX = startBox.left + startBox.width / 2 - size / 2;
  const startY = startBox.top + startBox.height / 2 - size / 2;
  const endX = endBox.left + endBox.width / 2 - size / 2;
  const endY = endBox.top + endBox.height / 2 - size / 2;

  const img = document.createElement("img");
  img.src = imgSrc || svgPlaceholder("Part");
  img.alt = "";
  img.setAttribute("aria-hidden", "true");
  img.className = "fly-to-cart-ghost";
  img.style.left = `${startX}px`;
  img.style.top = `${startY}px`;
  img.style.width = `${size}px`;
  img.style.height = `${size}px`;
  img.style.transform = "translate3d(0, 0, 0) scale(1) rotate(0deg)";
  img.style.opacity = "0.95";

  document.body.appendChild(img);

  // Trigger animation on next frame using GPU-composited transform
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const dx = endX - startX;
      const dy = endY - startY;
      img.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(0.28) rotate(22deg)`;
      img.style.opacity = "0.25";
    });
  });

  const cleanup = () => {
    img.remove();
    pulseCart(cartSelector);
  };

  img.addEventListener("transitionend", cleanup, { once: true });
  setTimeout(() => {
    if (document.body.contains(img)) cleanup();
  }, 750);
}

function pulseCart(cartSelector) {
  const targets = [
    document.querySelector(cartSelector),
    document.querySelector(".header-cart-link"),
  ].filter(Boolean);

  for (const el of targets) {
    el.classList.remove("cart-pop-anim");
    void el.offsetWidth;
    el.classList.add("cart-pop-anim");
    el.addEventListener(
      "animationend",
      () => el.classList.remove("cart-pop-anim"),
      { once: true }
    );
  }
}
