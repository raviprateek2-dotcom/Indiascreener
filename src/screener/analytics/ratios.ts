import { ExactDecimal } from "../domain/decimal.js";
import type { FinancialStatementRow } from "../domain/types.js";

export interface RatioInputs {
  currentPrice: string;
  sharesOutstanding: string;
  marketCap: string;
  latestAnnual: FinancialStatementRow;
  previousAnnual?: FinancialStatementRow;
  annual3YrAgo?: FinancialStatementRow;
  annual5YrAgo?: FinancialStatementRow;
  annual10YrAgo?: FinancialStatementRow;
  ttmQuarterRows?: FinancialStatementRow[];
}

export function calculateFinancialRatios(inputs: RatioInputs) {
  const {
    currentPrice,
    sharesOutstanding,
    marketCap,
    latestAnnual,
    annual3YrAgo,
    annual5YrAgo,
    ttmQuarterRows,
  } = inputs;

  const priceDec = ExactDecimal.from(currentPrice);
  const sharesDec = ExactDecimal.from(sharesOutstanding);
  const mcapDec = ExactDecimal.from(marketCap);

  // Net Worth (Equity + Reserves)
  const equityDec = ExactDecimal.from(latestAnnual.equityCapital);
  const reservesDec = ExactDecimal.from(latestAnnual.reserves);
  const netWorthDec = equityDec.plus(reservesDec);

  // Book Value per Share
  const bookValuePerShare =
    sharesDec.isPositive() && netWorthDec.isPositive()
      ? netWorthDec.divOrNull(sharesDec)
      : null;

  // Price to Book
  const priceToBook =
    bookValuePerShare && bookValuePerShare.isPositive()
      ? priceDec.divOrNull(bookValuePerShare)
      : null;

  // Debt & Capital Employed
  const borrowingsDec = ExactDecimal.from(latestAnnual.borrowings);
  const capitalEmployed = netWorthDec.plus(borrowingsDec);

  // Operating & EBIT
  const opDec = ExactDecimal.from(latestAnnual.operatingProfit);
  const deprDec = ExactDecimal.from(latestAnnual.depreciation);
  const ebitDec = opDec.minus(deprDec);

  // ROCE: EBIT / Capital Employed * 100
  const roce = capitalEmployed.isPositive()
    ? ExactDecimal.safePercentage(ebitDec, capitalEmployed, true)
    : null;

  // TTM Metrics
  let ttmSales = ExactDecimal.from(latestAnnual.sales);
  let ttmNetProfit = ExactDecimal.from(latestAnnual.netProfit);
  let ttmEps = ExactDecimal.from(latestAnnual.eps);
  let ttmOperatingProfit = ExactDecimal.from(latestAnnual.operatingProfit);

  if (ttmQuarterRows && ttmQuarterRows.length === 4) {
    let qSales = new ExactDecimal(0);
    let qNetProfit = new ExactDecimal(0);
    let qEps = new ExactDecimal(0);
    let qOp = new ExactDecimal(0);

    for (const q of ttmQuarterRows) {
      qSales = qSales.plus(q.sales);
      qNetProfit = qNetProfit.plus(q.netProfit);
      qEps = qEps.plus(q.eps);
      qOp = qOp.plus(q.operatingProfit);
    }
    ttmSales = qSales;
    ttmNetProfit = qNetProfit;
    ttmEps = qEps;
    ttmOperatingProfit = qOp;
  }

  // ROE: Net Profit / Net Worth * 100 (Safe with negative net worth)
  const roe = netWorthDec.isPositive()
    ? ExactDecimal.safePercentage(ttmNetProfit, netWorthDec, true)
    : null;

  // P/E Ratio
  const peRatio = ttmEps.isPositive() ? priceDec.divOrNull(ttmEps) : null;

  // Operating Margin %
  const opm = ttmSales.isPositive()
    ? ExactDecimal.safePercentage(ttmOperatingProfit, ttmSales, true)
    : null;

  // Debt to Equity
  const debtToEquity = netWorthDec.isPositive()
    ? borrowingsDec.divOrNull(netWorthDec)
    : null;

  // EV / EBITDA
  const ev = mcapDec.plus(borrowingsDec);
  const evToEbitda = ttmOperatingProfit.isPositive()
    ? ev.divOrNull(ttmOperatingProfit)
    : null;

  // CAGRs
  const sales3YrCAGR = annual3YrAgo
    ? ExactDecimal.safeCAGR(annual3YrAgo.sales, latestAnnual.sales, 3)
    : null;

  const sales5YrCAGR = annual5YrAgo
    ? ExactDecimal.safeCAGR(annual5YrAgo.sales, latestAnnual.sales, 5)
    : null;

  const profit3YrCAGR = annual3YrAgo
    ? ExactDecimal.safeCAGR(annual3YrAgo.netProfit, latestAnnual.netProfit, 3)
    : null;

  const profit5YrCAGR = annual5YrAgo
    ? ExactDecimal.safeCAGR(annual5YrAgo.netProfit, latestAnnual.netProfit, 5)
    : null;

  // PEG Ratio
  const pegRatio =
    peRatio && profit3YrCAGR && profit3YrCAGR.isPositive()
      ? peRatio.divOrNull(profit3YrCAGR)
      : null;

  return {
    currentPrice: priceDec.toFixed(2),
    marketCap: mcapDec.toFixed(2),
    bookValue: bookValuePerShare ? bookValuePerShare.toFixed(2) : null,
    priceToBook: priceToBook ? priceToBook.toFixed(2) : null,
    peRatio: peRatio ? peRatio.toFixed(2) : null,
    roce: roce ? roce.toFixed(2) : null,
    roe: roe ? roe.toFixed(2) : null,
    opmPercent: opm ? opm.toFixed(2) : null,
    debtToEquity: debtToEquity ? debtToEquity.toFixed(2) : null,
    totalDebt: borrowingsDec.toFixed(2),
    evToEbitda: evToEbitda ? evToEbitda.toFixed(2) : null,
    pegRatio: pegRatio ? pegRatio.toFixed(2) : null,
    salesGrowth3Yr: sales3YrCAGR ? sales3YrCAGR.toFixed(2) : null,
    salesGrowth5Yr: sales5YrCAGR ? sales5YrCAGR.toFixed(2) : null,
    profitGrowth3Yr: profit3YrCAGR ? profit3YrCAGR.toFixed(2) : null,
    profitGrowth5Yr: profit5YrCAGR ? profit5YrCAGR.toFixed(2) : null,
    ttmSales: ttmSales.toFixed(2),
    ttmNetProfit: ttmNetProfit.toFixed(2),
    ttmEps: ttmEps.toFixed(2),
  };
}

