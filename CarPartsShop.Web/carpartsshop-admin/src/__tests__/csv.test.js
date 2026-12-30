import { describe, expect, it } from "vitest";
import { buildCsvContent } from "../utilities/csv";

describe("buildCsvContent", () => {
  it("prefixes output with a UTF-8 BOM for Excel compatibility", () => {
    const csv = buildCsvContent([{ key: "name", label: "Name" }], [{ name: "Brake Pad" }]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });

  it("applies RFC-4180 quoting for commas, double quotes, and newlines", () => {
    const columns = [
      { key: "title", label: "Title" },
      { key: "note", label: "Note" },
    ];
    const rows = [
      {
        title: 'Pad, "Ceramic"',
        note: "Line 1\nLine 2",
      },
    ];

    const csv = buildCsvContent(columns, rows);
    const body = csv.slice(1); // strip UTF-8 BOM
    expect(body).toBe('Title,Note\r\n"Pad, ""Ceramic""","Line 1\nLine 2"');
  });

  it("preserves Bulgarian Cyrillic characters verbatim", () => {
    const columns = [
      { key: "sku", label: "Код" },
      { key: "name", label: "Име на част" },
      { key: "status", label: "Статус" },
    ];
    const rows = [
      {
        sku: "BRK-001",
        name: "Керамични спирачни накладки",
        status: "В обработка",
      },
    ];

    const csv = buildCsvContent(columns, rows);
    expect(csv).toContain("\uFEFFКод,Име на част,Статус");
    expect(csv).toContain("BRK-001,Керамични спирачни накладки,В обработка");
  });

  it("handles null, undefined, and formatter callbacks cleanly", () => {
    const columns = [
      { key: "price", label: "Price", format: (v) => Number(v || 0).toFixed(2) },
      { key: "note", label: "Note" },
    ];
    const rows = [{ price: 12.5, note: null }, { price: undefined }];

    const csv = buildCsvContent(columns, rows);
    expect(csv).toBe("\uFEFFPrice,Note\r\n12.50,\r\n0.00,");
  });
});
