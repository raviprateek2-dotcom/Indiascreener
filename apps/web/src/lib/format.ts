export type NumberGrouping = "en-IN" | "en-US";

export function formatNumber(
  value: number | string | null | undefined,
  locale: NumberGrouping = "en-IN",
  maxDigits = 2,
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "—";
  return num.toLocaleString(locale, { maximumFractionDigits: maxDigits });
}

export function formatCurrencyCr(
  value: number | string | null | undefined,
  locale: NumberGrouping = "en-IN",
): string {
  const formatted = formatNumber(value, locale, 2);
  return formatted === "—" ? "—" : `₹ ${formatted} Cr`;
}

export function formatPercent(
  value: number | string | null | undefined,
): string {
  if (value === null || value === undefined || value === "") return "—";
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return "—";
  return `${num.toFixed(2)}%`;
}

export function formatSignedDelta(
  value: number | string | null | undefined,
  suffix = "%",
): {
  text: string;
  tone: "pos" | "neg" | "neutral";
} {
  if (value === null || value === undefined || value === "")
    return { text: "—", tone: "neutral" };
  const num = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(num)) return { text: "—", tone: "neutral" };
  if (num > 0) return { text: `▲ +${num.toFixed(2)}${suffix}`, tone: "pos" };
  if (num < 0) return { text: `▼ ${num.toFixed(2)}${suffix}`, tone: "neg" };
  return { text: `0.00${suffix}`, tone: "neutral" };
}

export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const esc = (cell: string | number | null | undefined) => {
    const raw = String(cell ?? "");
    const neutralized = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
    return `"${neutralized.replace(/"/g, '""')}"`;
  };
  return [
    headers.map(esc).join(","),
    ...rows.map((r) => r.map(esc).join(",")),
  ].join("\n");
}