/**
 * Piotroski F-Score (0 to 9 integer score for financial strength)
 */
export function calculatePiotroskiScore(
  current: FinancialStatementRow,
  previous?: FinancialStatementRow,
): number {
  if (!previous) return 5;
  let score = 0;

  const currentNP = parseFloat(current.netProfit);
  const currentAssets = parseFloat(current.totalAssets || "1");
  const previousAssets = parseFloat(previous.totalAssets || "1");
  const currentCFO = parseFloat(current.cfOperating || "0");

  // 1. Positive Net Income
  if (currentNP > 0) score++;

  // 2. Positive Operating Cash Flow
  if (currentCFO > 0) score++;

  // 3. Higher ROA than previous year
  const currentROA = currentNP / (currentAssets || 1);
  const prevROA = parseFloat(previous.netProfit) / (previousAssets || 1);
  if (currentROA > prevROA) score++;

  // 4. Quality of Earnings (CFO > Net Income)
  if (currentCFO > currentNP) score++;

  // 5. Lower Long-term Debt ratio
  const currDebtRatio =
    parseFloat(current.borrowings || "0") / (currentAssets || 1);
  const prevDebtRatio =
    parseFloat(previous.borrowings || "0") / (previousAssets || 1);
  if (currDebtRatio <= prevDebtRatio) score++;

  // 6. Higher Current Ratio (approximate from liabilities)
  const currLiab = parseFloat(current.otherLiabilities || "1");
  const prevLiab = parseFloat(previous.otherLiabilities || "1");
  if (
    parseFloat(current.otherAssets || "0") / (currLiab || 1) >
    parseFloat(previous.otherAssets || "0") / (prevLiab || 1)
  )
    score++;

  // 7. No Dilution (Shares outstanding or equity capital did not increase)
  if (
    parseFloat(current.equityCapital || "0") <=
    parseFloat(previous.equityCapital || "0")
  )
    score++;

  // 8. Higher Gross / Operating Margin
  if (parseFloat(current.opmPercent) >= parseFloat(previous.opmPercent))
    score++;

  // 9. Higher Asset Turnover (Sales / Assets)
  const currTurnover = parseFloat(current.sales) / (currentAssets || 1);
  const prevTurnover = parseFloat(previous.sales) / (previousAssets || 1);
  if (currTurnover >= prevTurnover) score++;

  return score;
}

