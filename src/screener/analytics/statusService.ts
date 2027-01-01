import { pool } from "../db/pool.js";
import { getAllPricePools, getPricePool } from "../db/pricePool.js";
import {
  assessKnownCoverage,
  assessPriceCoverage,
  priceCoverageWindow,
  type ListingEvidence,
  type PriceBarsCoverage,
} from "./priceCoverage.js";
import { cache } from "../cache/redis.js";
import {
  indiaMarketClock,
  marketSessionStatus,
} from "../ingestion/marketCalendar.js";

export type FreshnessState =
  | "CURRENT"
  | "PENDING_PUBLICATION"
  | "DELAYED"
  | "UNAVAILABLE"
  | "UNKNOWN";
export type CoverageState =
  | "COMPLETE"
  | "PARTIAL"
  | "UNKNOWN"
  | "NOT_APPLICABLE";
export type JobOutcome =
  | "RUNNING"
  | "SUCCEEDED"
  | "PARTIAL"
  | "FAILED"
  | "SKIPPED";

export interface CoverageMetric {
  numerator: number | null;
  denominator: number | null;
  percent: number | null;
  scope: string;
  definition: string;
  asOfDate: string | null;
  state: CoverageState;
  detail?: string;
}

export interface DatasetStatusItem {
  key: string;
  label: string;
  category:
    | "Equities & Fundamentals"
    | "Market Context"
    | "Derivatives & Funds"
    | "Derived & Alerts";
  critical: boolean;
  cadence:
    | "DAILY_MARKET"
    | "WEEKLY"
    | "QUARTERLY"
    | "PERIODIC"
    | "EVENT_DRIVEN";
  source: string;
  asOfDate: string | null;
  ingestedAt: string | null;
  freshness: FreshnessState;
  freshnessReason: string;
  coverage: CoverageMetric;
  rowCount: number | null;
  queryFailed: boolean;
  href: string;
}

export interface NeedsAttentionItem {
  id: string;
  datasetKey: string;
  dimension: "FRESHNESS" | "COVERAGE" | "JOBS";
  severity: "warn" | "error" | "info";
  title: string;
  asOfDate: string | null;
  impact: string;
  actionLabel: string;
  actionHref: string;
}

export interface JobStatusSummary {
  name: string;
  label: string;
  cron: string;
  timeIst: string;
  fn: string;
  scope: string;
  nextExpectedRunAt: string;
  lastObservedRun: {
    executionId: string;
    triggerType: string;
    scheduledFor: string;
    startedAt: string;
    finishedAt: string | null;
    durationMs: number | null;
    outcome: JobOutcome;
    summary: string | null;
    feedOutcomes: Record<string, string>;
  } | null;
  lastSuccessAt: string | null;
  missedRunDetected: boolean;
  missedRunAt: string | null;
  unfinishedRun: boolean;
  state:
    | "HEALTHY"
    | "ATTENTION"
    | "NO_RUNS_OBSERVED"
    | "MISSED"
    | "RUNNING"
    | "UNKNOWN";
}

const STATUS_CACHE_KEY = "system:status:v4";

function toIstDateString(date: Date): string {
  const ist = new Date(date.getTime() + 330 * 60_000);
  return ist.toISOString().slice(0, 10);
}

function daysBetweenDates(a: string, b: string): number {
  const ta = Date.parse(a + "T00:00:00Z");
  const tb = Date.parse(b + "T00:00:00Z");
  if (!Number.isFinite(ta) || !Number.isFinite(tb)) return 999;
  return Math.round((tb - ta) / 86_400_000);
}

function lastTradingDayIst(now: Date): string | null {
  const day = new Date(now);
  const clock = indiaMarketClock(day);
  if (clock.minutes < 18 * 60 + 30) day.setUTCDate(day.getUTCDate() - 1);
  while (true) {
    const { date } = indiaMarketClock(day);
    const session = marketSessionStatus(date);
    if (session === "UNKNOWN") return null;
    if (session === "TRADING") return date;
    day.setUTCDate(day.getUTCDate() - 1);
  }
}

