/**
 * Comprehensive Metric Definitions Dictionary — TheScreener Terminal.
 *
 * Provides structured educational and analytical context for every core financial
 * metric across the platform. Powers MetricExplainer tooltips, modal sheets, and
 * progressive disclosure cards.
 */

export interface MetricDefinition {
  key: string;
  name: string;
  category: "valuation" | "profitability" | "solvency" | "growth" | "forensic" | "efficiency" | "technical" | "shareholding";
  shortDef: string;
  formula: string;
  interpretation: string;
  benchmark: string;
  warning?: string;
}

export const METRIC_DEFINITIONS: Record<string, MetricDefinition> = {
  roe: {
    key: "roe",
    name: "Return on Equity (ROE)",
    category: "profitability",
    shortDef: "Measures profitability generated from shareholders' invested equity.",
    formula: "(Net Profit / Total Shareholders' Equity) × 100",
    interpretation: "Higher indicates efficient capital compounding. Sustained ROE > 15-20% usually signals an enduring competitive moat.",
    benchmark: "Healthy: > 15% · Superior: > 20%",
    warning: "Can be artificially boosted by excessive financial leverage/debt (check DuPont equity multiplier).",
  },
  roce: {
    key: "roce",
    name: "Return on Capital Employed (ROCE)",
    category: "profitability",
    shortDef: "Measures operating return generated across total capital (equity + long-term debt).",
    formula: "[Operating Profit (EBIT) / Capital Employed] × 100",
    interpretation: "The purest gauge of business economic quality. Compares operating profit to both debt and equity providers.",
    benchmark: "Healthy: > 15% · Superior: > 25%",
    warning: "Less meaningful for pure financial institutions / banks due to their deposit-funded liability model.",
  },
  pe: {
    key: "pe",
    name: "Price-to-Earnings Ratio (P/E)",
    category: "valuation",
    shortDef: "Ratio of current share price to Trailing Twelve Month (TTM) earnings per share.",
    formula: "Current Market Price / Diluted EPS (TTM)",
    interpretation: "Reflects market growth expectations. Lower P/E relative to sector or historical median can signal value.",
    benchmark: "Sector-dependent; Compare with 5Y/10Y median and EPS CAGR.",
    warning: "Cyclical peaks often look deceptively cheap (low P/E) right before earnings collapse.",
  },
  ev_ebitda: {
    key: "ev_ebitda",
    name: "Enterprise Value to EBITDA (EV/EBITDA)",
    category: "valuation",
    shortDef: "Capital structure-neutral valuation multiple comparing company value to operating cash profit.",
    formula: "Enterprise Value (Market Cap + Net Debt) / EBITDA",
    interpretation: "Preferred over P/E for capital-intensive companies because it removes distortion from differing debt levels and depreciation policies.",
    benchmark: "Value: < 10x · Growth: 12-18x · High Growth/Moat: > 20x",
  },
  pb: {
    key: "pb",
    name: "Price-to-Book Ratio (P/B)",
    category: "valuation",
    shortDef: "Ratio of market capitalization to tangible net worth (shareholders' equity).",
    formula: "Current Market Price / Book Value Per Share",
    interpretation: "Primary valuation tool for banking/NBFCs and capital-heavy asset owners.",
    benchmark: "Banks: 1.0 - 2.5x · High Asset Quality: > 3.0x",
    warning: "Ignores intangible assets, software IP, brand value, and R&D capitalisation for modern asset-light firms.",
  },
  debt_to_equity: {
    key: "debt_to_equity",
    name: "Debt-to-Equity Ratio (D/E)",
    category: "solvency",
    shortDef: "Proportion of borrowed interest-bearing debt relative to shareholders' equity.",
    formula: "Total Interest-Bearing Debt / Total Shareholders' Equity",
    interpretation: "Measures financial risk and solvency runway. Low D/E protects the company during industry downturns.",
    benchmark: "Conservative: < 0.5x · Manageable: < 1.0x · High Risk: > 1.5x",
    warning: "Not applicable to banks and NBFCs, where borrowing/deposits are core inventory.",
  },
  interest_coverage: {
    key: "interest_coverage",
    name: "Interest Coverage Ratio",
    category: "solvency",
    shortDef: "Number of times operating profit (EBIT) covers annual interest obligations.",
    formula: "Operating Profit (EBIT) / Annual Finance Costs",
    interpretation: "High coverage means safety buffer against rate hikes and revenue slowdowns.",
    benchmark: "Safe: > 3.0x · Robust: > 5.0x · Dangerous: < 1.5x",
  },
  current_ratio: {
    key: "current_ratio",
    name: "Current Ratio",
    category: "solvency",
    shortDef: "Measures ability to pay short-term obligations (due within 12 months) with liquid assets.",
    formula: "Current Assets / Current Liabilities",
    interpretation: "Demonstrates working capital cushion. Values below 1.0 may signal liquidity squeeze.",
    benchmark: "Adequate: 1.2x - 2.0x",
  },
  piotroski: {
    key: "piotroski",
    name: "Piotroski F-Score",
    category: "forensic",
    shortDef: "9-point quantitative score assessing fundamental financial health and improvement across 3 dimensions.",
    formula: "Sum of 9 binary criteria: Profitability (4 pts), Leverage & Liquidity (3 pts), Operating Efficiency (2 pts)",
    interpretation: "8-9 represents fortress financial strength; 0-2 indicates high operational stress and distress risk.",
    benchmark: "Strong: 7 - 9 · Neutral: 4 - 6 · Weak: 0 - 3",
  },
  altman_z: {
    key: "altman_z",
    name: "Altman Z-Score",
    category: "forensic",
    shortDef: "Predictive model assessing bankruptcy risk within a 2-year horizon.",
    formula: "1.2×(Working Capital/Total Assets) + 1.4×(Retained Earnings/Total Assets) + 3.3×(EBIT/Total Assets) + 0.6×(Market Cap/Total Liabilities) + 0.999×(Sales/Total Assets)",
    interpretation: "Quantifies structural solvency and default probability.",
    benchmark: "Safe Zone: > 2.99 · Grey Zone: 1.81 - 2.99 · Distress Zone: < 1.81",
  },
  beneish_m: {
    key: "beneish_m",
    name: "Beneish M-Score",
    category: "forensic",
    shortDef: "Forensic mathematical model designed to detect high probability of earnings manipulation.",
    formula: "Composite of 8 financial statement indices tracking abnormal accruals, gross margin decay, and asset quality drift.",
    interpretation: "Scores less negative than -1.78 indicate elevated risk of aggressive accounting or fabricated revenue.",
    benchmark: "Safe: < -2.22 · Elevated Risk: > -1.78",
  },
  fcf: {
    key: "fcf",
    name: "Free Cash Flow (FCF)",
    category: "efficiency",
    shortDef: "Cash generated from core operations remaining after necessary capital expenditures (CapEx).",
    formula: "Cash from Operations (CFO) - Capital Expenditures (CapEx)",
    interpretation: "The definitive source of shareholder value, dividend funding, and self-financed expansion.",
    benchmark: "Should consistently be positive and track or exceed Net Profit over 3-5 year cycles.",
  },
  cfo_to_pat: {
    key: "cfo_to_pat",
    name: "Cash Flow to PAT Ratio (CFO / PAT)",
    category: "forensic",
    shortDef: "Measures what percentage of reported accounting net profits convert into actual cash flow.",
    formula: "Cash from Operations (CFO) / Profit After Tax (PAT)",
    interpretation: "A crucial earnings quality metric. Ratios persistently below 0.8 suggest uncollected receivables or aggressive revenue booking.",
    benchmark: "Quality Standard: > 0.80 · Excellent: > 1.00",
  },
  operating_margin: {
    key: "operating_margin",
    name: "Operating Profit Margin (OPM)",
    category: "profitability",
    shortDef: "Percentage of top-line revenue remaining after paying for direct costs of goods sold and operating expenses.",
    formula: "(Operating Profit / Total Revenue) × 100",
    interpretation: "Direct measure of pricing power, operational leverage, and unit economics.",
    benchmark: "Industry specific; expanding margins year-over-year signal pricing power.",
  },
  net_margin: {
    key: "net_margin",
    name: "Net Profit Margin (NPM)",
    category: "profitability",
    shortDef: "Percentage of total revenue that translates into net profit after interest, depreciation, and taxes.",
    formula: "(Profit After Tax / Total Revenue) × 100",
    interpretation: "Shows bottom-line efficiency. Useful for assessing how well management controls non-operating overhead.",
    benchmark: "Healthy: > 10% · Elite: > 20%",
  },
  sales_cagr_3y: {
    key: "sales_cagr_3y",
    name: "3-Year Revenue CAGR",
    category: "growth",
    shortDef: "Compound Annual Growth Rate of top-line revenues over the past 3 fiscal years.",
    formula: "[(Revenue_FY_Latest / Revenue_FY_T-3)^(1/3) - 1] × 100",
    interpretation: "Smooths out short-term quarterly fluctuations to reveal structural business growth trajectory.",
    benchmark: "Moderate: 10-15% · Rapid Compounder: > 20%",
  },
  profit_cagr_3y: {
    key: "profit_cagr_3y",
    name: "3-Year PAT CAGR",
    category: "growth",
    shortDef: "Compound Annual Growth Rate of bottom-line net profits over the past 3 fiscal years.",
    formula: "[(PAT_FY_Latest / PAT_FY_T-3)^(1/3) - 1] × 100",
    interpretation: "Profit CAGR consistently higher than revenue CAGR indicates operational leverage and margin expansion.",
    benchmark: "High Quality: > 15-20%",
  },
  dividend_yield: {
    key: "dividend_yield",
    name: "Dividend Yield",
    category: "valuation",
    shortDef: "Annual dividend payout expressed as a percentage of current share market price.",
    formula: "(Total Annual Dividend Per Share / Current Market Price) × 100",
    interpretation: "Provides steady cash flow return on equity investments.",
    benchmark: "Indian Market Average: ~1.2% · High Yield: > 3.0%",
    warning: "Extremely high dividend yield (>7%) can indicate a value trap or cyclical profit peak.",
  },
  promoter_holding: {
    key: "promoter_holding",
    name: "Promoter Shareholding",
    category: "shareholding",
    shortDef: "Percentage of equity shares owned by founding promoters.",
    formula: "(Promoter Shares / Total Outstanding Shares) × 100",
    interpretation: "High promoter ownership aligns management incentives with minority shareholders.",
    benchmark: "Favourable: > 50% · Watch for promoter pledge percentage (should be 0%).",
    warning: "Always check promoter pledging — high pledges create margin call liquidation risks.",
  },
  fii_holding: {
    key: "fii_holding",
    name: "Foreign Institutional (FII) Holding",
    category: "shareholding",
    shortDef: "Percentage of equity shares held by foreign institutional investors and global funds.",
    formula: "(FII Shares / Total Outstanding Shares) × 100",
    interpretation: "Tracks institutional global conviction and foreign capital inflows.",
    benchmark: "High Institutional Interest: > 15%",
  },
  dii_holding: {
    key: "dii_holding",
    name: "Domestic Institutional (DII) Holding",
    category: "shareholding",
    shortDef: "Percentage of equity shares held by Indian mutual funds, insurance providers, and pensions.",
    formula: "(DII Shares / Total Outstanding Shares) × 100",
    interpretation: "Represents domestic institutional support that dampens global volatility.",
    benchmark: "Solid Support: > 10%",
  },
  rsi: {
    key: "rsi",
    name: "Relative Strength Index (14D)",
    category: "technical",
    shortDef: "Momentum oscillator measuring the speed and magnitude of recent price movements on a scale of 0 to 100.",
    formula: "100 - [100 / (1 + Average Gain over 14 periods / Average Loss over 14 periods)]",
    interpretation: "Identifies momentum extremes and divergence.",
    benchmark: "Oversold: < 30 · Neutral: 40 - 60 · Overbought: > 70",
  },
  dma_200: {
    key: "dma_200",
    name: "200-Day Moving Average",
    category: "technical",
    shortDef: "Average closing price over the last 200 trading sessions, defining long-term market trend.",
    formula: "Sum of last 200 daily close prices / 200",
    interpretation: "Prices trading above 200 DMA indicate long-term structural bull trend; below indicates bear trend.",
    benchmark: "Bullish: Price > 200 DMA with rising slope",
  },
  dupont_tax_burden: {
    key: "dupont_tax_burden",
    name: "DuPont Tax Burden",
    category: "efficiency",
    shortDef: "Stage 1 of 5-Stage DuPont: Measures how much operating profit is retained after income tax.",
    formula: "Net Profit / Earnings Before Tax (EBT)",
    interpretation: "Higher ratio means lower tax leakage or efficient tax optimization.",
    benchmark: "Typical: 0.70 - 0.80 (reflecting statutory 22-25% Indian corporate tax)",
  },
  dupont_interest_burden: {
    key: "dupont_interest_burden",
    name: "DuPont Interest Burden",
    category: "efficiency",
    shortDef: "Stage 2 of 5-Stage DuPont: Measures the proportion of operating profits left after paying interest charges.",
    formula: "Earnings Before Tax (EBT) / Operating Profit (EBIT)",
    interpretation: "Values close to 1.0 indicate negligible debt burden. Sub-0.70 values reflect high interest drag.",
    benchmark: "Debt-free / Healthy: 0.90 - 1.00",
  },
  dupont_opm: {
    key: "dupont_opm",
    name: "DuPont Operating Margin",
    category: "profitability",
    shortDef: "Stage 3 of 5-Stage DuPont: Core business operational profitability per rupee of sales.",
    formula: "Operating Profit (EBIT) / Sales Revenue",
    interpretation: "Reflects pure business unit economics independent of capital structure and tax rates.",
    benchmark: "Higher is better; assess trend stability across economic cycles.",
  },
  dupont_asset_turnover: {
    key: "dupont_asset_turnover",
    name: "DuPont Asset Turnover",
    category: "efficiency",
    shortDef: "Stage 4 of 5-Stage DuPont: Sales generated per unit of total asset investment.",
    formula: "Sales Revenue / Average Total Assets",
    interpretation: "Measures capital efficiency and asset utilization intensity.",
    benchmark: "Retail/FMCG: > 1.5 - 2.5x · Heavy Infrastructure: 0.5 - 1.0x",
  },
  dupont_equity_multiplier: {
    key: "dupont_equity_multiplier",
    name: "DuPont Equity Multiplier (Leverage)",
    category: "solvency",
    shortDef: "Stage 5 of 5-Stage DuPont: Financial leverage factor measuring assets supported per rupee of equity.",
    formula: "Average Total Assets / Average Shareholders' Equity",
    interpretation: "Values above 2.5x mean significant debt leverage is being used to amplify ROE.",
    benchmark: "Conservative: 1.0 - 1.8x · Highly Leveraged: > 3.0x",
    warning: "If high ROE is driven primarily by this multiplier rather than margin or asset turnover, quality is fragile.",
  },
};

/**
 * Lookup helper returning a metric definition or a fallback object.
 */
export function getMetricDefinition(metricKey: string): MetricDefinition | undefined {
  if (!metricKey) return undefined;
  const normalized = metricKey.toLowerCase().replace(/[- /]/g, "_");
  return METRIC_DEFINITIONS[normalized] || METRIC_DEFINITIONS[metricKey.toLowerCase()];
}
