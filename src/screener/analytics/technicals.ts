import {
  ownershipPeriod,
  verifiedOwnership,
  comparableOwnershipDelta,
} from "../domain/ownershipEvidence.js";

/**
 * Pure deterministic analytics for Technical Indicators, 0-100 Composite Scorecard,
 * and Multi-Horizon Growth CAGRs computed strictly from real EOD priceHistory and XBRL filings.
 * Zero synthetic or estimated data.
 */

export interface EodBarInput {
  date: string | Date;
  open?: number | string | null;
  high?: number | string | null;
  low?: number | string | null;
  close?: number | string | null;
  volume?: number | string | null;
}

export interface NormalizedBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type SignalVerdict =
  | "Strong Bearish"
  | "Bearish"
  | "Neutral"
  | "Bullish"
  | "Strong Bullish"
  | "Insufficient Data";
export type SimpleSignal = "Bullish" | "Neutral" | "Bearish";

export interface IndicatorReading {
  name: string;
  value: number | null;
  formatted: string;
  signal: SimpleSignal | "Unavailable";
}

export interface GaugeSummary {
  bearish: number;
  neutral: number;
  bullish: number;
  verdict: SignalVerdict;
}

export interface PivotLevels {
  pivot: number;
  r1: number;
  r2: number;
  r3: number;
  s1: number;
  s2: number;
  s3: number;
}

export interface TechnicalSummary {
  asOf: string | null;
  sessionCount: number;
  latestClose: number | null;
  oscillators: GaugeSummary;
  movingAverages: GaugeSummary;
  overall: GaugeSummary;
  keyReadings: {
    rsi14: IndicatorReading;
    macd: IndicatorReading;
    sma50: IndicatorReading;
    sma200: IndicatorReading;
  };
  allIndicators: IndicatorReading[];
  pivots: PivotLevels | null;
}

export interface ScorecardCategory {
  key:
    | "quality"
    | "valuation"
    | "growth"
    | "financial_health"
    | "momentum"
    | "ownership";
  label: string;
  subtitle: string;
  weightPercent: number;
  score: number | null;
  rating: "Strong" | "Good" | "Average" | "Weak" | "Insufficient Data";
  availableSignals: number;
  totalSignals: number;
}

export interface CompositeScorecard {
  overallScore: number | null;
  overallRating: "Strong" | "Good" | "Average" | "Weak" | "Insufficient Data";
  dataConfidence: number;
  asOf: string | null;
  categories: ScorecardCategory[];
}

export interface GrowthHorizons {
  cagr10Y: number | null;
  cagr5Y: number | null;
  cagr3Y: number | null;
  yoy1Y: number | null;
  ttmYoY: number | null;
  status: "ok" | "not_meaningful_lender";
  note?: string;
}

export interface GrowthSummary {
  latestAnnualPeriod: string | null;
  prevAnnualPeriod: string | null;
  latestQuarterPeriod: string | null;
  revenue: GrowthHorizons;
  netProfit: GrowthHorizons;
  operatingCashFlow: GrowthHorizons;
  annualSeries: Array<{
    period: string;
    revenue: number | null;
    netProfit: number | null;
  }>;
}

const round2 = (n: number): number => Math.round(n * 100) / 100;