export interface CorporateActionAdjustment {
  actionType: "SPLIT" | "BONUS" | "RIGHTS" | "DIVIDEND" | string;
  exDate: string;
  adjustmentFactor: string | number;
}

/**
 * Applies cumulative corporate action adjustment factors (SPLIT / BONUS) using ExactDecimal
 * for records dated strictly before each action's ex-date so historical EPS/prices remain comparable.
 */
export function adjustValueForCorporateActions(
  value: string | number | null | undefined,
  recordDate: string,
  actions: CorporateActionAdjustment[],
): string | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  let adjusted = ExactDecimal.from(value);
  for (const action of actions) {
    if (action.actionType !== "SPLIT" && action.actionType !== "BONUS") {
      continue;
    }
    if (action.exDate > recordDate) {
      const factor = ExactDecimal.from(action.adjustmentFactor);
      if (factor.isPositive()) {
        adjusted = adjusted.times(factor);
      }
    }
  }
  return adjusted.toFixed(2);
}

export interface BeneishComponentsResult {
  dsri: number;
  gmi: number;
  aqi: number;
  sgi: number;
  depi: number;
  sgai: number;
  lvgi: number;
  tata: number;
  mScore: number;
}

export interface StatementLike {
  sales?: string | number | null;
  materialCost?: string | number | null;
  material_cost?: string | number | null;
  otherExpenses?: string | number | null;
  other_expenses?: string | number | null;
  depreciation?: string | number | null;
  netProfit?: string | number | null;
  net_profit?: string | number | null;
  equityCapital?: string | number | null;
  equity_capital?: string | number | null;
  reserves?: string | number | null;
  borrowings?: string | number | null;
  otherLiabilities?: string | number | null;
  other_liabilities?: string | number | null;
  totalAssets?: string | number | null;
  total_assets?: string | number | null;
  fixedAssets?: string | number | null;
  fixed_assets?: string | number | null;
  investments?: string | number | null;
  otherAssets?: string | number | null;
  other_assets?: string | number | null;
  cfOperating?: string | number | null;
  cf_operating?: string | number | null;
}

const pickNum = (
  row: StatementLike,
  camel: keyof StatementLike,
  snake: keyof StatementLike,
  fallback = 0,
): number => {
  const raw = row[camel] ?? row[snake];
  const parsed =
    raw !== undefined && raw !== null ? parseFloat(String(raw)) : NaN;
  return Number.isFinite(parsed) ? parsed : fallback;
};

/**
 * Computes all 8 individual Beneish M-Score components from two consecutive annual statements.
 */
export function computeBeneishComponents(
  current: StatementLike | undefined,
  previous: StatementLike | undefined,
): BeneishComponentsResult {
  if (!current || !previous) {
    return {
      dsri: 1.0,
      gmi: 1.0,
      aqi: 1.0,
      sgi: 1.0,
      depi: 1.0,
      sgai: 1.0,
      lvgi: 1.0,
      tata: 0.0,
      mScore: -2.5,
    };
  }
  const safeDiv = (num: number, den: number, fallback = 1.0) =>
    den > 0 ? num / den : fallback;
  const cSales = pickNum(current, "sales", "sales", 1) || 1;
  const pSales = pickNum(previous, "sales", "sales", 1) || 1;
  const cAssets = pickNum(current, "totalAssets", "total_assets", 1) || 1;
  const pAssets = pickNum(previous, "totalAssets", "total_assets", 1) || 1;
  const cRec = pickNum(current, "otherAssets", "other_assets") * 0.4;
  const pRec = pickNum(previous, "otherAssets", "other_assets") * 0.4;
  const dsri = safeDiv(cRec / cSales, pRec / pSales);
  const cGm =
    (cSales - pickNum(current, "materialCost", "material_cost")) / cSales;
  const pGm =
    (pSales - pickNum(previous, "materialCost", "material_cost")) / pSales;
  const gmi = safeDiv(pGm, cGm);
  const cNonCurr =
    (pickNum(current, "fixedAssets", "fixed_assets") +
      pickNum(current, "investments", "investments")) /
    cAssets;
  const pNonCurr =
    (pickNum(previous, "fixedAssets", "fixed_assets") +
      pickNum(previous, "investments", "investments")) /
    pAssets;
  const aqi = safeDiv(1 - cNonCurr, 1 - pNonCurr);
  const sgi = safeDiv(cSales, pSales);
  const cDep = pickNum(current, "depreciation", "depreciation");
  const pDep = pickNum(previous, "depreciation", "depreciation");
  const cFa = pickNum(current, "fixedAssets", "fixed_assets", 1) || 1;
  const pFa = pickNum(previous, "fixedAssets", "fixed_assets", 1) || 1;
  const depi = safeDiv(pDep / (pDep + pFa), cDep / (cDep + cFa));
  const cSga = pickNum(current, "otherExpenses", "other_expenses") / cSales;
  const pSga = pickNum(previous, "otherExpenses", "other_expenses") / pSales;
  const sgai = safeDiv(cSga, pSga);
  const cLev =
    (pickNum(current, "borrowings", "borrowings") +
      pickNum(current, "otherLiabilities", "other_liabilities")) /
    cAssets;
  const pLev =
    (pickNum(previous, "borrowings", "borrowings") +
      pickNum(previous, "otherLiabilities", "other_liabilities")) /
    pAssets;
  const lvgi = safeDiv(cLev, pLev);
  const tata =
    (pickNum(current, "netProfit", "net_profit") -
      pickNum(current, "cfOperating", "cf_operating")) /
    cAssets;
  const mScore =
    -4.84 +
    0.92 * dsri +
    0.528 * gmi +
    0.404 * aqi +
    0.892 * sgi +
    0.115 * depi -
    0.172 * sgai +
    4.679 * tata -
    0.327 * lvgi;
  const round2 = (v: number) => Math.round(v * 100) / 100;
  return {
    dsri: round2(dsri),
    gmi: round2(gmi),
    aqi: round2(aqi),
    sgi: round2(sgi),
    depi: round2(depi),
    sgai: round2(sgai),
    lvgi: round2(lvgi),
    tata: Math.round(tata * 1000) / 1000,
    mScore: round2(mScore),
  };
}

