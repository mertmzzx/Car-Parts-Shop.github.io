import { describe, expect, it } from "vitest";
import { translations, translateCategoryName } from "../i18n/translations";

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push(full);
    }
  }
  return keys;
}

describe("translateCategoryName", () => {
  it("translates known categories into Bulgarian", () => {
    expect(translateCategoryName("Brakes", "bg")).toBe("Спирачки");
    expect(translateCategoryName("Engine", "bg")).toBe("Двигател");
    expect(translateCategoryName("Lighting", "bg")).toBe("Осветление");
    expect(translateCategoryName("Suspension", "bg")).toBe("Окачване");
    expect(translateCategoryName("Electrical", "bg")).toBe("Електрооборудване");
    expect(translateCategoryName("Filters", "bg")).toBe("Филтри");
  });

  it("keeps original category names in English or for unknown categories", () => {
    expect(translateCategoryName("Brakes", "en")).toBe("Brakes");
    expect(translateCategoryName("Custom Category", "bg")).toBe("Custom Category");
  });
});

describe("translations parity", () => {
  it("has identical top-level sections between en and bg", () => {
    const enSections = Object.keys(translations.en).sort();
    const bgSections = Object.keys(translations.bg).sort();
    expect(bgSections).toEqual(enSections);
  });

  it("has identical nested translation keys between en and bg", () => {
    const enKeys = flattenKeys(translations.en).sort();
    const bgKeys = flattenKeys(translations.bg).sort();
    expect(bgKeys).toEqual(enKeys);
  });
});
