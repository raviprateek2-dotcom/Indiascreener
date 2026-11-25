import { ExactDecimal } from '../domain/decimal.js';
import type { FinancialStatementRow } from '../domain/types.js';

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
  const { currentPrice, sharesOutstanding, marketCap, latestAnnual, previousAnnual, annual3YrAgo, annual5YrAgo, ttmQuarterRows } = inputs;

  const priceDec = ExactDecimal.from(currentPrice);
  const sharesDec = ExactDecimal.from(sharesOutstanding);
  const mcapDec = ExactDecimal.from(marketCap);

  // Net Worth (Equity + Reserves)
  const equityDec = ExactDecimal.from(latestAnnual.equityCapital);
  const reservesDec = ExactDecimal.from(latestAnnual.reserves);
  const netWorthDec = equityDec.plus(reservesDec);

  // Book Value per Share
  const bookValuePerShare = sharesDec.isPositive() && netWorthDec.isPositive()
    ? netWorthDec.divOrNull(sharesDec)
    : null;

  // Price to Book
  const priceToBook = bookValuePerShare && bookValuePerShare.isPositive()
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
  const peRatio = ttmEps.isPositive()
    ? priceDec.divOrNull(ttmEps)
    : null;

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
  const pegRatio = peRatio && profit3YrCAGR && profit3YrCAGR.isPositive()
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
export function calculatePiotroskiScore(current: FinancialStatementRow, previous?: FinancialStatementRow): number {
  if (!previous) return 5;
  let score = 0;

  const currentNP = parseFloat(current.netProfit);
  const currentAssets = parseFloat(current.totalAssets || '1');
  const previousAssets = parseFloat(previous.totalAssets || '1');
  const currentCFO = parseFloat(current.cfOperating || '0');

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
  const currDebtRatio = parseFloat(current.borrowings || '0') / (currentAssets || 1);
  const prevDebtRatio = parseFloat(previous.borrowings || '0') / (previousAssets || 1);
  if (currDebtRatio <= prevDebtRatio) score++;

  // 6. Higher Current Ratio (approximate from liabilities)
  const currLiab = parseFloat(current.otherLiabilities || '1');
  const prevLiab = parseFloat(previous.otherLiabilities || '1');
  if (parseFloat(current.otherAssets || '0') / (currLiab || 1) > parseFloat(previous.otherAssets || '0') / (prevLiab || 1)) score++;

  // 7. No Dilution (Shares outstanding or equity capital did not increase)
  if (parseFloat(current.equityCapital || '0') <= parseFloat(previous.equityCapital || '0')) score++;

  // 8. Higher Gross / Operating Margin
  if (parseFloat(current.opmPercent) >= parseFloat(previous.opmPercent)) score++;

  // 9. Higher Asset Turnover (Sales / Assets)
  const currTurnover = parseFloat(current.sales) / (currentAssets || 1);
  const prevTurnover = parseFloat(previous.sales) / (previousAssets || 1);
  if (currTurnover >= prevTurnover) score++;

  return score;
}

export interface CorporateActionAdjustment {
  actionType: 'SPLIT' | 'BONUS' | 'RIGHTS' | 'DIVIDEND' | string;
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
  actions: CorporateActionAdjustment[]
): string | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  let adjusted = ExactDecimal.from(value);
  for (const action of actions) {
    if (action.actionType !== 'SPLIT' && action.actionType !== 'BONUS') {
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
