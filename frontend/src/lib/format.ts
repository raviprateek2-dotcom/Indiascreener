/**
 * Display formatting for financial figures.
 *
 * Two rules run through all of this:
 *
 * 1. **Never fabricate a value.** The backend deliberately returns null
 *    rather than 0 for data it hasn't ingested, and that has to survive
 *    to the screen. Every formatter here returns EM_DASH for null or
 *    non-finite input — a visibly absent value, not a plausible-looking
 *    zero a user might act on.
 * 2. **Indian conventions, because the audience is Indian.** Amounts use
 *    the lakh/crore scale and the en-IN digit grouping (1,00,000 not
 *    100,000). Competitors do this; getting it wrong reads as foreign
 *    immediately.
 */

export const EM_DASH = "—";

const CRORE = 1e7;
const LAKH = 1e5;

function isPresent(value: number | null | undefined): value is number {
  return value !== null && value !== undefined && Number.isFinite(value);
}

/** en-IN grouping (1,23,456.78), fixed decimals. */
function groupIndian(value: number, decimals: number): string {
  return value.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** A price or plain rupee amount: ₹1,234.50 */
export function formatCurrency(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return `₹${groupIndian(value, decimals)}`;
}

/**
 * Large amounts on the Indian scale: ₹1.23 Cr / ₹45.60 L.
 * Market caps are stored in rupees, so a Nifty 100 company lands in
 * crores; anything smaller than a lakh is shown in full rather than as
 * a misleading "0.00 L".
 */
export function formatIndianCurrencyScaled(
  value: number | null | undefined,
): string {
  if (!isPresent(value)) return EM_DASH;

  const abs = Math.abs(value);
  if (abs >= CRORE) return `₹${groupIndian(value / CRORE, 2)} Cr`;
  if (abs >= LAKH) return `₹${groupIndian(value / LAKH, 2)} L`;
  return `₹${groupIndian(value, 2)}`;
}

/** A ratio with no unit: 24.31 */
export function formatRatio(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return groupIndian(value, decimals);
}

/** A percentage figure: 14.20% */
export function formatPercent(
  value: number | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return `${groupIndian(value, decimals)}%`;
}

/**
 * ISO date (or datetime) to a readable Indian-format date: 03 Aug 2026.
 * Returns EM_DASH rather than "Invalid Date" for unparseable input.
 */
export function formatDate(value: string | null | undefined): string {
  if (!value) return EM_DASH;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return EM_DASH;
  return parsed.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
