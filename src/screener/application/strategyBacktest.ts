import { pool } from '../db/pool.js';

export interface BacktestBar {
  date: string;
  open: number;
  close: number;
}

export interface BacktestTrade {
  entryDate: string;
  entryPrice: number;
  exitDate: string;
  exitPrice: number;
  grossReturnPct: number;
  netReturnPct: number;
}

export interface BacktestResult {
  status: 'COMPLETED' | 'UNSUPPORTED_PERIOD';
  symbol: string;
  strategy: 'SMA_CROSSOVER';
  fastPeriod: number;
  slowPeriod: number;
  initialCapitalInr: number;
  finalCapitalInr: number | null;
  totalReturnPct: number | null;
  maxDrawdownPct: number | null;
  tradeCount: number;
  winRatePct: number | null;
  sessionCount: number;
  startDate: string | null;
  endDate: string | null;
  assumptions: {
    fillRule: string;
    costBpsRoundTrip: number;
    lookAheadFree: true;
    corporateActionNote: string;
    informationalOnly: true;
  };
  unsupportedReason: string | null;
  trades: BacktestTrade[];
}

/**
 * Deterministic, look-ahead-free SMA crossover backtest.
 * Signal is evaluated on close[t] using ONLY bars [0..t], and executed at open[t+1].
 */
export function simulateSmaCrossover(
  symbol: string,
  bars: BacktestBar[],
  options: { fastPeriod?: number; slowPeriod?: number; initialCapitalInr?: number; costBpsRoundTrip?: number } = {},
): BacktestResult {
  const fastPeriod = Math.max(2, Math.min(50, Math.round(options.fastPeriod ?? 10)));
  const slowPeriod = Math.max(fastPeriod + 1, Math.min(200, Math.round(options.slowPeriod ?? 20)));
  const initialCapitalInr = options.initialCapitalInr ?? 100_000;
  const costBpsRoundTrip = options.costBpsRoundTrip ?? 20; // 20 bps round-trip brokerage+STT+slippage

  const sorted = [...bars].sort((a, b) => a.date.localeCompare(b.date));
  const minRequired = slowPeriod + 5;
  if (sorted.length < minRequired) {
    return {
      status: 'UNSUPPORTED_PERIOD',
      symbol,
      strategy: 'SMA_CROSSOVER',
      fastPeriod,
      slowPeriod,
      initialCapitalInr,
      finalCapitalInr: null,
      totalReturnPct: null,
      maxDrawdownPct: null,
      tradeCount: 0,
      winRatePct: null,
      sessionCount: sorted.length,
      startDate: sorted[0]?.date ?? null,
      endDate: sorted[sorted.length - 1]?.date ?? null,
      assumptions: {
        fillRule: 'Signal at close[t], fill at open[t+1] (T+1 next-session open)',
        costBpsRoundTrip,
        lookAheadFree: true,
        corporateActionNote: 'Raw verified exchange OHLC; split-unadjusted unless adjusted series is supplied.',
        informationalOnly: true,
      },
      unsupportedReason: `Insufficient verified OHLC sessions: found ${sorted.length}, require at least ${minRequired} for SMA(${fastPeriod}/${slowPeriod}).`,
      trades: [],
    };
  }

  const avgSlice = (endIdx: number, len: number): number => {
    let s = 0;
    for (let i = endIdx - len + 1; i <= endIdx; i++) s += sorted[i]!.close;
    return s / len;
  };

  let cash = initialCapitalInr;
  let shares = 0;
  let entryDate = '';
  let entryPrice = 0;
  let peakEquity = initialCapitalInr;
  let maxDdPct = 0;
  const trades: BacktestTrade[] = [];

  for (let t = slowPeriod - 1; t < sorted.length - 1; t++) {
    const fast = avgSlice(t, fastPeriod);
    const slow = avgSlice(t, slowPeriod);
    const nextBar = sorted[t + 1]!;
    const fillPrice = nextBar.open > 0 ? nextBar.open : nextBar.close;

    if (shares === 0 && fast > slow) {
      const halfCostFactor = 1 - costBpsRoundTrip / 20_000;
      shares = (cash * halfCostFactor) / fillPrice;
      cash = 0;
      entryDate = nextBar.date;
      entryPrice = fillPrice;
    } else if (shares > 0 && fast < slow) {
      const halfCostFactor = 1 - costBpsRoundTrip / 20_000;
      const proceeds = shares * fillPrice * halfCostFactor;
      const grossRet = ((fillPrice - entryPrice) / entryPrice) * 100;
      const netRet = ((proceeds - initialCapitalInr * 0) >= 0 ? ((fillPrice * halfCostFactor - entryPrice / halfCostFactor) / (entryPrice / halfCostFactor)) * 100 : grossRet);
      trades.push({
        entryDate,
        entryPrice: Math.round(entryPrice * 100) / 100,
        exitDate: nextBar.date,
        exitPrice: Math.round(fillPrice * 100) / 100,
        grossReturnPct: Math.round(grossRet * 100) / 100,
        netReturnPct: Math.round(netRet * 100) / 100,
      });
      cash = proceeds;
      shares = 0;
    }

    const equity = cash + shares * nextBar.close;
    if (equity > peakEquity) peakEquity = equity;
    const dd = ((peakEquity - equity) / peakEquity) * 100;
    if (dd > maxDdPct) maxDdPct = dd;
  }

  // Mark-to-market at final bar if still in position
  const lastClose = sorted[sorted.length - 1]!.close;
  const finalCapitalInr = Math.round((cash + shares * lastClose) * 100) / 100;
  const totalReturnPct = Math.round(((finalCapitalInr - initialCapitalInr) / initialCapitalInr) * 10000) / 100;
  const wins = trades.filter(tr => tr.netReturnPct > 0).length;
  const winRatePct = trades.length > 0 ? Math.round((wins / trades.length) * 10000) / 100 : null;

  return {
    status: 'COMPLETED',
    symbol,
    strategy: 'SMA_CROSSOVER',
    fastPeriod,
    slowPeriod,
    initialCapitalInr,
    finalCapitalInr,
    totalReturnPct,
    maxDrawdownPct: Math.round(maxDdPct * 100) / 100,
    tradeCount: trades.length,
    winRatePct,
    sessionCount: sorted.length,
    startDate: sorted[0]!.date,
    endDate: sorted[sorted.length - 1]!.date,
    assumptions: {
      fillRule: 'Signal at close[t], fill at open[t+1] (T+1 next-session open)',
      costBpsRoundTrip,
      lookAheadFree: true,
      corporateActionNote: 'Raw verified exchange OHLC; split-unadjusted unless adjusted series is supplied.',
      informationalOnly: true,
    },
    unsupportedReason: null,
    trades,
  };
}

