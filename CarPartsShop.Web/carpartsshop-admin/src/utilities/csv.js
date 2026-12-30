/**
 * RFC-4180 safe CSV field escaping.
 * Neutralizes formula-injection risks? No, keep raw data accurate for admin exports,
 * just properly quote values containing commas, quotes, CR, or LF.
 */
function escapeCsvValue(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Generates an RFC-4180 compliant CSV string prefixed with a UTF-8 BOM
 * so Microsoft Excel opens Bulgarian Cyrillic text cleanly.
 *
 * @param {Array<{ key: string, label: string, format?: (val: any, row: object) => any }>} columns
 * @param {Array<object>} rows
 * @returns {string}
 */
export function buildCsvContent(columns, rows) {
  const header = columns.map((col) => escapeCsvValue(col.label)).join(",");
  const body = (rows || []).map((row) =>
    columns
      .map((col) => {
        const raw = row?.[col.key];
        const val = typeof col.format === "function" ? col.format(raw, row) : raw;
        return escapeCsvValue(val);
      })
      .join(",")
  );
  return `\uFEFF${[header, ...body].join("\r\n")}`;
}

/**
 * Triggers a browser download of a UTF-8 BOM CSV file.
 *
 * @param {string} filename
 * @param {Array<{ key: string, label: string, format?: (val: any, row: object) => any }>} columns
 * @param {Array<object>} rows
 */
export function downloadCsv(filename, columns, rows) {
  const content = buildCsvContent(columns, rows);
  const blob = new Blob([content], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename.endsWith(".csv") ? filename : `${filename}.csv`);
  link.style.display = "none";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