function toNum(v: unknown): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function normalizeEodBars(priceHistory: EodBarInput[]): NormalizedBar[] {
  const byDate = new Map<string, NormalizedBar>();
  for (const row of priceHistory || []) {
    const dateStr =
      row.date instanceof Date
        ? row.date.toISOString().slice(0, 10)
        : String(row.date || "").slice(0, 10);
    const close = toNum(row.close);
    if (!dateStr || close === null || close <= 0) continue;
    const o = toNum(row.open);
    const h = toNum(row.high);
    const l = toNum(row.low);
    const open = o !== null && o > 0 ? o : close;
    const high =
      h !== null && h > 0 ? Math.max(h, open, close) : Math.max(open, close);
    const low =
      l !== null && l > 0 ? Math.min(l, open, close) : Math.min(open, close);
    const volume = Math.max(0, toNum(row.volume) ?? 0);
    byDate.set(dateStr, { date: dateStr, open, high, low, close, volume });
  }
  return Array.from(byDate.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

export function computeSma(values: number[], period: number): number | null {
  if (values.length < period || period <= 0) return null;
  let sum = 0;
  for (let i = values.length - period; i < values.length; i++) {
    sum += values[i]!;
  }
  return round2(sum / period);
}

export function computeEmaSeries(values: number[], period: number): number[] {
  if (values.length < period || period <= 0) return [];
  const k = 2 / (period + 1);
  let seed = 0;
  for (let i = 0; i < period; i++) seed += values[i]!;
  let ema = seed / period;
  const out: number[] = [ema];
  for (let i = period; i < values.length; i++) {
    ema = values[i]! * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

export function computeEma(values: number[], period: number): number | null {
  const series = computeEmaSeries(values, period);
  if (series.length === 0) return null;
  return round2(series[series.length - 1]!);
}

export function computeRsi14(closes: number[], period = 14): number | null {
  if (closes.length <= period) return null;
  let gainSum = 0;
  let lossSum = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes[i]! - closes[i - 1]!;
    if (diff >= 0) gainSum += diff;
    else lossSum += Math.abs(diff);
  }
  let avgGain = gainSum / period;
  let avgLoss = lossSum / period;

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i]! - closes[i - 1]!;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;
  }

  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return round2(100 - 100 / (1 + rs));
}

export function computeMacd(
  closes: number[],
): { macdLine: number; signalLine: number; histogram: number } | null {
  if (closes.length < 35) return null;
  const ema12 = computeEmaSeries(closes, 12);
  const ema26 = computeEmaSeries(closes, 26);
  // ema12 starts at index 11, ema26 starts at index 25 -> align by offset 14
  const offset = 26 - 12;
  const macdSeries: number[] = [];
  for (let i = 0; i < ema26.length; i++) {
    macdSeries.push(ema12[i + offset]! - ema26[i]!);
  }
  const signalSeries = computeEmaSeries(macdSeries, 9);
  if (signalSeries.length === 0) return null;
  const macdLine = macdSeries[macdSeries.length - 1]!;
  const signalLine = signalSeries[signalSeries.length - 1]!;
  return {
    macdLine: round2(macdLine),
    signalLine: round2(signalLine),
    histogram: round2(macdLine - signalLine),
  };
}

function computeStochasticK(bars: NormalizedBar[], period = 14): number | null {
  if (bars.length < period) return null;
  const slice = bars.slice(-period);
  const highest = Math.max(...slice.map((b) => b.high));
  const lowest = Math.min(...slice.map((b) => b.low));
  const latestClose = slice[slice.length - 1]!.close;
  if (highest === lowest) return 50;
  return round2(((latestClose - lowest) / (highest - lowest)) * 100);
}

function computeCci20(bars: NormalizedBar[], period = 20): number | null {
  if (bars.length < period) return null;
  const slice = bars.slice(-period);
  const tps = slice.map((b) => (b.high + b.low + b.close) / 3);
  const mean = tps.reduce((a, b) => a + b, 0) / period;
  const meanDev = tps.reduce((a, b) => a + Math.abs(b - mean), 0) / period;
  if (meanDev === 0) return 0;
  return round2((tps[tps.length - 1]! - mean) / (0.015 * meanDev));
}

function computeAtr14(bars: NormalizedBar[], period = 14): number | null {
  if (bars.length <= period) return null;
  const trs: number[] = [];
  for (let i = 1; i < bars.length; i++) {
    const cur = bars[i]!;
    const prevClose = bars[i - 1]!.close;
    trs.push(
      Math.max(
        cur.high - cur.low,
        Math.abs(cur.high - prevClose),
        Math.abs(cur.low - prevClose),
      ),
    );
  }
  let atr = trs.slice(0, period).reduce((a, b) => a + b, 0) / period;
  for (let i = period; i < trs.length; i++) {
    atr = (atr * (period - 1) + trs[i]!) / period;
  }
  return round2(atr);
}

function classifyGauge(
  signals: Array<SimpleSignal | "Unavailable">,
): GaugeSummary {
  let bearish = 0;
  let neutral = 0;
  let bullish = 0;
  for (const s of signals) {
    if (s === "Bearish") bearish++;
    else if (s === "Neutral") neutral++;
    else if (s === "Bullish") bullish++;
  }
  const total = bearish + neutral + bullish;
  if (total === 0) {
    return { bearish: 0, neutral: 0, bullish: 0, verdict: "Insufficient Data" };
  }
  const netRatio = (bullish - bearish) / total;
  let verdict: SignalVerdict = "Neutral";
  if (netRatio >= 0.45) verdict = "Strong Bullish";
  else if (netRatio >= 0.15) verdict = "Bullish";
  else if (netRatio <= -0.45) verdict = "Strong Bearish";
  else if (netRatio <= -0.15) verdict = "Bearish";
  return { bearish, neutral, bullish, verdict };
}

export function computeTechnicalSummary(
  priceHistory: EodBarInput[],
): TechnicalSummary {
  const bars = normalizeEodBars(priceHistory);
  const closes = bars.map((b) => b.close);
  const latest = bars.length > 0 ? bars[bars.length - 1]! : null;
  const latestClose = latest ? latest.close : null;

  const rsiVal = computeRsi14(closes, 14);
  const macdVal = computeMacd(closes);
  const stochVal = computeStochasticK(bars, 14);
  const cciVal = computeCci20(bars, 20);
  const atrVal = computeAtr14(bars, 14);

  const sma20 = computeSma(closes, 20);
  const sma50 = computeSma(closes, 50);
  const sma100 = computeSma(closes, 100);
  const sma200 = computeSma(closes, 200);
  const ema20 = computeEma(closes, 20);
  const ema50 = computeEma(closes, 50);
  const ema200 = computeEma(closes, 200);

  const rsiReading: IndicatorReading = {
    name: "RSI (14)",
    value: rsiVal,
    formatted: rsiVal !== null ? rsiVal.toFixed(2) : "—",
    signal:
      rsiVal === null
        ? "Unavailable"
        : rsiVal >= 70
          ? "Bearish"
          : rsiVal <= 30
            ? "Bullish"
            : rsiVal >= 55
              ? "Bullish"
              : rsiVal <= 45
                ? "Bearish"
                : "Neutral",
  };

  const macdReading: IndicatorReading = {
    name: "MACD (12, 26, 9)",
    value: macdVal ? macdVal.macdLine : null,
    formatted: macdVal ? macdVal.macdLine.toFixed(2) : "—",
    signal:
      macdVal === null
        ? "Unavailable"
        : macdVal.histogram > 0
          ? "Bullish"
          : macdVal.histogram < 0
            ? "Bearish"
            : "Neutral",
  };

  const stochReading: IndicatorReading = {
    name: "Stochastic %K (14)",
    value: stochVal,
    formatted: stochVal !== null ? stochVal.toFixed(2) : "—",
    signal:
      stochVal === null
        ? "Unavailable"
        : stochVal > 80
          ? "Bearish"
          : stochVal < 20
            ? "Bullish"
            : "Neutral",
  };

  const cciReading: IndicatorReading = {
    name: "CCI (20)",
    value: cciVal,
    formatted: cciVal !== null ? cciVal.toFixed(2) : "—",
    signal:
      cciVal === null
        ? "Unavailable"
        : cciVal > 100
          ? "Bullish"
          : cciVal < -100
            ? "Bearish"
            : "Neutral",
  };

  const maReading = (name: string, val: number | null): IndicatorReading => ({
    name,
    value: val,
    formatted:
      val !== null
        ? val.toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })
        : "—",
    signal:
      val === null || latestClose === null
        ? "Unavailable"
        : latestClose > val * 1.002
          ? "Bullish"
          : latestClose < val * 0.998
            ? "Bearish"
            : "Neutral",
  });

  const sma20R = maReading("SMA (20)", sma20);
  const sma50R = maReading("SMA (50)", sma50);
  const sma100R = maReading("SMA (100)", sma100);
  const sma200R = maReading("SMA (200)", sma200);
  const ema20R = maReading("EMA (20)", ema20);
  const ema50R = maReading("EMA (50)", ema50);
  const ema200R = maReading("EMA (200)", ema200);

  const atrReading: IndicatorReading = {
    name: "ATR (14)",
    value: atrVal,
    formatted: atrVal !== null ? atrVal.toFixed(2) : "—",
    signal: atrVal !== null ? "Neutral" : "Unavailable",
  };

  const oscSignals = [
    rsiReading.signal,
    macdReading.signal,
    stochReading.signal,
    cciReading.signal,
  ];
  const maSignals = [
    sma20R.signal,
    sma50R.signal,
    sma100R.signal,
    sma200R.signal,
    ema20R.signal,
    ema50R.signal,
    ema200R.signal,
  ];

  const oscillators = classifyGauge(oscSignals);
  const movingAverages = classifyGauge(maSignals);
  const overall = classifyGauge([...oscSignals, ...maSignals]);

  let pivots: PivotLevels | null = null;
  if (bars.length >= 2) {
    const prev = bars[bars.length - 2]!;
    const p = (prev.high + prev.low + prev.close) / 3;
    pivots = {
      pivot: round2(p),
      r1: round2(2 * p - prev.low),
      r2: round2(p + (prev.high - prev.low)),
      r3: round2(prev.high + 2 * (p - prev.low)),
      s1: round2(2 * p - prev.high),
      s2: round2(p - (prev.high - prev.low)),
      s3: round2(prev.low - 2 * (prev.high - p)),
    };
  }

  return {
    asOf: latest ? latest.date : null,
    sessionCount: bars.length,
    latestClose: latestClose !== null ? round2(latestClose) : null,
    oscillators,
    movingAverages,
    overall,
    keyReadings: {
      rsi14: rsiReading,
      macd: macdReading,
      sma50: sma50R,
      sma200: sma200R,
    },
    allIndicators: [
      rsiReading,
      macdReading,
      stochReading,
      cciReading,
      atrReading,
      sma20R,
      sma50R,
      sma100R,
      sma200R,
      ema20R,
      ema50R,
      ema200R,
    ],
    pivots,
  };
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