function evaluateFreshness(
  asOfDate: string | null,
  cadence: DatasetStatusItem["cadence"],
  queryFailed: boolean,
  now: Date,
): { state: FreshnessState; reason: string } {
  if (queryFailed)
    return { state: "UNAVAILABLE", reason: "Inventory query failed." };
  if (!asOfDate)
    return { state: "UNKNOWN", reason: "No dated observations recorded yet." };

  const targetDate = lastTradingDayIst(now);
  if (!targetDate)
    return {
      state: "UNKNOWN",
      reason: "Exchange calendar does not cover the expected session.",
    };
  const todayIst = toIstDateString(now);
  const lagDays = daysBetweenDates(asOfDate, targetDate);

  if (cadence === "DAILY_MARKET") {
    if (lagDays <= 0)
      return { state: "CURRENT", reason: `Current through ${asOfDate}.` };
    if (lagDays === 1 && daysBetweenDates(asOfDate, todayIst) <= 2) {
      return {
        state: "PENDING_PUBLICATION",
        reason: `Awaiting latest exchange EOD publication (last ${asOfDate}).`,
      };
    }
    return {
      state: "DELAYED",
      reason: `Behind expected trading session (${asOfDate} vs ${targetDate}).`,
    };
  }
  if (cadence === "WEEKLY") {
    return lagDays <= 8
      ? {
          state: "CURRENT",
          reason: `Within weekly refresh window (${asOfDate}).`,
        }
      : { state: "DELAYED", reason: `Last updated ${asOfDate} (>8 days ago).` };
  }
  if (cadence === "QUARTERLY") {
    return lagDays <= 110
      ? {
          state: "CURRENT",
          reason: `Within quarterly filing cycle (${asOfDate}).`,
        }
      : { state: "DELAYED", reason: `Last quarterly filing ${asOfDate}.` };
  }
  if (cadence === "PERIODIC" || cadence === "EVENT_DRIVEN") {
    return lagDays <= 45
      ? { state: "CURRENT", reason: `Within periodic window (${asOfDate}).` }
      : {
          state: "UNKNOWN",
          reason: `Last recorded update ${asOfDate}; periodic window unverified.`,
        };
  }
  return { state: "UNKNOWN", reason: "Cadence unverified." };
}

export async function invalidateStatusCache(): Promise<void> {
  await cache.set(STATUS_CACHE_KEY, null, 1);
}

export const JOB_DEFS = [
  {
    name: "daily-market-sync",
    label: "Daily Market & Feeds Sync",
    cron: "30 18 * * 1-5",
    timeIst: "18:30 IST Mon–Fri",
    fn: "api/schedules/sync-market",
    scope:
      "Bhavcopy prices, technicals, deals, announcements, SHP, XBRL, indices, FII/DII, VIX, MFs, options, ban list, MTF, SLB, IPOs, MCX",
    graceMinutes: 45,
  },
  {
    name: "daily-market-article",
    label: "Daily Market Mood Article",
    cron: "0 19 * * 1-5",
    timeIst: "19:00 IST Mon–Fri",
    fn: "api/schedules/daily-article",
    scope: "Daily market-mood editorial article in research_articles",
    graceMinutes: 30,
  },
  {
    name: "alert-digest",
    label: "Watchlist & Screen Alert Digest",
    cron: "0 20 * * 1-5",
    timeIst: "20:00 IST Mon–Fri",
    fn: "api/schedules/alert-digest",
    scope: "Watchlist, saved-screen, filing & corporate-action notifications",
    graceMinutes: 30,
  },
  {
    name: "weekly-fundamentals-sync",
    label: "Weekly Fundamentals Refresh",
    cron: "0 8 * * 0",
    timeIst: "08:00 IST Sun",
    fn: "api/schedules/sync-fundamentals",
    scope:
      "Top 20 stalest companies via IndianAPI + mv_company_ttm_ratios refresh",
    graceMinutes: 90,
  },
] as const;

function cronOccurrence(cron: string, from: number, direction: 1 | -1): number {
  // JOB_DEFS uses minute/hour and either a weekday range or a single weekday.
  const [minute, hour, , , weekdays] = cron.split(" ");
  if (minute === undefined || hour === undefined || weekdays === undefined)
    throw new Error("Invalid status cron");
  const [firstDay, lastDay = firstDay] = weekdays.split("-").map(Number);
  if (firstDay === undefined || lastDay === undefined)
    throw new Error("Missing weekdays in status cron");
  const offset = 330 * 60_000;
  const day = new Date(from + offset);
  day.setUTCHours(Number(hour), Number(minute), 0, 0);
  while (true) {
    const weekday = day.getUTCDay();
    const occurrence = day.getTime() - offset;
    if (
      weekday >= firstDay &&
      weekday <= lastDay &&
      (direction === 1 ? occurrence > from : occurrence <= from)
    )
      return occurrence;
    day.setUTCDate(day.getUTCDate() + direction);
  }
}

export async function getRichSystemStatus(bypassCache = false) {
  if (!bypassCache) {
    const cached =
      await cache.get<Awaited<ReturnType<typeof loadSystemStatus>>>(
        STATUS_CACHE_KEY,
      );
    if (cached) return { ...cached, servedFromCache: true };
  }

  return loadSystemStatus();
}

