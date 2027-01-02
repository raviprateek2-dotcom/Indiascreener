export interface MetricDefinition {
  canonicalColumn: string;
  displayName: string;
  description: string;
  unit: string;
  dataType: "numeric" | "text";
}

export const METRIC_WHITELIST: Record<string, MetricDefinition> = {
  // Valuation
  "market capitalization": {
    canonicalColumn: "market_cap",
    displayName: "Market Capitalization",
    description: "Total market value in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "market cap": {
    canonicalColumn: "market_cap",
    displayName: "Market Capitalization",
    description: "Total market value in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "current price": {
    canonicalColumn: "current_price",
    displayName: "Current Price",
    description: "Last traded price in ₹",
    unit: "₹",
    dataType: "numeric",
  },
  cmp: {
    canonicalColumn: "current_price",
    displayName: "Current Price",
    description: "Current market price",
    unit: "₹",
    dataType: "numeric",
  },
  price: {
    canonicalColumn: "current_price",
    displayName: "Current Price",
    description: "Current price",
    unit: "₹",
    dataType: "numeric",
  },
  "price to earning": {
    canonicalColumn: "pe_ratio",
    displayName: "Price to Earning",
    description: "Price to TTM Earnings ratio",
    unit: "x",
    dataType: "numeric",
  },
  pe: {
    canonicalColumn: "pe_ratio",
    displayName: "Price to Earning",
    description: "P/E ratio",
    unit: "x",
    dataType: "numeric",
  },
  "p/e": {
    canonicalColumn: "pe_ratio",
    displayName: "Price to Earning",
    description: "P/E ratio",
    unit: "x",
    dataType: "numeric",
  },
  "book value": {
    canonicalColumn: "book_value",
    displayName: "Book Value",
    description: "Book value per share in ₹",
    unit: "₹",
    dataType: "numeric",
  },
  "price to book": {
    canonicalColumn: "price_to_book",
    displayName: "Price to Book",
    description: "Price to Book value ratio",
    unit: "x",
    dataType: "numeric",
  },
  pb: {
    canonicalColumn: "price_to_book",
    displayName: "Price to Book",
    description: "P/B ratio",
    unit: "x",
    dataType: "numeric",
  },
  "p/b": {
    canonicalColumn: "price_to_book",
    displayName: "Price to Book",
    description: "P/B ratio",
    unit: "x",
    dataType: "numeric",
  },
  "dividend yield": {
    canonicalColumn: "dividend_yield",
    displayName: "Dividend Yield",
    description: "Annual dividend yield %",
    unit: "%",
    dataType: "numeric",
  },
  "face value": {
    canonicalColumn: "face_value",
    displayName: "Face Value",
    description: "Face value per share",
    unit: "₹",
    dataType: "numeric",
  },
  "peg ratio": {
    canonicalColumn: "peg_ratio",
    displayName: "PEG Ratio",
    description: "Price/Earnings to Growth ratio",
    unit: "x",
    dataType: "numeric",
  },
  "ev to ebitda": {
    canonicalColumn: "ev_to_ebitda",
    displayName: "EV to EBITDA",
    description: "Enterprise value to EBITDA",
    unit: "x",
    dataType: "numeric",
  },
  "ev/ebitda": {
    canonicalColumn: "ev_to_ebitda",
    displayName: "EV to EBITDA",
    description: "Enterprise value to EBITDA",
    unit: "x",
    dataType: "numeric",
  },

  // Profitability & Return Ratios
  roce: {
    canonicalColumn: "roce",
    displayName: "ROCE",
    description: "Return on Capital Employed %",
    unit: "%",
    dataType: "numeric",
  },
  "return on capital employed": {
    canonicalColumn: "roce",
    displayName: "ROCE",
    description: "Return on capital employed %",
    unit: "%",
    dataType: "numeric",
  },
  roe: {
    canonicalColumn: "roe",
    displayName: "Return on equity",
    description: "Return on Equity %",
    unit: "%",
    dataType: "numeric",
  },
  "return on equity": {
    canonicalColumn: "roe",
    displayName: "Return on equity",
    description: "Return on equity %",
    unit: "%",
    dataType: "numeric",
  },
  "operating margin": {
    canonicalColumn: "opm_percent",
    displayName: "Operating Margin",
    description: "Operating profit margin %",
    unit: "%",
    dataType: "numeric",
  },
  opm: {
    canonicalColumn: "opm_percent",
    displayName: "Operating Margin",
    description: "Operating profit margin %",
    unit: "%",
    dataType: "numeric",
  },

  // Debt & Solvency
  "debt to equity": {
    canonicalColumn: "debt_to_equity",
    displayName: "Debt to equity",
    description: "Total Debt to Equity ratio",
    unit: "x",
    dataType: "numeric",
  },
  "total debt": {
    canonicalColumn: "total_debt",
    displayName: "Total Debt",
    description: "Total borrowings in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "interest coverage": {
    canonicalColumn: "interest_coverage",
    displayName: "Interest Coverage",
    description: "EBIT / Interest ratio",
    unit: "x",
    dataType: "numeric",
  },

  // Growth Metrics
  "sales growth 3yrs": {
    canonicalColumn: "sales_growth_3yr",
    displayName: "Sales growth 3yrs",
    description: "3-year sales CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "sales growth 3yr": {
    canonicalColumn: "sales_growth_3yr",
    displayName: "Sales growth 3yrs",
    description: "3-year sales CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "sales growth 5yrs": {
    canonicalColumn: "sales_growth_5yr",
    displayName: "Sales growth 5yrs",
    description: "5-year sales CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "sales growth 5yr": {
    canonicalColumn: "sales_growth_5yr",
    displayName: "Sales growth 5yrs",
    description: "5-year sales CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "profit growth 3yrs": {
    canonicalColumn: "profit_growth_3yr",
    displayName: "Profit growth 3yrs",
    description: "3-year profit CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "profit growth 3yr": {
    canonicalColumn: "profit_growth_3yr",
    displayName: "Profit growth 3yrs",
    description: "3-year profit CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "profit growth 5yrs": {
    canonicalColumn: "profit_growth_5yr",
    displayName: "Profit growth 5yrs",
    description: "5-year profit CAGR %",
    unit: "%",
    dataType: "numeric",
  },
  "profit growth 5yr": {
    canonicalColumn: "profit_growth_5yr",
    displayName: "Profit growth 5yrs",
    description: "5-year profit CAGR %",
    unit: "%",
    dataType: "numeric",
  },

  // Absolute Financials (TTM)
  sales: {
    canonicalColumn: "ttm_sales",
    displayName: "Sales",
    description: "Trailing 12-month sales in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "ttm sales": {
    canonicalColumn: "ttm_sales",
    displayName: "Sales",
    description: "Trailing 12-month sales in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "net profit": {
    canonicalColumn: "ttm_net_profit",
    displayName: "Net Profit",
    description: "Trailing 12-month net profit in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  "ttm net profit": {
    canonicalColumn: "ttm_net_profit",
    displayName: "Net Profit",
    description: "Trailing 12-month net profit in ₹ Cr",
    unit: "₹ Cr",
    dataType: "numeric",
  },
  eps: {
    canonicalColumn: "ttm_eps",
    displayName: "EPS",
    description: "Trailing 12-month earnings per share",
    unit: "₹",
    dataType: "numeric",
  },
  "ttm eps": {
    canonicalColumn: "ttm_eps",
    displayName: "EPS",
    description: "Trailing 12-month earnings per share",
    unit: "₹",
    dataType: "numeric",
  },

  // Technical Indicators (computed from verified exchange OHLC)
  rsi14: {
    canonicalColumn: "ct.rsi_14",
    displayName: "RSI14",
    description: "14-session Wilder RSI (requires >= 15 sessions)",
    unit: "",
    dataType: "numeric",
  },
  rsi: {
    canonicalColumn: "ct.rsi_14",
    displayName: "RSI14",
    description: "14-session Wilder RSI",
    unit: "",
    dataType: "numeric",
  },
  sma50: {
    canonicalColumn: "ct.sma_50",
    displayName: "SMA50",
    description: "50-session Simple Moving Average (requires >= 50 sessions)",
    unit: "₹",
    dataType: "numeric",
  },
  sma200: {
    canonicalColumn: "ct.sma_200",
    displayName: "SMA200",
    description: "200-session Simple Moving Average (requires >= 200 sessions)",
    unit: "₹",
    dataType: "numeric",
  },
  "1d return": {
    canonicalColumn: "ct.return_1d_pct",
    displayName: "1D Return",
    description: "Latest verified session return %",
    unit: "%",
    dataType: "numeric",
  },
  "return 1d": {
    canonicalColumn: "ct.return_1d_pct",
    displayName: "1D Return",
    description: "Latest verified session return %",
    unit: "%",
    dataType: "numeric",
  },
  "1m return": {
    canonicalColumn: "ct.return_1m_pct",
    displayName: "1M Return",
    description: "20-session price return %",
    unit: "%",
    dataType: "numeric",
  },
  "return 1m": {
    canonicalColumn: "ct.return_1m_pct",
    displayName: "1M Return",
    description: "20-session price return %",
    unit: "%",
    dataType: "numeric",
  },
  "technical history days": {
    canonicalColumn: "ct.session_count",
    displayName: "Technical History Days",
    description: "Verified exchange OHLC sessions available",
    unit: "days",
    dataType: "numeric",
  },

  // Categorical Filters
  sector: {
    canonicalColumn: "sector",
    displayName: "Sector",
    description: "Economic sector",
    unit: "",
    dataType: "text",
  },
  industry: {
    canonicalColumn: "industry",
    displayName: "Industry",
    description: "Specific industry classification",
    unit: "",
    dataType: "text",
  },
};

export function lookupMetric(rawName: string): MetricDefinition | null {
  const normalized = rawName.trim().toLowerCase().replace(/\s+/g, " ");
  return METRIC_WHITELIST[normalized] || null;
}