function scoreLinear(val: number, bad: number, good: number): number {
  if (good === bad) return 50;
  return clampScore(((val - bad) / (good - bad)) * 100);
}

function ratingFromScore(score: number | null): ScorecardCategory["rating"] {
  if (score === null) return "Insufficient Data";
  if (score >= 65) return "Strong";
  if (score >= 55) return "Good";
  if (score >= 45) return "Average";
  return "Weak";
}

export function computeCompositeScorecard(params: {
  ttmRatios: Record<string, any>;
  shareholding: Array<Record<string, any>>;
  forensicScorecard: Record<string, any>;
  technicals: TechnicalSummary;
  isFinancialSector: boolean;
  hasAnnualHistory?: boolean;
  asOf: string | null;
}): CompositeScorecard {
  const {
    ttmRatios,
    shareholding,
    forensicScorecard,
    technicals,
    isFinancialSector,
    asOf,
  } = params;
  const hasAnnualHistory = params.hasAnnualHistory ?? true;

  const avgCategory = (
    key: ScorecardCategory["key"],
    label: string,
    subtitle: string,
    weightPercent: number,
    signals: Array<number | null>,
  ): ScorecardCategory => {
    const valid = signals.filter(
      (s): s is number => s !== null && Number.isFinite(s),
    );
    const score =
      valid.length > 0
        ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length)
        : null;
    return {
      key,
      label,
      subtitle,
      weightPercent,
      score,
      rating: ratingFromScore(score),
      availableSignals: valid.length,
      totalSignals: signals.length,
    };
  };

  const roe = toNum(ttmRatios.roe);
  const roce = toNum(ttmRatios.roce);
  const opm = toNum(ttmRatios.opm_percent);
  const piotroski = toNum(
    forensicScorecard.piotroskiFScore ?? ttmRatios.piotroski_f_score,
  );
  const qualitySignals: Array<number | null> = [
    roe !== null ? scoreLinear(roe, 4, 22) : null,
    !isFinancialSector
      ? roce !== null
        ? scoreLinear(roce, 6, 25)
        : null
      : null,
    !isFinancialSector ? (opm !== null ? scoreLinear(opm, 5, 25) : null) : null,
    piotroski !== null ? scoreLinear(piotroski, 2, 8) : null,
  ];

  const pe = toNum(ttmRatios.pe_ratio);
  const pb = toNum(ttmRatios.price_to_book);
  const divYield = toNum(ttmRatios.dividend_yield);
  const valuationSignals: Array<number | null> = [
    pe !== null && pe > 0 ? scoreLinear(pe, 55, 10) : null,
    pb !== null && pb > 0 ? scoreLinear(pb, 8, 1.2) : null,
    divYield !== null ? scoreLinear(divYield, 0, 3) : null,
  ];

  const sales3y = hasAnnualHistory ? toNum(ttmRatios.sales_growth_3yr) : null;
  const sales5y = hasAnnualHistory ? toNum(ttmRatios.sales_growth_5yr) : null;
  const profit3y = hasAnnualHistory ? toNum(ttmRatios.profit_growth_3yr) : null;
  const profit5y = hasAnnualHistory ? toNum(ttmRatios.profit_growth_5yr) : null;
  const growthSignals: Array<number | null> = [
    sales3y !== null ? scoreLinear(sales3y, 0, 22) : null,
    sales5y !== null ? scoreLinear(sales5y, 0, 20) : null,
    profit3y !== null ? scoreLinear(profit3y, -5, 28) : null,
    profit5y !== null ? scoreLinear(profit5y, -5, 25) : null,
  ];

  const de = toNum(ttmRatios.debt_to_equity);
  const ic = toNum(ttmRatios.interest_coverage);
  const cfoNp = toNum(forensicScorecard.cfoToPat5Yr);
  const altman = toNum(forensicScorecard.altmanZScore);
  const dupont = forensicScorecard.dupontDecomposition as
    | Record<string, any>
    | undefined;
  const eqMult = dupont ? toNum(dupont.equityMultiplier) : null;
  const eqToAssetsPct = eqMult && eqMult > 0 ? 100 / eqMult : null;
  const netMarginPct = dupont ? toNum(dupont.netMarginPercent) : null;

  const healthSignals: Array<number | null> = isFinancialSector
    ? [
        eqToAssetsPct !== null ? scoreLinear(eqToAssetsPct, 3.0, 10.0) : null,
        roe !== null ? scoreLinear(roe, 5, 18) : null,
        netMarginPct !== null ? scoreLinear(netMarginPct, 5, 22) : null,
      ]
    : [
        de !== null ? scoreLinear(de, 2.0, 0.1) : null,
        ic !== null ? scoreLinear(ic, 1.0, 8.0) : null,
        cfoNp !== null ? scoreLinear(cfoNp, 0.3, 1.1) : null,
        altman !== null ? scoreLinear(altman, 1.5, 4.0) : null,
      ];

  const latestClose = technicals.latestClose;
  const sma50 = technicals.keyReadings.sma50.value;
  const sma200 = technicals.keyReadings.sma200.value;
  const rsi = technicals.keyReadings.rsi14.value;
  const momentumSignals: Array<number | null> = [
    latestClose !== null && sma50 !== null && sma50 > 0
      ? scoreLinear(((latestClose - sma50) / sma50) * 100, -10, 12)
      : null,
    latestClose !== null && sma200 !== null && sma200 > 0
      ? scoreLinear(((latestClose - sma200) / sma200) * 100, -15, 20)
      : null,
    rsi !== null
      ? rsi >= 45 && rsi <= 70
        ? scoreLinear(rsi, 35, 68)
        : rsi > 70
          ? 60
          : scoreLinear(rsi, 20, 45)
      : null,
  ];

  const [latestSh, prevSh] = [...shareholding].sort((a, b) =>
    ownershipPeriod(b.quarter_end).localeCompare(
      ownershipPeriod(a.quarter_end),
    ),
  );
  const prom =
    verifiedOwnership(latestSh, "PROMOTER_TOTAL")?.value.toNumber() ?? null;
  const pledge =
    verifiedOwnership(
      latestSh,
      "PROMOTER_PLEDGED_PCT_OF_PROMOTER",
    )?.value.toNumber() ?? null;
  const fii = verifiedOwnership(latestSh, "FII"),
    dii = verifiedOwnership(latestSh, "DII");
  const curInst =
    fii && dii && fii.isin === dii.isin
      ? fii.value.plus(dii.value).toNumber()
      : null;
  const fiiChange = comparableOwnershipDelta(latestSh, prevSh, "FII"),
    diiChange = comparableOwnershipDelta(latestSh, prevSh, "DII");
  const ownershipSignals: Array<number | null> = [
    prom !== null ? scoreLinear(prom, 20, 65) : null,
    pledge !== null ? scoreLinear(pledge, 30, 0) : null,
    curInst !== null ? scoreLinear(curInst, 5, 40) : null,
    curInst !== null && fiiChange !== null && diiChange !== null
      ? scoreLinear(Math.round((fiiChange + diiChange) * 1e6) / 1e6, -2, 2)
      : null,
  ];

  const categories: ScorecardCategory[] = [
    avgCategory(
      "quality",
      "Quality",
      "Returns, margins, earnings quality",
      22,
      qualitySignals,
    ),
    avgCategory(
      "valuation",
      "Valuation",
      "Price multiples & cash yield",
      24,
      valuationSignals,
    ),
    avgCategory(
      "growth",
      "Growth",
      "Sales & profit trajectory",
      9,
      growthSignals,
    ),
    avgCategory(
      "financial_health",
      "Financial Health",
      "Solvency, leverage, coverage",
      9,
      healthSignals,
    ),
    avgCategory(
      "momentum",
      "Momentum",
      "Trend vs moving averages & RSI",
      12,
      momentumSignals,
    ),
    avgCategory(
      "ownership",
      "Ownership",
      "Promoter, FII & DII positioning",
      24,
      ownershipSignals,
    ),
  ];

  let weightedSum = 0;
  let weightUsed = 0;
  let availableTotal = 0;
  let signalTotal = 0;
  for (const cat of categories) {
    availableTotal += cat.availableSignals;
    signalTotal += cat.totalSignals;
    if (cat.score !== null) {
      weightedSum += cat.score * cat.weightPercent;
      weightUsed += cat.weightPercent;
    }
  }

  const overallScore =
    weightUsed > 0 ? Math.round(weightedSum / weightUsed) : null;
  const dataConfidence =
    signalTotal > 0 ? Math.round((availableTotal / signalTotal) * 100) : 0;

  return {
    overallScore,
    overallRating: ratingFromScore(overallScore),
    dataConfidence,
    asOf,
    categories,
  };
}