export async function runBacktestForSymbol(params: {
  symbol: string;
  fromDate?: string | null;
  toDate?: string | null;
  fastPeriod?: number;
  slowPeriod?: number;
  costBpsRoundTrip?: number;
}): Promise<BacktestResult> {
  const sym = params.symbol.trim().toUpperCase();
  const clauses = [`c.symbol = $1`, `p.source IN ('NSE_BHAVCOPY', 'BSE_BHAVCOPY', 'YAHOO_1Y_EOD')`, `p.low > 0`, `p.close BETWEEN p.low AND p.high`];
  const values: unknown[] = [sym];
  if (params.fromDate && /^\d{4}-\d{2}-\d{2}$/.test(params.fromDate)) {
    values.push(params.fromDate);
    clauses.push(`p.date >= $${values.length}::date`);
  }
  if (params.toDate && /^\d{4}-\d{2}-\d{2}$/.test(params.toDate)) {
    values.push(params.toDate);
    clauses.push(`p.date <= $${values.length}::date`);
  }

  const res = await pool.query<{ date: string; open: string; close: string }>(
    `SELECT p.date::text, p.open::text, p.close::text
     FROM price_history p
     JOIN companies c ON c.id = p.company_id
     WHERE ${clauses.join(' AND ')}
     ORDER BY p.date ASC`,
    values,
  );

  const bars: BacktestBar[] = res.rows.map(r => ({
    date: r.date,
    open: Number(r.open) > 0 ? Number(r.open) : Number(r.close),
    close: Number(r.close),
  }));

  return simulateSmaCrossover(sym, bars, {
    ...(params.fastPeriod !== undefined ? { fastPeriod: params.fastPeriod } : {}),
    ...(params.slowPeriod !== undefined ? { slowPeriod: params.slowPeriod } : {}),
    ...(params.costBpsRoundTrip !== undefined ? { costBpsRoundTrip: params.costBpsRoundTrip } : {}),
  });
}
