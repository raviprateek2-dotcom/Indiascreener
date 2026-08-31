/**
 * Structured row definitions and formatting mappings for FinancialsTable.
 * All property accessors map 1:1 to AnnualPeriod and QuarterlyPeriod types.
 */

import {
  EM_DASH,
  formatIndianCurrencyScaled,
  formatPercent,
  formatRatio,
} from "@/lib/format";
import type { AnnualPeriod, QuarterlyPeriod } from "@/lib/types";

export type Row<T> = {
  label: string;
  metric?: string;
  render: (period: T) => string;
  rawValue: (period: T) => number | null;
  highlightYoy?: boolean;
};

export const PERIODS_PER_YEAR = {
  annual: 1,
  quarterly: 4,
} as const;

export const CAGR_HORIZONS_YEARS = [1, 3, 5, 10] as const;

export const ANNUAL_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Revenue",
    metric: "revenue",
    render: (p) => formatIndianCurrencyScaled(p.revenue),
    rawValue: (p) => p.revenue,
    highlightYoy: true,
  },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
    rawValue: (p) => p.operating_profit,
    highlightYoy: true,
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct), rawValue: (p) => p.opm_pct },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
    rawValue: (p) => p.net_profit,
    highlightYoy: true,
  },
  {
    label: "EPS",
    metric: "eps",
    render: (p) => formatRatio(p.eps),
    rawValue: (p) => p.eps,
    highlightYoy: true,
  },
  {
    label: "Net margin",
    metric: "net_margin",
    render: (p) => formatPercent(p.net_margin),
    rawValue: (p) => p.net_margin,
  },
  { label: "ROE", metric: "roe", render: (p) => formatPercent(p.roe), rawValue: (p) => p.roe },
  {
    label: "ROCE",
    metric: "roce",
    render: (p) => formatPercent(p.roce),
    rawValue: (p) => p.roce,
  },
  {
    label: "Debt / equity",
    metric: "debt_to_equity",
    render: (p) => formatRatio(p.debt_to_equity),
    rawValue: (p) => p.debt_to_equity,
  },
];

export const QUARTERLY_ROWS: Row<QuarterlyPeriod>[] = [
  {
    label: "Revenue",
    metric: "revenue",
    render: (p) => formatIndianCurrencyScaled(p.revenue),
    rawValue: (p) => p.revenue,
    highlightYoy: true,
  },
  {
    label: "Operating profit",
    render: (p) => formatIndianCurrencyScaled(p.operating_profit),
    rawValue: (p) => p.operating_profit,
    highlightYoy: true,
  },
  { label: "OPM", render: (p) => formatPercent(p.opm_pct), rawValue: (p) => p.opm_pct },
  {
    label: "Net profit",
    metric: "net_profit",
    render: (p) => formatIndianCurrencyScaled(p.net_profit),
    rawValue: (p) => p.net_profit,
    highlightYoy: true,
  },
  {
    label: "Net margin",
    metric: "net_margin",
    render: (p) => {
      if (p.net_profit !== null && p.revenue !== null && p.revenue > 0) {
        return formatPercent((p.net_profit / p.revenue) * 100);
      }
      return EM_DASH;
    },
    rawValue: (p) => {
      if (p.net_profit !== null && p.revenue !== null && p.revenue > 0) {
        return (p.net_profit / p.revenue) * 100;
      }
      return null;
    },
  },
  {
    label: "EPS",
    metric: "eps",
    render: (p) => formatRatio(p.eps),
    rawValue: (p) => p.eps,
    highlightYoy: true,
  },
];

export const BALANCE_SHEET_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Total assets",
    render: (p) => formatIndianCurrencyScaled(p.total_assets),
    rawValue: (p) => p.total_assets,
    highlightYoy: true,
  },
  {
    label: "Total liabilities",
    render: (p) => formatIndianCurrencyScaled(p.total_liabilities),
    rawValue: (p) => p.total_liabilities,
    highlightYoy: true,
  },
  {
    label: "Total equity",
    render: (p) => formatIndianCurrencyScaled(p.total_equity),
    rawValue: (p) => p.total_equity,
    highlightYoy: true,
  },
  {
    label: "Total debt",
    render: (p) => formatIndianCurrencyScaled(p.total_debt),
    rawValue: (p) => p.total_debt,
    highlightYoy: true,
  },
  {
    label: "Cash",
    render: (p) => formatIndianCurrencyScaled(p.cash),
    rawValue: (p) => p.cash,
    highlightYoy: true,
  },
  {
    label: "Current assets",
    render: (p) => formatIndianCurrencyScaled(p.total_current_assets),
    rawValue: (p) => p.total_current_assets,
    highlightYoy: true,
  },
  {
    label: "Current liabilities",
    render: (p) => formatIndianCurrencyScaled(p.total_current_liabilities),
    rawValue: (p) => p.total_current_liabilities,
    highlightYoy: true,
  },
  {
    label: "Inventory",
    render: (p) => formatIndianCurrencyScaled(p.total_inventory),
    rawValue: (p) => p.total_inventory,
    highlightYoy: true,
  },
  {
    label: "Receivables",
    render: (p) => formatIndianCurrencyScaled(p.accounts_receivable),
    rawValue: (p) => p.accounts_receivable,
    highlightYoy: true,
  },
  {
    label: "Payables",
    render: (p) => formatIndianCurrencyScaled(p.accounts_payable),
    rawValue: (p) => p.accounts_payable,
    highlightYoy: true,
  },
  {
    label: "Net PP&E",
    render: (p) => formatIndianCurrencyScaled(p.net_ppe),
    rawValue: (p) => p.net_ppe,
    highlightYoy: true,
  },
  {
    label: "Retained earnings",
    render: (p) => formatIndianCurrencyScaled(p.retained_earnings),
    rawValue: (p) => p.retained_earnings,
    highlightYoy: true,
  },
];

