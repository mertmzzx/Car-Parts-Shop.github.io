import { describe, expect, it } from "vitest";
import {
  getCategoryImageUrl,
  resolveImageUrl,
  svgPlaceholder,
} from "../utilities/image";

describe("getCategoryImageUrl", () => {
  it("maps known category names to studio category images", () => {
    expect(getCategoryImageUrl("Brakes")).toMatch(/images\/categories\/brakes\.jpg$/);
    expect(getCategoryImageUrl("Engine Parts")).toMatch(/images\/categories\/engine\.jpg$/);
    expect(getCategoryImageUrl("Lighting")).toMatch(/images\/categories\/lighting\.jpg$/);
    expect(getCategoryImageUrl("Suspension")).toMatch(/images\/categories\/suspension\.jpg$/);
    expect(getCategoryImageUrl("Electrical")).toMatch(/images\/categories\/electrical\.jpg$/);
    expect(getCategoryImageUrl("Filters")).toMatch(/images\/categories\/filters\.jpg$/);
    expect(getCategoryImageUrl("Cooling & AC")).toMatch(/images\/categories\/engine\.jpg$/);
    expect(getCategoryImageUrl("Exhaust")).toMatch(/images\/categories\/engine\.jpg$/);
    expect(getCategoryImageUrl("Body & Mirrors")).toMatch(/images\/categories\/lighting\.jpg$/);
    expect(getCategoryImageUrl("Wipers & Consumables")).toMatch(/images\/categories\/filters\.jpg$/);
  });

  it("infers category images from SKU prefixes", () => {
    expect(getCategoryImageUrl("", "", "BRK-101")).toMatch(/brakes\.jpg$/);
    expect(getCategoryImageUrl("", "", "ENG-202")).toMatch(/engine\.jpg$/);
    expect(getCategoryImageUrl("", "", "FLT-303")).toMatch(/filters\.jpg$/);
    expect(getCategoryImageUrl("", "", "FIL-304")).toMatch(/filters\.jpg$/);
    expect(getCategoryImageUrl("", "", "LGT-404")).toMatch(/lighting\.jpg$/);
    expect(getCategoryImageUrl("", "", "SUS-505")).toMatch(/suspension\.jpg$/);
    expect(getCategoryImageUrl("", "", "ELE-606")).toMatch(/electrical\.jpg$/);
  });

  it("returns null for completely unknown items", () => {
    expect(getCategoryImageUrl("Misc", "Mystery Box", "XYZ-999")).toBeNull();
  });
});

describe("svgPlaceholder", () => {
  it("encodes all hash characters as %23", () => {
    const uri = svgPlaceholder("Brake Pad Set");
    expect(uri.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    expect(uri.includes("#")).toBe(false);
    expect(uri.includes("%23")).toBe(true);
  });
});

describe("resolveImageUrl", () => {
  it("keeps real https URLs untouched", () => {
    const url = "https://cdn.example.com/parts/brake-rotor.jpg";
    expect(resolveImageUrl(url, "Rotor", "Brakes", "BRK-1")).toBe(url);
  });

  it("sanitizes legacy data:image/svg+xml URIs containing raw # when no category match exists", () => {
    const legacy = "data:image/svg+xml;utf8,<svg><rect fill='#fff' stroke='#000'/></svg>";
    const resolved = resolveImageUrl(legacy, "Mystery", "Misc", "XYZ-1");
    expect(resolved.includes("#")).toBe(false);
    expect(resolved.includes("%23fff")).toBe(true);
    expect(resolved.includes("%23000")).toBe(true);
  });

  it("upgrades missing or generic SVG placeholder to studio category image when matched", () => {
    const legacy = "data:image/svg+xml;utf8,<svg><rect fill='#fff'/></svg>";
    expect(resolveImageUrl(legacy, "Ceramic Pads", "Brakes", "BRK-9")).toMatch(
      /images\/categories\/brakes\.jpg$/
    );
    expect(resolveImageUrl(null, "Oil Filter", "", "FLT-2")).toMatch(
      /images\/categories\/filters\.jpg$/
    );
  });
});