function calcCagr(
  latest: number | null,
  earlier: number | null,
  years: number,
): number | null {
  if (
    latest === null ||
    earlier === null ||
    latest <= 0 ||
    earlier <= 0 ||
    years <= 0
  )
    return null;
  if (years === 1) return round2(((latest - earlier) / earlier) * 100);
  return round2((Math.pow(latest / earlier, 1 / years) - 1) * 100);
}

function toIsoDate(raw: unknown): string {
  if (!raw) return "";
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  const s = String(raw).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const parsed = new Date(s);
  return Number.isNaN(parsed.getTime())
    ? s.slice(0, 10)
    : parsed.toISOString().slice(0, 10);
}

export function computeGrowthRates(params: {
  annualStatements: Array<Record<string, any>>;
  quarterlyStatements: Array<Record<string, any>>;
  isFinancialSector: boolean;
}): GrowthSummary {
  const annuals = [...(params.annualStatements || [])].sort((a, b) =>
    toIsoDate(a.period_end).localeCompare(toIsoDate(b.period_end)),
  );
  const quarters = [...(params.quarterlyStatements || [])].sort((a, b) =>
    toIsoDate(a.period_end).localeCompare(toIsoDate(b.period_end)),
  );

  const metricHorizons = (
    field: string,
    lenderDisabled = false,
  ): GrowthHorizons => {
    if (lenderDisabled) {
      return {
        cagr10Y: null,
        cagr5Y: null,
        cagr3Y: null,
        yoy1Y: null,
        ttmYoY: null,
        status: "not_meaningful_lender",
        note: "A bank's or NBFC's operating cash flow moves with deposits and loans, so its growth says little about core profitability.",
      };
    }

    const latestAnn =
      annuals.length >= 1 ? toNum(annuals[annuals.length - 1]![field]) : null;
    const atOffset = (yearsBack: number) =>
      annuals.length > yearsBack
        ? toNum(annuals[annuals.length - 1 - yearsBack]![field])
        : null;

    let ttmYoY: number | null = null;
    if (quarters.length >= 8) {
      const cur4 = quarters.slice(-4).map((q) => toNum(q[field]));
      const prev4 = quarters.slice(-8, -4).map((q) => toNum(q[field]));
      if (cur4.every((v) => v !== null) && prev4.every((v) => v !== null)) {
        const sumCur = cur4.reduce((a: number, b) => a + (b ?? 0), 0);
        const sumPrev = prev4.reduce((a: number, b) => a + (b ?? 0), 0);
        ttmYoY = calcCagr(sumCur, sumPrev, 1);
      }
    }

    return {
      cagr10Y:
        calcCagr(latestAnn, atOffset(10), 10) ??
        calcCagr(latestAnn, atOffset(9), 9),
      cagr5Y: calcCagr(latestAnn, atOffset(5), 5),
      cagr3Y: calcCagr(latestAnn, atOffset(3), 3),
      yoy1Y: calcCagr(latestAnn, atOffset(1), 1),
      ttmYoY,
      status: "ok",
    };
  };

  const annualSeries = annuals.slice(-10).map((a) => ({
    period: toIsoDate(a.period_end).slice(0, 7),
    revenue: toNum(a.sales),
    netProfit: toNum(a.net_profit),
  }));

  const latestAnnual = annuals[annuals.length - 1];
  const prevAnnual = annuals[annuals.length - 2];
  const latestQuarter = quarters[quarters.length - 1];

  return {
    latestAnnualPeriod: latestAnnual
      ? toIsoDate(latestAnnual.period_end)
      : null,
    prevAnnualPeriod: prevAnnual ? toIsoDate(prevAnnual.period_end) : null,
    latestQuarterPeriod: latestQuarter
      ? toIsoDate(latestQuarter.period_end)
      : null,
    revenue: metricHorizons("sales"),
    netProfit: metricHorizons("net_profit"),
    operatingCashFlow: metricHorizons("cf_operating", params.isFinancialSector),
    annualSeries,
  };
}
