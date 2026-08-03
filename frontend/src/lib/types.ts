/**
 * Types mirroring backend/app/services/company_detail.py's real response
 * shape. Every numeric field is `number | null` on purpose: the backend
 * deliberately returns null (never a fabricated 0) when data hasn't been
 * ingested, and that distinction has to survive into the UI. See
 * BUILD_PLAN.md's "don't fake it" instruction.
 *
 * Only the snapshot section is typed in full so far — the remaining
 * sections land with their own components, section by section.
 */

export type Snapshot = {
  cmp: number | null;
  day_change_abs: number | null;
  day_change_pct: number | null;
  as_of: string | null;
  market_cap: number | null;
  pe: number | null;
  ptb: number | null;
  book_value_per_share: number | null;
  roe: number | null;
  roce: number | null;
  dividend_yield: number | null;
  /**
   * Distinguishes "no dividend data ingested for this symbol at all"
   * from "verified real zero yield". Do not infer this from
   * `dividend_yield === null` in components — use this flag.
   */
  dividend_yield_available: boolean;
};

export type AnnualPeriod = {
  fiscal_year: string;
  reported_date: string | null;
  revenue: number | null;
  net_profit: number | null;
  eps: number | null;
  roe: number | null;
  roce: number | null;
  debt_to_equity: number | null;
  net_margin: number | null;
  asset_turnover: number | null;
  equity_multiplier: number | null;
  operating_profit: number | null;
  opm_pct: number | null;
};

export type QuarterlyPeriod = {
  quarter: string;
  reported_date: string | null;
  revenue: number | null;
  net_profit: number | null;
  eps: number | null;
  operating_profit: number | null;
  opm_pct: number | null;
};

export type Financials = {
  annual: AnnualPeriod[];
  annual_periods_available: number;
  quarterly: QuarterlyPeriod[];
  quarterly_periods_available: number;
  /**
   * Currently always `["consolidated"]` — standalone figures are not
   * ingested. Surfaced in the UI rather than hidden, so a user is never
   * left guessing which basis they're reading.
   */
  basis_available: string[];
};

/**
 * Null when the latest annual period is missing any of the three
 * factors — the backend returns the whole section as null rather than a
 * partial breakdown, since a DuPont decomposition with a missing term
 * isn't a decomposition.
 */
export type DuPont = {
  fiscal_year: string;
  net_margin_pct: number;
  asset_turnover: number;
  equity_multiplier: number;
  /** From a direct net_profit/equity calculation. */
  reported_roe: number | null;
  /** The three factors multiplied — a cross-check, not a restatement. */
  computed_roe: number;
};

export type ShareholdingPoint = {
  as_of_date: string;
  promoter_pct: number | null;
  promoter_pledge_pct: number | null;
  fii_pct: number | null;
  dii_pct: number | null;
  public_pct: number | null;
};

export type Shareholding = {
  trend: ShareholdingPoint[];
  /** Backend-computed: latest promoter pledge above the threshold below. */
  promoter_pledge_flagged: boolean;
  promoter_pledge_flag_threshold_pct: number;
};

export type ValuationPoint = {
  date: string;
  pe: number | null;
  /**
   * Always null: there is no verified IndianAPI source for EV/EBITDA, so
   * the backend returns null rather than estimating one. The UI says so
   * explicitly instead of silently omitting a metric people expect.
   */
  ev_ebitda: number | null;
  ptb: number | null;
};

export type CorporateAction = {
  action_date: string;
  type: string;
  /**
   * Free-text as reported (a ratio like "1:1", or an amount/percentage).
   * Deliberately not parsed into a number: the source mixes formats, and
   * coercing them would invent precision that isn't there.
   */
  ratio_or_amount: string | null;
};

export type NewsArticle = {
  published_at: string;
  title: string;
  summary: string | null;
  source_url: string | null;
  source_name: string | null;
};

/**
 * Sector peers within the Nifty 100, ranked by market cap descending
 * (companies with no market cap sort last, not as zero). Empty when the
 * company has no sector recorded or no other Nifty 100 company shares
 * it — an absence of peers, not an error.
 */
export type Peer = {
  symbol: string;
  name: string;
  market_cap: number | null;
  pe: number | null;
  ptb: number | null;
};

export type CompanyDetail = {
  symbol: string;
  name: string;
  sector: string | null;
  industry: string | null;
  exchange_bse: string | null;
  exchange_nse: string | null;
  listing_date: string | null;
  snapshot: Snapshot;
  financials: Financials;
  dupont: DuPont | null;
  shareholding: Shareholding;
  valuation_history: ValuationPoint[];
  corporate_actions: CorporateAction[];
  news: NewsArticle[];
  peers: Peer[];
  disclaimer: string;
};

export type PricePoint = {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number | null;
  volume: number | null;
  /**
   * True only when open, high AND low are all present. Historical rows
   * carry close alone — IndianAPI has no OHLC source, and Bhavcopy (the
   * one narrow exception) is ingested forward-only because its raw
   * prices can't be mixed with IndianAPI's adjusted ones. Candles are
   * drawn only where this is true; everything else renders as a close
   * line, never as a synthesised flat candle.
   */
  has_ohlc: boolean;
};

export type IndicatorPoint = {
  date: string;
  sma_50: number | null;
  sma_200: number | null;
  rsi_14: number | null;
  macd: number | null;
  macd_signal: number | null;
};

export type PriceRange = "1m" | "6m" | "1y" | "5y" | "max";

export type PriceSeries = {
  symbol: string;
  range: string;
  prices: PricePoint[];
  indicators: IndicatorPoint[];
  corporate_actions: CorporateAction[];
  points: number;
  ohlc_points: number;
  /** First date with true OHLC, so the UI can say where candles begin. */
  ohlc_from: string | null;
  ohlc_complete: boolean;
  disclaimer: string;
};

/** One row of GET /companies/compare/custom. */
export type CompareRow = {
  symbol: string;
  name: string;
  sector: string | null;
  cmp: number | null;
  market_cap: number | null;
  pe: number | null;
  ptb: number | null;
  roe: number | null;
  roce: number | null;
  debt_to_equity: number | null;
};

export type CustomCompare = {
  requested: string[];
  results: CompareRow[];
  disclaimer: string;
};