async function loadSystemStatus() {
  const now = new Date();
  const schedules = JOB_DEFS.map((job) => ({
    ...job,
    dueAt: new Date(
      cronOccurrence(job.cron, now.getTime() - job.graceMinutes * 60_000, -1),
    ).toISOString(),
    nextExpectedRunAt: new Date(
      cronOccurrence(job.cron, now.getTime(), 1),
    ).toISOString(),
  }));
  const safeQuery = async <T extends Record<string, unknown>>(
    sql: string,
    params: unknown[] = [],
  ): Promise<{ ok: boolean; rows: T[] }> => {
    try {
      const r = await pool.query<T>(sql, params);
      return { ok: true, rows: r.rows };
    } catch {
      return { ok: false, rows: [] };
    }
  };

  const safePriceStatsQuery = async (): Promise<{
    ok: boolean;
    rows: Array<{ c: number; d: string | null }>;
  }> => {
    const pools = getAllPricePools();
    const results = await Promise.all(
      pools.map(async (p) => {
        try {
          const r = await p.query<{ c: number; d: string | null }>(
            "SELECT COUNT(*)::int AS c, MAX(date)::text AS d FROM price_history",
          );
          return { ok: true, row: r.rows[0] };
        } catch {
          return { ok: false, row: undefined };
        }
      }),
    );
    if (results.some((r) => !r.ok || !r.row)) return { ok: false, rows: [] };
    let total = 0;
    let maxDate: string | null = null;
    for (const r of results) {
      if (!r.ok || !r.row) continue;
      total += r.row.c ?? 0;
      if (r.row.d && (!maxDate || r.row.d > maxDate)) maxDate = r.row.d;
    }
    return { ok: true, rows: [{ c: total, d: maxDate }] };
  };

  const safePrice5yQuery = async () => {
    const end = lastTradingDayIst(now);
    const window = end ? priceCoverageWindow(end) : null;
    const listings = await safeQuery<ListingEvidence & Record<string, unknown>>(
      `SELECT c.id, e.listing_date::text AS listing_date FROM companies c
         LEFT JOIN company_listing_evidence e ON e.company_id = c.id AND e.isin = c.isin
         ORDER BY c.id`,
    );
    if (!listings.ok)
      return { ok: false, total: null, assessment: null, window };
    const assigned = new Map<ReturnType<typeof getPricePool>, number[]>();
    for (const company of listings.rows) {
      const owner = getPricePool(company.id);
      const ids = assigned.get(owner) ?? [];
      ids.push(company.id);
      assigned.set(owner, ids);
    }
    const bars = new Map<number, PriceBarsCoverage>();
    const results = window
      ? await Promise.all(
          [...assigned.entries()].map(async ([owner, ids]) => {
            try {
              const result = await owner.query<PriceBarsCoverage>(
                `SELECT company_id, COUNT(DISTINCT date)::int AS bars,
                  COUNT(DISTINCT date) FILTER (WHERE date = ANY($4::date[]))::int AS matched_sessions
             FROM price_history
            WHERE company_id = ANY($1::int[]) AND date BETWEEN $2::date AND $3::date
            GROUP BY company_id`,
                [ids, window.start, window.end, window.sessions],
              );
              for (const row of result.rows) bars.set(row.company_id, row);
              return true;
            } catch {
              return false;
            }
          }),
        )
      : [false];
    const inventoryOk = results.every(Boolean);
    return {
      ok: inventoryOk,
      total: listings.rows.length,
      assessment: assessPriceCoverage(listings.rows, bars, window, inventoryOk),
      window,
    };
  };

  // Run lightweight aggregates + coverage audits in parallel
  const [
    coStats,
    priceStats,
    price5yStats,
    finStats,
    filingsStats,
    chunksStats,
    flowsStats,
    vixStats,
    optStats,
    banStats,
    mfStats,
    ipoStats,
    mcxStats,
    runsRes,
    monitorRes,
  ] = await Promise.all([
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM companies",
    ),
    safePriceStatsQuery(),
    safePrice5yQuery(),
    safeQuery<{ c: number; cos: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, COUNT(DISTINCT company_id)::int AS cos, MAX(period_end)::text AS d FROM financial_statements",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(date)::text AS d FROM documents_and_filings",
    ),
    safeQuery<{ c: number; docs: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, COUNT(DISTINCT filing_id)::int AS docs, MAX(as_of)::text AS d FROM mcp_filing_chunks",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(flow_date)::text AS d FROM institutional_flows_daily",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(obs_date)::text AS d FROM india_vix_history",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(snapshot_time)::date::text AS d FROM index_option_chains",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(exchange_date)::text AS d FROM fno_ban_list",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(nav_date)::text AS d FROM mutual_fund_schemes",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM ipo_tracker",
    ),
    safeQuery<{ c: number; d: string | null }>(
      "SELECT COUNT(*)::int AS c, MAX(obs_time)::date::text AS d FROM commodity_snapshots",
    ),
    safeQuery<{
      job_name: string;
      execution_id: string;
      trigger_type: string;
      scheduled_for: string;
      started_at: string;
      finished_at: string | null;
      duration_ms: number | null;
      outcome: JobOutcome;
      summary: string | null;
      feed_outcomes: Record<string, string> | null;
    }>(
      `WITH sample AS (
          (SELECT id FROM scheduler_job_runs ORDER BY started_at DESC, id DESC LIMIT 15)
          UNION
          (SELECT DISTINCT ON (job_name) id FROM scheduler_job_runs
           ORDER BY job_name, scheduled_for DESC, started_at DESC, id DESC)
          UNION
          (SELECT DISTINCT ON (job_name) id FROM scheduler_job_runs WHERE outcome = 'SUCCEEDED'
           ORDER BY job_name, scheduled_for DESC, started_at DESC, id DESC)
          UNION
          (SELECT r.id FROM scheduler_job_runs r
           JOIN unnest($1::text[], $2::timestamptz[]) AS due(name, slot)
             ON r.job_name = due.name AND r.scheduled_for = due.slot
           WHERE r.trigger_type IN ('SCHEDULED', 'RETRY'))
        )
        SELECT job_name, execution_id, trigger_type, scheduled_for::text, started_at::text, finished_at::text,
               duration_ms, outcome, summary, feed_outcomes
        FROM scheduler_job_runs JOIN sample USING (id)
        ORDER BY started_at DESC, id DESC`,
      [schedules.map((job) => job.name), schedules.map((job) => job.dueAt)],
    ),
    safeQuery<{ monitoring_started_at: string }>(
      "SELECT monitoring_started_at::text FROM scheduler_monitor_state WHERE id = 1",
    ),
  ]);

  if (
    [
      coStats,
      priceStats,
      finStats,
      filingsStats,
      flowsStats,
      vixStats,
      optStats,
      banStats,
      mfStats,
      ipoStats,
      mcxStats,
      runsRes,
      monitorRes,
    ].every((result) => !result.ok)
  ) {
    throw new Error("Status store unavailable");
  }

  const totalCos = coStats.ok ? (coStats.rows[0]?.c ?? null) : null;
  const p5y = price5yStats.assessment;

  const dailyPriceAsOf = priceStats.ok ? (priceStats.rows[0]?.d ?? null) : null;
  const dailyPriceFresh = evaluateFreshness(
    dailyPriceAsOf,
    "DAILY_MARKET",
    !priceStats.ok,
    now,
  );

  const finAsOf = finStats.ok ? (finStats.rows[0]?.d ?? null) : null;
  const finFresh = evaluateFreshness(finAsOf, "QUARTERLY", !finStats.ok, now);

  const filingsAsOf = filingsStats.ok
    ? (filingsStats.rows[0]?.d ?? null)
    : null;
  const filingsFresh = evaluateFreshness(
    filingsAsOf,
    "DAILY_MARKET",
    !filingsStats.ok,
    now,
  );

  const flowsAsOf = flowsStats.ok ? (flowsStats.rows[0]?.d ?? null) : null;
  const flowsFresh = evaluateFreshness(
    flowsAsOf,
    "DAILY_MARKET",
    !flowsStats.ok,
    now,
  );

  const vixAsOf = vixStats.ok ? (vixStats.rows[0]?.d ?? null) : null;
  const vixFresh = evaluateFreshness(
    vixAsOf,
    "DAILY_MARKET",
    !vixStats.ok,
    now,
  );

  const optAsOf = optStats.ok ? (optStats.rows[0]?.d ?? null) : null;
  const optFresh = evaluateFreshness(
    optAsOf,
    "DAILY_MARKET",
    !optStats.ok,
    now,
  );

  const banAsOf = banStats.ok ? (banStats.rows[0]?.d ?? null) : null;
  const banCount = banStats.ok ? (banStats.rows[0]?.c ?? null) : null;
  const banFresh = evaluateFreshness(
    banAsOf,
    "DAILY_MARKET",
    !banStats.ok,
    now,
  );

  const mfAsOf = mfStats.ok ? (mfStats.rows[0]?.d ?? null) : null;
  const mfFresh = evaluateFreshness(mfAsOf, "DAILY_MARKET", !mfStats.ok, now);

  const ipoAsOf = ipoStats.ok ? (ipoStats.rows[0]?.d ?? null) : null;
  const ipoFresh = evaluateFreshness(
    ipoAsOf,
    "DAILY_MARKET",
    !ipoStats.ok,
    now,
  );

  const mcxAsOf = mcxStats.ok ? (mcxStats.rows[0]?.d ?? null) : null;
  const mcxFresh = evaluateFreshness(
    mcxAsOf,
    "DAILY_MARKET",
    !mcxStats.ok,
    now,
  );

  const datasetsList: DatasetStatusItem[] = [
    {
      key: "price_history",
      label: "Daily Equities Prices & 5Y Chart History",
      category: "Equities & Fundamentals",
      critical: true,
      cadence: "DAILY_MARKET",
      source: "NSE_BHAVCOPY / YAHOO",
      asOfDate: dailyPriceAsOf,
      ingestedAt: null,
      freshness: dailyPriceFresh.state,
      freshnessReason: dailyPriceFresh.reason,
      coverage: (() => {
        const inventoryConsistent =
          price5yStats.ok &&
          totalCos !== null &&
          totalCos === price5yStats.total;
        const audited = inventoryConsistent && p5y;
        return {
          numerator: audited ? p5y.numerator : null,
          denominator: audited ? p5y.denominator : null,
          percent: audited ? p5y.percent : null,
          scope:
            "Verified listing-date eligible companies and expected exchange sessions across their assigned price stores",
          definition: `Known eligible: ${p5y?.eligible ?? "—"}, full 5Y: ${p5y?.full ?? "—"}, known gaps: ${p5y?.knownGap ?? "—"}, recent listings: ${p5y?.recent ?? "—"}, unknown listing age: ${p5y?.unknownAge ?? "—"}, no trailing-window bars: ${p5y?.noBars ?? "—"}, unverified session days: ${price5yStats.window?.unknownSessions ?? "—"}. Incomplete calendar or universe evidence prevents an exact completeness claim.`,
          asOfDate: price5yStats.window?.end ?? null,
          state: audited ? p5y.state : "UNKNOWN",
        };
      })(),
      rowCount: priceStats.ok ? (priceStats.rows[0]?.c ?? null) : null,
      queryFailed: !priceStats.ok,
      href: "/companies",
    },
    {
      key: "financial_statements",
      label: "Financial Statements (Annual & Quarterly)",
      category: "Equities & Fundamentals",
      critical: true,
      cadence: "QUARTERLY",
      source: "NSE_XBRL / INDIANAPI",
      asOfDate: finAsOf,
      ingestedAt: null,
      freshness: finFresh.state,
      freshnessReason: finFresh.reason,
      coverage: {
        numerator: finStats.ok ? (finStats.rows[0]?.cos ?? null) : null,
        denominator: totalCos,
        percent: assessKnownCoverage(
          finStats.ok ? (finStats.rows[0]?.cos ?? null) : null,
          totalCos,
        ).percent,
        scope:
          "Companies with at least 1 reported statement in financial_statements",
        definition:
          "Distinct companies with financial statements / active tracked universe",
        asOfDate: finAsOf,
        state: assessKnownCoverage(
          finStats.ok ? (finStats.rows[0]?.cos ?? null) : null,
          totalCos,
        ).state,
      },
      rowCount: finStats.ok ? (finStats.rows[0]?.c ?? null) : null,
      queryFailed: !finStats.ok,
      href: "/company/TCS",
    },
    {
      key: "documents_and_filings",
      label: "Exchange Filings & Full-Text Indexing",
      category: "Equities & Fundamentals",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "NSE_ANNOUNCEMENTS / PDF_CHUNKS",
      asOfDate: filingsAsOf,
      ingestedAt: null,
      freshness: filingsFresh.state,
      freshnessReason: filingsFresh.reason,
      coverage: (() => {
        const totalFilings = filingsStats.ok
          ? (filingsStats.rows[0]?.c ?? 0)
          : 0;
        const indexedDocs = chunksStats.ok
          ? (chunksStats.rows[0]?.docs ?? 0)
          : 0;
        const coverage = assessKnownCoverage(
          chunksStats.ok ? indexedDocs : null,
          filingsStats.ok ? totalFilings : null,
        );
        return {
          numerator: chunksStats.ok ? indexedDocs : null,
          denominator: filingsStats.ok ? totalFilings : null,
          percent: coverage.percent,
          scope:
            "Indexed full-text PDF filings vs total metadata/title-only records",
          definition:
            "Distinct filing_ids with full-text chunks / total documents_and_filings",
          asOfDate: filingsAsOf,
          state: coverage.state,
        };
      })(),
      rowCount: filingsStats.ok ? (filingsStats.rows[0]?.c ?? null) : null,
      queryFailed: !filingsStats.ok,
      href: "/markets#disclosures",
    },
    {
      key: "institutional_flows_daily",
      label: "Daily FII / DII Institutional Flows",
      category: "Market Context",
      critical: true,
      cadence: "DAILY_MARKET",
      source: "NSE_FII_DII_EOD",
      asOfDate: flowsAsOf,
      ingestedAt: null,
      freshness: flowsFresh.state,
      freshnessReason: flowsFresh.reason,
      coverage: {
        numerator: flowsStats.ok ? (flowsStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "Recent trading-session institutional cash flow rows",
        definition:
          "Stored daily FII & DII rows (denominator is rolling window)",
        asOfDate: flowsAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: flowsStats.ok ? (flowsStats.rows[0]?.c ?? null) : null,
      queryFailed: !flowsStats.ok,
      href: "/markets#flows",
    },
    {
      key: "india_vix_history",
      label: "India VIX Volatility History",
      category: "Market Context",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "YAHOO_INDIAVIX / NSE",
      asOfDate: vixAsOf,
      ingestedAt: null,
      freshness: vixFresh.state,
      freshnessReason: vixFresh.reason,
      coverage: {
        numerator: vixStats.ok ? (vixStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "Historical daily India VIX closing bars",
        definition: "Verified VIX trading-day observations",
        asOfDate: vixAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: vixStats.ok ? (vixStats.rows[0]?.c ?? null) : null,
      queryFailed: !vixStats.ok,
      href: "/markets#indices",
    },
    {
      key: "index_option_chains",
      label: "Index Option Chains (NIFTY / BANKNIFTY)",
      category: "Derivatives & Funds",
      critical: true,
      cadence: "DAILY_MARKET",
      source: "NSE_FO_BHAVCOPY / NSE_OPTION_CHAIN",
      asOfDate: optAsOf,
      ingestedAt: null,
      freshness: optFresh.state,
      freshnessReason: optFresh.reason,
      coverage: {
        numerator: optStats.ok ? (optStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "NIFTY & BANKNIFTY active expiry contracts",
        definition:
          "Observed option-chain contract snapshots across active expiries",
        asOfDate: optAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: optStats.ok ? (optStats.rows[0]?.c ?? null) : null,
      queryFailed: !optStats.ok,
      href: "/markets#derivatives",
    },
    {
      key: "fno_ban_list",
      label: "F&O MWPL Ban List",
      category: "Derivatives & Funds",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "NSE_MWPL_BAN",
      asOfDate: banAsOf,
      ingestedAt: null,
      freshness: banFresh.state,
      freshnessReason:
        banCount === 0 && banStats.ok
          ? "No stored ban observations; a dated exchange publication is required to verify a zero-ban session."
          : banFresh.reason,
      coverage: {
        numerator: banCount,
        denominator: null,
        percent: null,
        scope: "NSE F&O securities >= 95% MWPL ban threshold",
        definition:
          "Stored count only; zero rows do not verify a dated zero-ban publication. Failed query returns null.",
        asOfDate: banAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: banCount,
      queryFailed: !banStats.ok,
      href: "/markets#derivatives",
    },
    {
      key: "mutual_fund_schemes",
      label: "Mutual Fund Schemes & NAVs",
      category: "Derivatives & Funds",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "AMFI_NAV_ALL",
      asOfDate: mfAsOf,
      ingestedAt: null,
      freshness: mfFresh.state,
      freshnessReason: mfFresh.reason,
      coverage: {
        numerator: mfStats.ok ? (mfStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "Imported AMFI Growth Direct & Regular schemes",
        definition: "Active AMFI scheme NAV records imported",
        asOfDate: mfAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: mfStats.ok ? (mfStats.rows[0]?.c ?? null) : null,
      queryFailed: !mfStats.ok,
      href: "/markets#ipos-funds",
    },
    {
      key: "ipo_tracker",
      label: "IPO Tracker (Upcoming / Open / Listed)",
      category: "Derivatives & Funds",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "INDIANAPI_IPO",
      asOfDate: ipoAsOf,
      ingestedAt: null,
      freshness: ipoFresh.state,
      freshnessReason: ipoFresh.reason,
      coverage: {
        numerator: ipoStats.ok ? (ipoStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "Indian mainboard & SME IPO pipeline",
        definition:
          "Tracked IPO issues with status, dates, price bands, and subscription",
        asOfDate: ipoAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: ipoStats.ok ? (ipoStats.rows[0]?.c ?? null) : null,
      queryFailed: !ipoStats.ok,
      href: "/markets#ipos-funds",
    },
    {
      key: "commodity_snapshots",
      label: "MCX Commodity Snapshots",
      category: "Derivatives & Funds",
      critical: false,
      cadence: "DAILY_MARKET",
      source: "INDIANAPI_MCX",
      asOfDate: mcxAsOf,
      ingestedAt: null,
      freshness: mcxFresh.state,
      freshnessReason: mcxFresh.reason,
      coverage: {
        numerator: mcxStats.ok ? (mcxStats.rows[0]?.c ?? null) : null,
        denominator: null,
        percent: null,
        scope: "MCX active commodity futures contracts",
        definition: "Latest observed MCX contract prices and open interest",
        asOfDate: mcxAsOf,
        state: "UNKNOWN", // No verified eligible denominator; query success is not completeness.
      },
      rowCount: mcxStats.ok ? (mcxStats.rows[0]?.c ?? null) : null,
      queryFailed: !mcxStats.ok,
      href: "/markets#derivatives",
    },
  ];

  // Build Job Summaries
  const runs = runsRes.ok ? runsRes.rows : [];
  const monitoringStartedAt = monitorRes.ok
    ? (monitorRes.rows[0]?.monitoring_started_at ?? null)
    : null;
  const monitoringSince = monitoringStartedAt
    ? Date.parse(monitoringStartedAt)
    : NaN;
  const jobs: JobStatusSummary[] = schedules.map((jd) => {
    const jobRuns = runs
      .filter((r) => r.job_name === jd.name)
      .sort(
        (a, b) => Date.parse(b.scheduled_for) - Date.parse(a.scheduled_for),
      );
    const lastRun = jobRuns[0] ?? null;
    const lastSuccess = jobRuns.find((r) => r.outcome === "SUCCEEDED") ?? null;
    const dueAt = Date.parse(jd.dueAt);
    const missedRunDetected =
      runsRes.ok &&
      dueAt >= monitoringSince &&
      !jobRuns.some((run) => {
        const slot = Date.parse(run.scheduled_for);
        return (
          (run.trigger_type === "SCHEDULED" || run.trigger_type === "RETRY") &&
          (slot === dueAt ||
            (slot > dueAt &&
              slot <= now.getTime() &&
              run.outcome === "SUCCEEDED"))
        );
      });
    const unfinishedRun =
      lastRun?.outcome === "RUNNING" &&
      now.getTime() >=
        Date.parse(lastRun.started_at) + jd.graceMinutes * 60_000;
    const state: JobStatusSummary["state"] = !runsRes.ok
      ? "UNKNOWN"
      : missedRunDetected
        ? "MISSED"
        : unfinishedRun
          ? "ATTENTION"
          : !lastRun
            ? "NO_RUNS_OBSERVED"
            : lastRun.outcome === "RUNNING"
              ? "RUNNING"
              : lastRun.outcome === "SUCCEEDED"
                ? "HEALTHY"
                : "ATTENTION";

    return {
      name: jd.name,
      label: jd.label,
      cron: jd.cron,
      timeIst: jd.timeIst,
      fn: jd.fn,
      scope: jd.scope,
      nextExpectedRunAt: jd.nextExpectedRunAt,
      lastObservedRun: lastRun
        ? {
            executionId: lastRun.execution_id,
            triggerType: lastRun.trigger_type,
            scheduledFor: lastRun.scheduled_for,
            startedAt: lastRun.started_at,
            finishedAt: lastRun.finished_at,
            durationMs: lastRun.duration_ms,
            outcome: lastRun.outcome,
            summary: lastRun.summary,
            feedOutcomes: lastRun.feed_outcomes ?? {},
          }
        : null,
      lastSuccessAt:
        lastSuccess?.finished_at ?? lastSuccess?.started_at ?? null,
      missedRunDetected,
      missedRunAt: missedRunDetected ? jd.dueAt : null,
      unfinishedRun,
      state,
    };
  });

  // Independent Headline Dimensions
  const criticalItems = datasetsList.filter((d) => d.critical);
  const freshnessSummary: FreshnessState = criticalItems.some(
    (d) => d.freshness === "UNAVAILABLE",
  )
    ? "UNAVAILABLE"
    : criticalItems.some((d) => d.freshness === "UNKNOWN")
      ? "UNKNOWN"
      : criticalItems.some((d) => d.freshness === "DELAYED")
        ? "DELAYED"
        : criticalItems.some((d) => d.freshness === "PENDING_PUBLICATION")
          ? "PENDING_PUBLICATION"
          : "CURRENT";

  const coverageSummary: CoverageState = datasetsList.some(
    (d) => d.coverage.state === "PARTIAL",
  )
    ? "PARTIAL"
    : datasetsList.some((d) => d.coverage.state === "UNKNOWN")
      ? "UNKNOWN"
      : "COMPLETE";

  const jobsSummary = jobs.some(
    (j) => j.state === "ATTENTION" || j.state === "MISSED",
  )
    ? "ATTENTION_NEEDED"
    : jobs.some((j) => j.state === "UNKNOWN")
      ? "UNKNOWN"
      : jobs.some((j) => j.state === "RUNNING")
        ? "RUNNING"
        : jobs.every((j) => j.state === "NO_RUNS_OBSERVED")
          ? "NO_RUNS_OBSERVED"
          : "HEALTHY";

  const needsAttention: NeedsAttentionItem[] = [];
  for (const d of datasetsList) {
    if (
      d.freshness === "DELAYED" ||
      d.freshness === "UNAVAILABLE" ||
      d.freshness === "UNKNOWN"
    ) {
      needsAttention.push({
        id: `fresh-${d.key}`,
        datasetKey: d.key,
        dimension: "FRESHNESS",
        severity: d.freshness === "UNAVAILABLE" ? "error" : "warn",
        title: `${d.label} is ${d.freshness.toLowerCase()}`,
        asOfDate: d.asOfDate,
        impact: d.freshnessReason,
        actionLabel: "Inspect surface",
        actionHref: d.href,
      });
    }
    if (
      d.coverage.state === "PARTIAL" &&
      (d.key === "price_history" || d.key === "documents_and_filings")
    ) {
      needsAttention.push({
        id: `cov-${d.key}`,
        datasetKey: d.key,
        dimension: "COVERAGE",
        severity: "info",
        title:
          d.key === "price_history"
            ? `Daily prices ${d.freshness === "CURRENT" ? "current" : d.freshness.toLowerCase()} through ${d.asOfDate ?? "latest"} · 5Y chart coverage partial (${d.coverage.percent ?? "—"}%)`
            : `Filings full-text coverage partial (${d.coverage.numerator ?? "—"} / ${d.coverage.denominator ?? "—"} indexed)`,
        asOfDate: d.asOfDate,
        impact: d.coverage.definition,
        actionLabel:
          d.key === "price_history" ? "View companies" : "View filings",
        actionHref: d.href,
      });
    }
  }
  for (const j of jobs) {
    if (j.state === "ATTENTION" || j.state === "MISSED") {
      needsAttention.push({
        id: `job-${j.name}`,
        datasetKey: j.name,
        dimension: "JOBS",
        severity: "warn",
        title: `${j.label} — ${j.missedRunDetected ? "Missed run" : j.unfinishedRun ? "Run did not finish" : j.lastObservedRun?.outcome}`,
        asOfDate:
          (j.missedRunAt ?? j.lastObservedRun?.scheduledFor)?.slice(0, 10) ??
          null,
        impact: j.missedRunDetected
          ? "No scheduled execution was observed within the grace period."
          : j.unfinishedRun
            ? "The execution reported a start but exceeded the grace period without a finish."
            : j.lastObservedRun?.summary ||
              "Scheduled run did not finish cleanly.",
        actionLabel: "Inspect job runs",
        actionHref: "#recent-jobs",
      });
    }
  }

  // Backwards-compatible legacy map for FreshnessBadge & older clients
  const legacyDatasets: Record<
    string,
    {
      source: string;
      as_of: string | null;
      last_updated: string | null;
      status: string;
      row_count: number | null;
    }
  > = {};
  for (const d of datasetsList) {
    legacyDatasets[d.key] = {
      source: d.source,
      as_of: d.asOfDate,
      last_updated: d.asOfDate,
      status: d.freshness === "CURRENT" ? "FRESH" : d.freshness,
      row_count: d.rowCount,
    };
  }

  const latestMarketAsOf = dailyPriceAsOf ?? flowsAsOf ?? optAsOf ?? null;
  const legacyOverall =
    freshnessSummary === "CURRENT"
      ? "FRESH"
      : freshnessSummary === "PENDING_PUBLICATION"
        ? "PENDING"
        : freshnessSummary === "DELAYED"
          ? "DELAYED"
          : "UNKNOWN";

  const payload = {
    generated_at: now.toISOString(),
    data_as_of: latestMarketAsOf,
    overall_status: legacyOverall,
    dimensions: {
      freshness: freshnessSummary,
      coverage: coverageSummary,
      jobs: jobsSummary,
    },
    monitoringStartedAt,
    needsAttention,
    datasetsList,
    jobs,
    recentRuns: runs.slice(0, 15),
    datasets: legacyDatasets,
    servedFromCache: false,
  };

  await cache.set(STATUS_CACHE_KEY, payload, 45);
  return payload;
}
