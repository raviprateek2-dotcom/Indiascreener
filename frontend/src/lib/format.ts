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

function isPresent(value: number | string | null | undefined): value is number {
  if (value === null || value === undefined || value === "") return false;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num);
}

function toNum(value: number | string | null | undefined): number {
  return typeof value === "number" ? value : Number(value);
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
  value: number | string | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return `₹${groupIndian(toNum(value), decimals)}`;
}

/**
 * Large amounts on the Indian scale: ₹1.23 Cr / ₹45.60 L.
 * Market caps are stored in rupees, so a listed company lands in
 * crores; anything smaller than a lakh is shown in full rather than as
 * a misleading "0.00 L".
 */
export function formatIndianCurrencyScaled(
  value: number | string | null | undefined,
): string {
  if (!isPresent(value)) return EM_DASH;

  const num = toNum(value);
  const abs = Math.abs(num);
  if (abs >= CRORE) return `₹${groupIndian(num / CRORE, 2)} Cr`;
  if (abs >= LAKH) return `₹${groupIndian(num / LAKH, 2)} L`;
  return `₹${groupIndian(num, 2)}`;
}

/** A ratio with no unit: 24.31 */
export function formatRatio(
  value: number | string | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return groupIndian(toNum(value), decimals);
}

/** A percentage figure: 14.20% */
export function formatPercent(
  value: number | string | null | undefined,
  decimals = 2,
): string {
  if (!isPresent(value)) return EM_DASH;
  return `${groupIndian(toNum(value), decimals)}%`;
}

/**
 * A screener-registry metric value paired with its own `unit` string
 * (see backend/app/services/screener/metrics.py's MetricDef) — used
 * wherever a value's meaning comes from the registry entry picked at
 * runtime (18a's peer percentiles, 18c's editable key-metrics header),
 * rather than a fixed field with a formatter chosen ahead of time like
 * the functions above. "%" and "pp" glue directly to the number; every
 * other unit (x, ₹ cr, days, shares, /9) gets a space before it.
 */
export function formatMetricValue(
  value: number | string | null | undefined,
  unit: string,
): string {
  if (!isPresent(value)) return EM_DASH;
  const rounded = groupIndian(toNum(value), 2);
  if (!unit) return rounded;
  return unit === "%" || unit === "pp" ? `${rounded}${unit}` : `${rounded} ${unit}`;
}

/**
 * How long ago an ISO timestamp was, in the coarsest unit that reads
 * naturally — "3 hours ago", "2 days ago" — for the stale-cache banner
 * (Prompt 19). Returns null (not a fabricated "just now") for
 * unparseable input, so a caller can tell "no timestamp" apart from a
 * genuinely recent one; a negative age (clock skew) clamps to "just
 * now" rather than printing "-2 minutes ago".
 */
export function formatRelativeAge(value: string | null | undefined): string | null {
  if (!value) return null;
  const then = new Date(value).getTime();
  if (Number.isNaN(then)) return null;
  const diffMs = Math.max(0, Date.now() - then);
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

/**
 * Whether an ISO timestamp is old enough to warrant a stale-data
 * warning (StaleDataBanner, Prompt 19). A plain module-level function,
 * not called directly from a component's render body -- `Date.now()`
 * is an impure read, and React's purity rule (rightly) flags calling
 * it inline in render as producing an unstable result. Isolating the
 * impure read to one small function outside any component keeps every
 * caller's render pure-as-far-as-React-can-tell, which is honestly
 * true here too: the component just displays what this function
 * already decided.
 */
export function isStale(
  refreshedAt: string | null | undefined,
  staleAfterHours: number,
): boolean {
  if (!refreshedAt) return false;
  const ageMs = Date.now() - new Date(refreshedAt).getTime();
  if (Number.isNaN(ageMs)) return false;
  return ageMs >= staleAfterHours * 60 * 60 * 1000;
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

/** Formats target price upside percentage with explicit +/- sign: +14.20% */
export function formatUpsidePct(value: number | string | null | undefined): string {
  if (!isPresent(value)) return EM_DASH;
  const num = toNum(value);
  const sign = num > 0 ? "+" : "";
  return `${sign}${groupIndian(num, 2)}%`;
}

/** Returns CSS color classes for consensus labels */
export function getConsensusColor(rating: string | null | undefined): {
  bg: string;
  text: string;
  border: string;
} {
  const r = (rating || "").toLowerCase();
  if (r.includes("strong buy")) {
    return { bg: "bg-consensus-strong-buy/10", text: "text-consensus-strong-buy", border: "border-consensus-strong-buy/30" };
  }
  if (r.includes("buy")) {
    return { bg: "bg-consensus-buy/10", text: "text-consensus-buy", border: "border-consensus-buy/30" };
  }
  if (r.includes("hold") || r.includes("neutral")) {
    return { bg: "bg-consensus-hold/10", text: "text-consensus-hold", border: "border-consensus-hold/30" };
  }
  if (r.includes("strong sell")) {
    return { bg: "bg-consensus-strong-sell/10", text: "text-consensus-strong-sell", border: "border-consensus-strong-sell/30" };
  }
  if (r.includes("sell") || r.includes("bearish")) {
    return { bg: "bg-consensus-sell/10", text: "text-consensus-sell", border: "border-consensus-sell/30" };
  }
  return { bg: "bg-elevated", text: "text-text-secondary", border: "border-border" };
}

/** Returns color styling for IndianAPI risk categories */
export function getRiskColor(category: string | null | undefined): {
  bg: string;
  text: string;
  border: string;
} {
  const c = (category || "").toLowerCase();
  if (c.includes("low")) {
    return { bg: "bg-risk-low/10", text: "text-risk-low", border: "border-risk-low/30" };
  }
  if (c.includes("moderate") || c.includes("balanced")) {
    return { bg: "bg-risk-medium/10", text: "text-risk-medium", border: "border-risk-medium/30" };
  }
  if (c.includes("high") || c.includes("very high")) {
    return { bg: "bg-risk-high/10", text: "text-risk-high", border: "border-risk-high/30" };
  }
  return { bg: "bg-elevated", text: "text-text-secondary", border: "border-border" };
}

