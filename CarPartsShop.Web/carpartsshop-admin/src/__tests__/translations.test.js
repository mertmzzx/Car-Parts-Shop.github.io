import { describe, expect, it } from "vitest";
import { translations } from "../i18n/translations";

function collectLeafKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj || {})) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...collectLeafKeys(v, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

describe("i18n translations (en / bg)", () => {
  it("defines all order status translations in both EN and BG", () => {
    const requiredStatuses = [
      "Pending",
      "Processing",
      "Shipped",
      "Delivered",
      "Cancelled",
      "pending",
      "processing",
      "shipped",
      "delivered",
      "cancelled",
    ];

    for (const status of requiredStatuses) {
      expect(translations.en.status[status], `en.status.${status}`).toBeTruthy();
      expect(translations.bg.status[status], `bg.status.${status}`).toBeTruthy();
      expect(translations.en.status[status]).not.toMatch(/^status\./);
      expect(translations.bg.status[status]).not.toMatch(/^status\./);
    }
  });

  it("maintains exact key parity between EN and BG for core sections", () => {
    const coreSections = [
      "brand",
      "theme",
      "nav",
      "roles",
      "status",
      "common",
      "errorBoundary",
      "dashboard",
      "orders",
      "products",
      "users",
      "reviews",
      "promos",
      "bundles",
      "logs",
      "returns",
      "inbox",
      "questions",
      "palette",
      "shortcuts",
      "attention",
    ];

    for (const section of coreSections) {
      const enKeys = collectLeafKeys(translations.en[section]);
      const bgKeys = collectLeafKeys(translations.bg[section]);
      expect(bgKeys, `key parity for section "${section}"`).toEqual(enKeys);
    }
  });
});