export const INCOME_DETAIL_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Gross profit",
    render: (p) => formatIndianCurrencyScaled(p.gross_profit),
    rawValue: (p) => p.gross_profit,
    highlightYoy: true,
  },
  {
    label: "Cost of revenue",
    render: (p) => formatIndianCurrencyScaled(p.cost_of_revenue),
    rawValue: (p) => p.cost_of_revenue,
    highlightYoy: true,
  },
  {
    label: "EBITDA",
    render: (p) => formatIndianCurrencyScaled(p.ebitda),
    rawValue: (p) => p.ebitda,
    highlightYoy: true,
  },
  {
    label: "Income before tax",
    render: (p) => formatIndianCurrencyScaled(p.income_before_tax),
    rawValue: (p) => p.income_before_tax,
    highlightYoy: true,
  },
  {
    label: "Interest expense",
    render: (p) => formatIndianCurrencyScaled(p.interest_expense),
    rawValue: (p) => p.interest_expense,
    highlightYoy: true,
  },
  {
    label: "Tax expense",
    render: (p) => formatIndianCurrencyScaled(p.income_tax_expense),
    rawValue: (p) => p.income_tax_expense,
    highlightYoy: true,
  },
  {
    label: "D&A",
    render: (p) => formatIndianCurrencyScaled(p.depreciation_amortization),
    rawValue: (p) => p.depreciation_amortization,
    highlightYoy: true,
  },
  {
    label: "EBITDA margin",
    render: (p) => formatPercent(p.ebitda_margin),
    rawValue: (p) => p.ebitda_margin,
  },
];

export const CASH_FLOW_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Operating cash flow",
    render: (p) => formatIndianCurrencyScaled(p.operating_cash_flow),
    rawValue: (p) => p.operating_cash_flow,
    highlightYoy: true,
  },
  {
    label: "Capital expenditure",
    render: (p) => formatIndianCurrencyScaled(p.capital_expenditures),
    rawValue: (p) => p.capital_expenditures,
    highlightYoy: true,
  },
  {
    label: "Free cash flow",
    render: (p) => formatIndianCurrencyScaled(p.fcf),
    rawValue: (p) => p.fcf,
    highlightYoy: true,
  },
  {
    label: "OCF / net profit",
    render: (p) => formatRatio(p.ocf_to_net_profit),
    rawValue: (p) => p.ocf_to_net_profit,
  },
  {
    label: "FCF / Capex intensity",
    render: (p) => formatRatio(p.fcf_capex_intensity),
    rawValue: (p) => p.fcf_capex_intensity,
  },
];

export const RATIO_ROWS: Row<AnnualPeriod>[] = [
  {
    label: "Current ratio",
    render: (p) => formatRatio(p.current_ratio),
    rawValue: (p) => p.current_ratio,
  },
  {
    label: "Quick ratio",
    render: (p) => formatRatio(p.quick_ratio),
    rawValue: (p) => p.quick_ratio,
  },
  {
    label: "Interest coverage",
    render: (p) => formatRatio(p.interest_coverage),
    rawValue: (p) => p.interest_coverage,
  },
  {
    label: "Inventory days",
    render: (p) => formatRatio(p.inventory_days),
    rawValue: (p) => p.inventory_days,
  },
  {
    label: "Receivable days",
    render: (p) => formatRatio(p.receivable_days),
    rawValue: (p) => p.receivable_days,
  },
  {
    label: "Payable days",
    render: (p) => formatRatio(p.payable_days),
    rawValue: (p) => p.payable_days,
  },
  {
    label: "Cash conversion cycle",
    render: (p) => formatRatio(p.cash_conversion_cycle),
    rawValue: (p) => p.cash_conversion_cycle,
  },
  {
    label: "Working capital days",
    render: (p) => formatRatio(p.working_capital_days),
    rawValue: (p) => p.working_capital_days,
  },
  {
    label: "Fixed asset turnover",
    render: (p) => formatRatio(p.fixed_asset_turnover),
    rawValue: (p) => p.fixed_asset_turnover,
  },
  {
    label: "ROA",
    render: (p) => formatPercent(p.roa),
    rawValue: (p) => p.roa,
  },
  {
    label: "ROIC",
    render: (p) => formatPercent(p.roic),
    rawValue: (p) => p.roic,
  },
  {
    label: "Gross margin",
    render: (p) => formatPercent(p.gross_margin),
    rawValue: (p) => p.gross_margin,
  },
];
