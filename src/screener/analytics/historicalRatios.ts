import { ExactDecimal } from "../domain/decimal.js";

function known(value: unknown): ExactDecimal | null {
  if (
    (typeof value !== "string" && typeof value !== "number") ||
    !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(String(value).trim())
  )
    return null;
  try {
    return new ExactDecimal(String(value).trim());
  } catch {
    return null;
  }
}
function sum(
  a: ExactDecimal | null,
  b: ExactDecimal | null,
): ExactDecimal | null {
  return a && b ? a.plus(b) : null;
}
function ratio(
  n: ExactDecimal | null,
  d: ExactDecimal | null,
  pct = false,
): number | null {
  if (!n || !d?.isPositive()) return null;
  const result =
    n
      .divOrNull(d)
      ?.times(pct ? 100 : 1)
      .round(2)
      .toNumber() ?? null;
  return result !== null && Number.isFinite(result) ? result : null;
}
export function historicalRatiosForStatement(ann: Record<string, unknown>) {
  const sales = known(ann.sales),
    netProfit = known(ann.net_profit);
  const netWorth = sum(known(ann.equity_capital), known(ann.reserves));
  const capitalEmployed = sum(netWorth, known(ann.borrowings));
  const pbt = known(ann.profit_before_tax),
    interest = known(ann.interest);
  const ebit = sum(pbt, interest);
  const totalAssets = known(ann.total_assets);
  const date =
    ann.period_end instanceof Date
      ? ann.period_end.toISOString().slice(0, 10)
      : String(ann.period_end ?? "").slice(0, 10);
  return {
    fiscalYear: ann.fiscal_year,
    periodName: ann.period_name,
    periodEnd: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null,
    // These returns use disclosed period-end balances, not average balances.
    roce: ratio(ebit, capitalEmployed, true),
    roe: ratio(netProfit, netWorth, true),
    // Receivables, inventories, trade payables and cost of goods sold are not represented
    // reliably by aggregate other assets/liabilities. Do not invent proxy balances.
    debtorDays: null,
    inventoryDays: null,
    daysPayable: null,
    cashConversionCycle: null,
    workingCapitalDays: null,
    opmPercent: ratio(known(ann.operating_profit), sales, true),
    npmPercent: ratio(netProfit, sales, true),
    assetTurnover: ratio(sales, totalAssets),
    roa: ratio(netProfit, totalAssets, true),
  };
}
