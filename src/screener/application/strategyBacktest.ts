import { pool } from "../db/pool.js";
import { ExactDecimal } from "../domain/decimal.js";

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
  status: "COMPLETED" | "UNSUPPORTED_PERIOD";
  symbol: string;
  strategy: "SMA_CROSSOVER";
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
  options: {
    fastPeriod?: number;
    slowPeriod?: number;
    initialCapitalInr?: number;
    costBpsRoundTrip?: number;
    substitutedOpenCount?: number;
  } = {},
): BacktestResult {
  const fastPeriod = Math.max(
    2,
    Math.min(50, Math.round(options.fastPeriod ?? 10)),
  );
  const slowPeriod = Math.max(
    fastPeriod + 1,
    Math.min(200, Math.round(options.slowPeriod ?? 20)),
  );
  const initialCapitalInr = options.initialCapitalInr ?? 100_000;
  const costBpsRoundTrip = options.costBpsRoundTrip ?? 20; // 20 bps round-trip brokerage+STT+slippage
  const substitutedOpenCount = options.substitutedOpenCount ?? 0;
  const fillRule =
    substitutedOpenCount > 0
      ? `Signal at close[t], fill at open[t+1] (substituted close[t+1] for ${substitutedOpenCount} session(s) missing open)`
      : "Signal at close[t], fill at open[t+1] (T+1 next-session open)";

  const sorted = [...bars].sort((a, b) => a.date.localeCompare(b.date));
  const minRequired = slowPeriod + 5;
  if (sorted.length < minRequired) {
    return {
      status: "UNSUPPORTED_PERIOD",
      symbol,
      strategy: "SMA_CROSSOVER",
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
        fillRule,
        costBpsRoundTrip,
        lookAheadFree: true,
        corporateActionNote:
          "Raw verified exchange OHLC; split-unadjusted unless adjusted series is supplied.",
        informationalOnly: true,
      },
      unsupportedReason: `Insufficient verified OHLC sessions: found ${sorted.length}, require at least ${minRequired} for SMA(${fastPeriod}/${slowPeriod}).`,
      trades: [],
    };
  }

  const zero = new ExactDecimal("0");
  const one = new ExactDecimal("1");
  const hundred = new ExactDecimal("100");
  const capital = new ExactDecimal(initialCapitalInr.toString());
  const costBps = new ExactDecimal(costBpsRoundTrip.toString());
  const halfCostFactor = one.minus(costBps.divOrNull(20_000) ?? zero);
  const fastPeriodDec = new ExactDecimal(fastPeriod);
  const slowPeriodDec = new ExactDecimal(slowPeriod);

  // Prefix sums of exact Decimal closes avoid both float drift and repeating-decimal division errors
  const closePrefix: ExactDecimal[] = [zero];
  for (const bar of sorted) {
    closePrefix.push(
      closePrefix[closePrefix.length - 1]!.plus(bar.close.toString()),
    );
  }
  const sumSlice = (endIdx: number, len: number): ExactDecimal =>
    closePrefix[endIdx + 1]!.minus(closePrefix[endIdx + 1 - len]!);

  let cash = capital;
  let shares = zero;
  let entryDate = "";
  let entryPrice = zero;
  let entryCostBasis = zero;
  let peakEquity = capital;
  let maxDdPct = zero;
  const trades: BacktestTrade[] = [];

  for (let t = slowPeriod - 1; t < sorted.length - 1; t++) {
    // Compare SMA(fast) vs SMA(slow) via exact cross-multiplication: sum(fast)*slow vs sum(slow)*fast
    const fastCross = sumSlice(t, fastPeriod).times(slowPeriodDec);
    const slowCross = sumSlice(t, slowPeriod).times(fastPeriodDec);
    const nextBar = sorted[t + 1]!;
    const rawFill = nextBar.open > 0 ? nextBar.open : nextBar.close;
    const fillPrice = new ExactDecimal(rawFill.toString());
    const nextClose = new ExactDecimal(nextBar.close.toString());

    if (shares.isZero() && fastCross.gt(slowCross) && fillPrice.isPositive()) {
      const nextShares = cash.times(halfCostFactor).divOrNull(fillPrice);
      if (nextShares && nextShares.isPositive()) {
        entryCostBasis = cash;
        shares = nextShares;
        cash = zero;
        entryDate = nextBar.date;
        entryPrice = fillPrice;
      }
    } else if (
      shares.isPositive() &&
      fastCross.lt(slowCross) &&
      entryPrice.isPositive() &&
      entryCostBasis.isPositive()
    ) {
      const proceeds = shares.times(fillPrice).times(halfCostFactor);
      const grossRet =
        ExactDecimal.safePercentage(
          fillPrice.minus(entryPrice),
          entryPrice,
          true,
        ) ?? zero;
      const netRet =
        ExactDecimal.safePercentage(
          proceeds.minus(entryCostBasis),
          entryCostBasis,
          true,
        ) ?? zero;
      trades.push({
        entryDate,
        entryPrice: entryPrice.round(2).toNumber(),
        exitDate: nextBar.date,
        exitPrice: fillPrice.round(2).toNumber(),
        grossReturnPct: grossRet.round(2).toNumber(),
        netReturnPct: netRet.round(2).toNumber(),
      });
      cash = proceeds;
      shares = zero;
      entryCostBasis = zero;
    }

    const equity = cash.plus(shares.times(nextClose));
    if (equity.gt(peakEquity)) peakEquity = equity;
    const dd =
      ExactDecimal.safePercentage(peakEquity.minus(equity), peakEquity, true) ??
      zero;
    if (dd.gt(maxDdPct)) maxDdPct = dd;
  }

  // Mark-to-market at final bar if still in position
  const lastClose = new ExactDecimal(
    sorted[sorted.length - 1]!.close.toString(),
  );
  const finalCapitalExact = cash.plus(shares.times(lastClose)).round(2);
  const finalCapitalInr = finalCapitalExact.toNumber();
  const totalReturnPct = (
    ExactDecimal.safePercentage(
      finalCapitalExact.minus(capital),
      capital,
      true,
    ) ?? zero
  )
    .round(2)
    .toNumber();
  const wins = trades.filter((tr) => tr.netReturnPct > 0).length;
  const winRatePct =
    trades.length > 0
      ? (new ExactDecimal(wins)
          .times(hundred)
          .divOrNull(trades.length)
          ?.round(2)
          .toNumber() ?? null)
      : null;

  return {
    status: "COMPLETED",
    symbol,
    strategy: "SMA_CROSSOVER",
    fastPeriod,
    slowPeriod,
    initialCapitalInr: capital.round(2).toNumber(),
    finalCapitalInr,
    totalReturnPct,
    maxDrawdownPct: maxDdPct.round(2).toNumber(),
    tradeCount: trades.length,
    winRatePct,
    sessionCount: sorted.length,
    startDate: sorted[0]!.date,
    endDate: sorted[sorted.length - 1]!.date,
    assumptions: {
      fillRule,
      costBpsRoundTrip,
      lookAheadFree: true,
      corporateActionNote:
        "Raw verified exchange OHLC; split-unadjusted unless adjusted series is supplied.",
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
  const clauses = [
    `c.symbol = $1`,
    `p.source IN ('NSE_BHAVCOPY', 'BSE_BHAVCOPY', 'YAHOO_1Y_EOD')`,
    `p.low > 0`,
    `p.close BETWEEN p.low AND p.high`,
  ];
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
     WHERE ${clauses.join(" AND ")}
     ORDER BY p.date ASC`,
    values,
  );

  let substitutedOpenCount = 0;
  const bars: BacktestBar[] = res.rows.map((r) => {
    const openVal = Number(r.open);
    const closeVal = Number(r.close);
    if (!(openVal > 0)) substitutedOpenCount++;
    return {
      date: r.date,
      open: openVal > 0 ? openVal : closeVal,
      close: closeVal,
    };
  });

  return simulateSmaCrossover(sym, bars, {
    ...(params.fastPeriod !== undefined
      ? { fastPeriod: params.fastPeriod }
      : {}),
    ...(params.slowPeriod !== undefined
      ? { slowPeriod: params.slowPeriod }
      : {}),
    ...(params.costBpsRoundTrip !== undefined
      ? { costBpsRoundTrip: params.costBpsRoundTrip }
      : {}),
    substitutedOpenCount,
  });
}
