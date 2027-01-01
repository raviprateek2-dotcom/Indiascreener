import {
  marketSessionStatus,
  type MarketSession,
} from "../ingestion/marketCalendar.js";

export interface ListingEvidence {
  id: number;
  listing_date: string | null;
}
export interface PriceBarsCoverage {
  company_id: number;
  bars: number;
  matched_sessions: number;
}
export interface PriceCoverageWindow {
  start: string;
  end: string;
  sessions: string[];
  unknownSessions: number;
}

export function priceCoverageWindow(
  end: string,
  sessionStatus: (date: string) => MarketSession = marketSessionStatus,
): PriceCoverageWindow {
  const date = new Date(end + "T12:00:00Z");
  if (
    !Number.isFinite(date.getTime()) ||
    date.toISOString().slice(0, 10) !== end
  )
    throw new Error("Invalid coverage cutoff");
  date.setUTCFullYear(date.getUTCFullYear() - 5);
  const start = date.toISOString().slice(0, 10);
  const sessions: string[] = [];
  let unknownSessions = 0;
  for (
    ;
    date.toISOString().slice(0, 10) <= end;
    date.setUTCDate(date.getUTCDate() + 1)
  ) {
    const iso = date.toISOString().slice(0, 10);
    const state = sessionStatus(iso);
    if (state === "TRADING") sessions.push(iso);
    else if (state === "UNKNOWN") unknownSessions++;
  }
  return { start, end, sessions, unknownSessions };
}

/** Counts only the primary master universe, with listing age backed by reviewed
 * identity-matched evidence. Unknown ages and missing bars are never excluded
 * silently; known missing sessions establish a gap despite incomplete calendars. */
export function assessPriceCoverage(
  companies: ListingEvidence[],
  bars: Map<number, PriceBarsCoverage>,
  window: PriceCoverageWindow | null,
  inventoryOk: boolean,
) {
  let eligible = 0,
    recent = 0,
    unknownAge = 0,
    noBars = 0,
    knownGap = 0,
    full = 0,
    unknownCompleteness = 0;
  for (const c of companies) {
    const observed = bars.get(c.id);
    if (inventoryOk && (!observed || observed.bars === 0)) noBars++;
    if (!window || !c.listing_date || c.listing_date > window.end) {
      unknownAge++;
      continue;
    }
    if (c.listing_date > window.start) {
      recent++;
      continue;
    }
    eligible++;
    if (!inventoryOk || window.sessions.length === 0) {
      unknownCompleteness++;
      continue;
    }
    if ((observed?.matched_sessions ?? 0) < window.sessions.length) {
      knownGap++;
      continue;
    }
    if (window.unknownSessions > 0) {
      unknownCompleteness++;
      continue;
    }
    full++;
  }
  const exactEligible = Boolean(
    window &&
    inventoryOk &&
    window.sessions.length &&
    window.unknownSessions === 0 &&
    unknownAge === 0 &&
    eligible > 0,
  );
  return {
    eligible,
    recent,
    unknownAge,
    noBars: inventoryOk ? noBars : null,
    knownGap,
    full,
    unknownCompleteness,
    numerator: exactEligible ? full : null,
    denominator: exactEligible ? eligible : null,
    percent: exactEligible
      ? Number(((full / eligible) * 100).toFixed(1))
      : null,
    state: (knownGap > 0
      ? "PARTIAL"
      : !exactEligible
        ? "UNKNOWN"
        : full === eligible
          ? "COMPLETE"
          : "PARTIAL") as "PARTIAL" | "UNKNOWN" | "COMPLETE",
  };
}

// Receiving rows is not evidence of coverage. An exact eligible denominator
// is necessary for any numerical completeness claim; 90% is a service target,
// not a completed dataset.
export function assessKnownCoverage(
  numerator: number | null,
  denominator: number | null,
) {
  const valid =
    numerator !== null &&
    denominator !== null &&
    Number.isSafeInteger(numerator) &&
    Number.isSafeInteger(denominator) &&
    numerator >= 0 &&
    denominator > 0 &&
    numerator <= denominator;
  return {
    percent: valid
      ? Number(((numerator / denominator) * 100).toFixed(1))
      : null,
    state: (valid
      ? numerator === denominator
        ? "COMPLETE"
        : "PARTIAL"
      : "UNKNOWN") as "COMPLETE" | "PARTIAL" | "UNKNOWN",
  };
}
