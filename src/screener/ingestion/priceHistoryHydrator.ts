import { boundedFetch } from "./boundedFetch.js";
import { pool } from "../db/pool.js";
import { getPricePool } from "../db/pricePool.js";

interface HydratableCompany {
  id: number;
  symbol: string;
  nse_symbol?: string | null;
  bse_code?: string | null;
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

interface YahooQuote {
  open?: Array<number | null>;
  high?: Array<number | null>;
  low?: Array<number | null>;
  close?: Array<number | null>;
  volume?: Array<number | null>;
}

function extractValidOhlcv(timestamps: number[], quote: YahooQuote) {
  const dates: string[] = [];
  const opens: number[] = [];
  const highs: number[] = [];
  const lows: number[] = [];
  const closes: number[] = [];
  const volumes: number[] = [];
  const seen = new Set<string>();
  let maxHigh = 0;
  let minLow = Number.POSITIVE_INFINITY;

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const c = quote?.close?.[i];
    if (!ts || c === null || c === undefined || !Number.isFinite(c) || c <= 0)
      continue;

    const isoDate = new Date(ts * 1000).toISOString().slice(0, 10);
    if (seen.has(isoDate)) continue;
    seen.add(isoDate);

    const close = Math.round(c * 100) / 100;
    const open = Math.round(((quote.open?.[i] ?? c) || c) * 100) / 100;
    const high = Math.round(((quote.high?.[i] ?? c) || c) * 100) / 100;
    const low = Math.round(((quote.low?.[i] ?? c) || c) * 100) / 100;
    const vol = Math.max(0, Math.round(quote.volume?.[i] ?? 0));

    if (high > maxHigh) maxHigh = high;
    if (low > 0 && low < minLow) minLow = low;

    dates.push(isoDate);
    opens.push(open);
    highs.push(high);
    lows.push(low);
    closes.push(close);
    volumes.push(vol);
  }
  return { dates, opens, highs, lows, closes, volumes, maxHigh, minLow };
}

/**
 * Lazily hydrates up to 1Y of daily OHLCV candles into `price_history` when a company
 * has fewer than 30 rows, preserving any official NSE/BSE Bhavcopy EOD candles via
 * ON CONFLICT DO NOTHING. Safe & non-fatal (returns false on timeout/offline).
 */
export async function hydrateCompanyPriceHistoryIfNeeded(
  company: HydratableCompany,
  existingRowCount: number,
): Promise<boolean> {
  if (process.env.VITEST || existingRowCount >= 30) return false;

  const candidates: string[] = [];
  if (company.nse_symbol) candidates.push(`${company.nse_symbol}.NS`);
  else if (!company.bse_code) candidates.push(`${company.symbol}.NS`);
  if (company.bse_code) candidates.push(`${company.bse_code}.BO`);

  for (const ticker of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      const res = await boundedFetch(
        `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1y&interval=1d`,
        { headers: { "User-Agent": "Mozilla/5.0" }, signal: controller.signal },
      );
      clearTimeout(timer);
      if (!res.ok) continue;

      const json = (await res.json()) as YahooChartResponse;
      const result = json.chart?.result?.[0];
      const timestamps = result?.timestamp;
      const quote = result?.indicators?.quote?.[0];
      if (!timestamps?.length || !quote) continue;

      const parsed = extractValidOhlcv(timestamps, quote);
      if (parsed.dates.length === 0) continue;

      const companyIds = parsed.dates.map(() => company.id);
      await getPricePool(company.id).query(
        `INSERT INTO price_history (company_id, date, open, high, low, close, volume, delivery_volume, delivery_percentage, source, as_of)
         SELECT u.company_id, u.date, u.open, u.high, u.low, u.close, u.volume, 0, 0, 'YAHOO_1Y_EOD', u.date
         FROM UNNEST($1::int[], $2::date[], $3::numeric[], $4::numeric[], $5::numeric[], $6::numeric[], $7::bigint[])
           AS u(company_id, date, open, high, low, close, volume)
         ON CONFLICT (company_id, date) DO NOTHING`,
        [
          companyIds,
          parsed.dates,
          parsed.opens,
          parsed.highs,
          parsed.lows,
          parsed.closes,
          parsed.volumes,
        ],
      );

      if (parsed.maxHigh > 0 && Number.isFinite(parsed.minLow)) {
        await pool.query(
          `UPDATE companies
           SET high_52w = GREATEST(high_52w, $2),
               low_52w = CASE WHEN low_52w <= 0 THEN $3 ELSE LEAST(low_52w, $3) END
           WHERE id = $1`,
          [company.id, parsed.maxHigh, parsed.minLow],
        );
      }

      return true;
    } catch {
      // Try next candidate or fail gracefully
    }
  }

  return false;
}