export interface DupontDecomposition {
  netProfitMarginPct: number;
  assetTurnover: number;
  equityMultiplier: number;
  roePct: number;
}

/**
 * Computes 3-step DuPont ROE decomposition using ExactDecimal.
 */
export function computeDupontDecomposition(
  stmt: StatementLike | undefined,
): DupontDecomposition {
  if (!stmt) {
    return {
      netProfitMarginPct: 0,
      assetTurnover: 0,
      equityMultiplier: 1,
      roePct: 0,
    };
  }
  const sales = ExactDecimal.from(stmt.sales ?? "0");
  const np = ExactDecimal.from(stmt.netProfit ?? stmt.net_profit ?? "0");
  const assets = ExactDecimal.from(
    stmt.totalAssets ?? stmt.total_assets ?? "0",
  );
  const equity = ExactDecimal.from(
    stmt.equityCapital ?? stmt.equity_capital ?? "0",
  ).plus(stmt.reserves ?? "0");
  const npm = sales.isPositive()
    ? (np.divOrNull(sales)?.times(100) ?? ExactDecimal.from(0))
    : ExactDecimal.from(0);
  const at = assets.isPositive()
    ? (sales.divOrNull(assets) ?? ExactDecimal.from(0))
    : ExactDecimal.from(0);
  const em = equity.isPositive()
    ? (assets.divOrNull(equity) ?? ExactDecimal.from(1))
    : ExactDecimal.from(1);
  const roe = npm.times(at).times(em);
  const round2 = (v: number) => Math.round(v * 100) / 100;
  return {
    netProfitMarginPct: round2(npm.toNumber()),
    assetTurnover: round2(at.toNumber()),
    equityMultiplier: round2(em.toNumber()),
    roePct: round2(roe.toNumber()),
  };
}

export interface ReverseDcfSensitivityMatrix {
  waccRates: number[];
  growthRates: number[];
  values: number[][];
}

/**
 * Computes a 5x5 WACC x 5Y-growth sensitivity grid of implied fair value per share.
 */
export function computeReverseDcfSensitivity(
  baseEps: number,
  terminalMultiple = 18,
): ReverseDcfSensitivityMatrix {
  const waccRates = [10, 11, 12, 13, 14];
  const growthRates = [4, 8, 12, 16, 20];
  const eps = Math.max(baseEps, 0.01);
  const values = waccRates.map((wacc) => {
    const r = wacc / 100;
    return growthRates.map((gPct) => {
      const g = gPct / 100;
      let pv = 0;
      for (let yr = 1; yr <= 5; yr++) {
        pv += (eps * Math.pow(1 + g, yr)) / Math.pow(1 + r, yr);
      }
      const terminalVal =
        (eps * Math.pow(1 + g, 5) * terminalMultiple) / Math.pow(1 + r, 5);
      return Math.round((pv + terminalVal) * 100) / 100;
    });
  });
  return { waccRates, growthRates, values };
}
