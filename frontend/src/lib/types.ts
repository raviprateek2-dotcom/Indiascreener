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
  /** Large/Mid/Small Cap — canonical classification shared with the
   * screener snapshot and market movers, sourced from real NSE index
   * membership where available, falling back to a market-cap threshold
   * otherwise. Always populated, even when market cap itself is null. */
  cap_tier: string;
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
  // Balance sheet and cash flow -- real, annual-only (IndianAPI never
  // carries these for quarterly/interim periods).
  total_assets: number | null;
  total_liabilities: number | null;
  total_equity: number | null;
  total_debt: number | null;
  cash: number | null;
  total_current_assets: number | null;
  total_current_liabilities: number | null;
  total_inventory: number | null;
  accounts_receivable: number | null;
  accounts_payable: number | null;
  net_ppe: number | null;
  retained_earnings: number | null;
  operating_cash_flow: number | null;
  capital_expenditures: number | null;
  fcf: number | null;
  gross_profit: number | null;
  cost_of_revenue: number | null;
  depreciation_amortization: number | null;
  interest_expense: number | null;
  income_tax_expense: number | null;
  income_before_tax: number | null;
  ebitda: number | null;
  shares_outstanding: number | null;
  gross_margin: number | null;
  ebitda_margin: number | null;
  current_ratio: number | null;
  quick_ratio: number | null;
  inventory_days: number | null;
  receivable_days: number | null;
  payable_days: number | null;
  cash_conversion_cycle: number | null;
  fixed_asset_turnover: number | null;
  interest_coverage: number | null;
  net_debt_to_ebitda: number | null;
  roa: number | null;
  roic: number | null;
  ocf_to_net_profit: number | null;
  fcf_capex_intensity: number | null;
  working_capital_days: number | null;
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

/**
 * Computed from our own stored close prices and reported EPS/book
 * value, not from IndianAPI (which gives no historical P/E/P/B series
 * at all). Approximate — see ValuationHistory.tsx for the methodology
 * and its disclosed limitation.
 */
export type ComputedValuationPoint = {
  date: string;
  computed_pe: number | null;
  computed_ptb: number | null;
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
 * Industry peers within our universe, ranked by market cap descending
 * (companies with no market cap sort last, not as zero). Empty when the
 * company has no industry recorded or no other company in our universe shares
 * it — an absence of peers, not an error.
 */
export type Peer = {
  symbol: string;
  name: string;
  market_cap: number | null;
  pe: number | null;
  ptb: number | null;
  /** Optional extended metrics for the Sub-Industry Leaderboard */
  roce?: number | null;
  opm?: number | null;
  revenue_cagr_3y?: number | null;
};

/**
 * Prompt 18a — this company's percentile rank against real industry
 * peers for one metric, plus the peer median. Never a blended/composite
 * score across metrics: each entry stands alone. `percentile` is the
 * share of `peer_count` other real companies this value beats (0-100),
 * excluding this company itself from both the count and the median.
 */
export type PeerPercentile = {
  metric: string;
  display_name: string;
  unit: string;
  value: number;
  peer_median: number;
  percentile: number;
  peer_count: number;
};

/**
 * Prompt 18c — one tile in the editable key-metrics header: this
 * company's own value for one metric from the Slice A registry.
 * `value` is null (rendered as an em-dash) rather than the tile being
 * dropped, when this company has no real data for that metric.
 */
export type KeyMetric = {
  metric: string;
  display_name: string;
  unit: string;
  value: number | null;
};

/** One entry in the full metric registry a key-metrics picker offers. */
export type AvailableMetric = {
  metric: string;
  display_name: string;
  unit: string;
  category: string;
};

export type KeyMetricsPreference = {
  selected: string[];
  is_default: boolean;
  default?: string[];
  available?: AvailableMetric[];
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
  /** Prompt 18c — the resolved key-metrics header, in display order:
   * this account's saved selection if logged in and customised, else
   * the platform default. */
  key_metrics: KeyMetric[];
  financials: Financials;
  dupont: DuPont | null;
  shareholding: Shareholding;
  valuation_history: ValuationPoint[];
  valuation_history_computed: ComputedValuationPoint[];
  corporate_actions: CorporateAction[];
  news: NewsArticle[];
  peers: Peer[];
  peer_percentiles: PeerPercentile[];
  /**
   * Prompt 18b — neutral factual statements, each with its triggering
   * threshold inline (e.g. "ROCE above 20% in each of the last 3
   * financial years"). Never split into positive/negative buckets and
   * never coloured — see components/Observations.tsx.
   */
  observations: string[];
  /** The threshold Prompt 18b's ROCE rule used, shown inline so it's
   * never a silent, undisclosed number. Hardcoded pending Prompt 23's
   * admin editor. */
  roce_observation_threshold_pct: number;
  snapshot_extras: SnapshotExtras;
  dividend_history: DividendRecord[];
  announcements: AnnouncementRecord[];
  disclaimer: string;
};

export type DividendRecord = {
  ex_date: string;
  amount_per_share: number;
  dividend_type: string | null;
};

export type AnnouncementRecord = {
  date: string;
  category: string;
  title: string;
  source_url: string | null;
};

export type SnapshotExtras = {
  piotroski_f_score: number | null;
  altman_z_score: number | null;
  graham_number: number | null;
  peg_ratio: number | null;
  earnings_yield: number | null;
  price_to_fcf: number | null;
  fcf_yield: number | null;
  payout_ratio: number | null;
  net_net_ratio: number | null;
  high_52wk: number | null;
  low_52wk: number | null;
  high_52wk_distance: number | null;
  revenue_cagr_1y: number | null;
  revenue_cagr_3y: number | null;
  revenue_cagr_5y: number | null;
  net_profit_cagr_1y: number | null;
  net_profit_cagr_3y: number | null;
  net_profit_cagr_5y: number | null;
  eps_cagr_1y: number | null;
  eps_cagr_3y: number | null;
  eps_cagr_5y: number | null;
  revenue_growth_qoq: number | null;
  revenue_growth_yoy: number | null;
  net_profit_growth_qoq: number | null;
  net_profit_growth_yoy: number | null;
  eps_growth_qoq: number | null;
  eps_growth_yoy: number | null;
  gross_margin_change_1y: number | null;
  ebitda_margin_change_1y: number | null;
  net_margin_change_1y: number | null;
  opm_pct_change_1y: number | null;
  fii_pct_change: number | null;
  dii_pct_change: number | null;
};

export type HeatmapTile = {
  symbol: string;
  name: string;
  sector: string | null;
  cap_tier?: string;
  close: number | null;
  prev_close?: number | null;
  /** Null when the change can't be computed — never coerced to 0. */
  day_change_pct: number | null;
  market_cap: number | null;
  pe?: number | null;
  ptb?: number | null;
  high_52wk_distance?: number | null;
  rsi_14?: number | null;
  volume?: number | null;
  indices?: string[];
};

export type Heatmap = {
  tiles: HeatmapTile[];
  count: number;
  /** How many tiles have a real day change, so the UI can say so. */
  priced: number;
  index_filter?: string;
  sector_filter?: string;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

export type Mover = {
  symbol: string;
  name: string;
  sector?: string | null;
  cap_tier?: string;
  close: number | null;
  day_change_pct: number;
  volume?: number | null;
};

export type Movers = {
  gainers: Mover[];
  losers: Mover[];
  /** Companies with a computable change; the rest are ranked in neither. */
  ranked_from: number;
  total: number;
  cap_tier?: string;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

export type IndexBenchmark = {
  index_name: string;
  display_name: string;
  level: number;
  change: number;
  pct_change: number;
  high: number;
  low: number;
  sparkline: number[];
  advances: number;
  declines: number;
  unchanged: number;
  constituent_count: number;
  rs_vs_nifty500: number;
  is_outperforming: boolean;
};

export type MarketIndicesResponse = {
  benchmarks: IndexBenchmark[];
  sectorals: IndexBenchmark[];
  nifty500_ret: number;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

export type MarketBreadth = {
  total_stocks: number;
  advances: number;
  declines: number;
  unchanged: number;
  advance_decline_ratio: number;
  pct_above_20_dma: number;
  pct_above_50_dma: number;
  pct_above_200_dma: number;
  high_52wk_count: number;
  low_52wk_count: number;
  sentiment_label: string;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

/** Prompt 18e — one slice of portfolio value, by industry or by
 * market-cap band. `pct` is null only when the group's total value is
 * zero (no priced holdings at all), never a fabricated 0%. */
export type AllocationRow = {
  label: string;
  value: number;
  pct: number | null;
};

export type PortfolioAllocation = {
  by_industry: AllocationRow[];
  by_market_cap_band: AllocationRow[];
  /** Holdings with no live price — excluded from both breakdowns above
   * rather than counted as zero value. */
  excluded_symbols: string[];
};

export type PortfolioMover = {
  symbol: string;
  unrealized_pnl_pct: number;
  unrealized_pnl: number;
  market_value: number;
};

export type PortfolioMovers = {
  gainers: PortfolioMover[];
  losers: PortfolioMover[];
  ranked_from: number;
  total: number;
  unranked_symbols: string[];
};

export type DividendFinancialYear = {
  financial_year: string;
  total: number;
  by_symbol: { symbol: string; amount: number }[];
};

export type PortfolioDividends = {
  by_financial_year: DividendFinancialYear[];
};

export type PortfolioDeltas = {
  allocation: PortfolioAllocation;
  movers: PortfolioMovers;
  dividends: PortfolioDividends;
  disclaimer: string;
};

/**
 * One entry of any market-pulse list. All four endpoints are normalised
 * onto this shape by the backend's shared item allowlist, so the UI
 * renders one component rather than four near-identical ones.
 *
 * Rating and trend fields are absent by construction — stripped before
 * storage per CLAUDE.md rule 2, not filtered here.
 */
export type PulseItem = {
  ticker_id: string | null;
  company_name: string | null;
  price: number | string | null;
  percent_change: number | string | null;
  net_change: number | string | null;
  volume: number | string | null;
  open: number | string | null;
  high: number | string | null;
  low: number | string | null;
  close: number | string | null;
  year_low: number | string | null;
  year_high: number | string | null;
};

/** A section that may never have been ingested, stated rather than implied. */
export type PulseSection<T> = {
  available: boolean;
  refreshed_at: string | null;
  data: T | null;
};

/**
 * A 52-week high/low entry — Prompt 19. A distinct shape from
 * `PulseItem`: this comes from a different vendor endpoint
 * (`/fetch_52_week_high_low_data`) with its own fields, not a change
 * figure. `ticker` carries an exchange suffix (e.g. "TANS.BO") that
 * doesn't match this app's own `Company.symbol` convention, so these
 * are rendered as plain text, never linked to a company page that may
 * not exist under that identifier.
 */
export type HighLowItem = {
  ticker: string | null;
  company: string | null;
  price: number | string | null;
  week_52_high: number | string | null;
  week_52_low: number | string | null;
};

export type MarketPulse = {
  trending: PulseSection<{ top_gainers: PulseItem[]; top_losers: PulseItem[] }>;
  shockers: PulseSection<{ nse: PulseItem[]; bse: PulseItem[] }>;
  most_active_nse: PulseSection<{ items: PulseItem[] }>;
  most_active_bse: PulseSection<{ items: PulseItem[] }>;
  high_low_52wk: PulseSection<{
    nse: { high: HighLowItem[]; low: HighLowItem[] };
    bse: { high: HighLowItem[]; low: HighLowItem[] };
  }>;
  disclaimer: string;
};

export type Ipo = {
  company_name: string;
  /** Null unless the company exists in core.companies, so links are real. */
  symbol: string | null;
  status: string;
  price_band: string | null;
  issue_size: string | null;
  open_date: string | null;
  close_date: string | null;
};

export type Ipos = {
  upcoming: Ipo[];
  listed: Ipo[];
  disclaimer: string;
};

/** Prompt 19 — a preset with its live, currently-computed match count
 * (not the query itself; see /screener/presets for that). */
export type QuickScreen = {
  slug: string;
  name: string;
  description: string;
  match_count: number | null;
};

export type CommodityContract = {
  price: number | null;
  volume: number | null;
  /** Distinguishes multiple real futures contracts sharing one symbol. */
  expiry_date: string | null;
  as_of: string;
};

export type CommodityQuote = {
  symbol: string;
  /** Every real contract for this symbol from the latest ingestion run, ordered by expiry. */
  contracts: CommodityContract[];
};

export type Commodities = {
  commodities: CommodityQuote[];
  disclaimer: string;
};

/**
 * The rating arrives as an object rather than a bare integer, so its
 * qualification travels with it. See app/services/funds.py — the label
 * is structural precisely so no consumer can render the number without
 * it.
 */
export type StarRating = {
  value: number;
  max: number;
  basis: string;
};

export type FundSummary = {
  id: number;
  scheme_name: string;
  isin: string | null;
  scheme_type: string | null;
  /** A raw IndianAPI code (e.g. "MFCAT002") — no lookup table exists to name it yet. */
  category_id: string | null;
  as_of_date: string | null;
  return_1m: number | null;
  return_3m: number | null;
  return_6m: number | null;
  return_1y: number | null;
  return_3y: number | null;
  return_5y: number | null;
  /** Null when unrated — distinct from a real 1-star classification. */
  star_rating: StarRating | null;
  /** AUM in crores, as reported by our data provider. */
  asset_size: number | null;
  /** Today's NAV move, %. */
  day_change_pct: number | null;
};

/** Matches backend/app/services/funds.py's _SORT_FIELDS keys. */
export type FundSort = "name" | "return_1y" | "return_3y" | "return_5y" | "star_rating";

export type FundSearchResult = {
  query: string;
  results: FundSummary[];
  returned: number;
  sort: FundSort;
  disclaimer: string;
};

export type FundCategories = {
  categories: { scheme_type: string; count: number }[];
  /** Funds with no scheme type — unreachable by browsing alone. */
  unclassified: number;
  total: number;
  disclaimer: string;
};

export type FundCategoryResult = {
  scheme_type: string;
  results: FundSummary[];
  returned: number;
  sort: FundSort;
  disclaimer: string;
};

export type FundTopPerformers = {
  period: string;
  results: FundSummary[];
  returned: number;
  disclaimer: string;
};

/** Matches backend/app/services/funds.py's FUND_COMPARISON_METRICS keys. */
export type FundComparisonMetric = "return_1y" | "return_3y" | "star_rating";

export type FundCategoryComparisonEntry = {
  metric: FundComparisonMetric;
  display_name: string;
  value: number;
  peer_median: number;
  percentile: number;
  peer_count: number;
};

export type FundDetail = FundSummary & {
  nav_history: { date: string; nav: number }[];
  nav_points: number;
  /** Real category-peer percentiles only — empty when the category has too few peers. */
  category_comparison: FundCategoryComparisonEntry[];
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
  ema_20: number | null;
  ema_50: number | null;
  ema_200: number | null;
  bollinger_pct_b: number | null;
  obv: number | null;
  volatility_20d: number | null;
  volume_ratio: number | null;
};

export type PriceRange = "1w" | "1m" | "3m" | "6m" | "1y" | "3y" | "5y" | "max" | "all";

export type ChartEvent = {
  date: string;
  type: string;
  badge: string;
  title: string;
  amount?: number | null;
  color?: string;
};

export type BenchmarkPoint = {
  date: string;
  close: number | null;
  rebased_pct: number | null;
};

export type BenchmarkSeries = {
  name: string;
  points: BenchmarkPoint[];
};

export type PriceSeries = {
  symbol: string;
  range: string;
  interval?: string;
  history_start_date?: string | null;
  prices: PricePoint[];
  indicators: IndicatorPoint[];
  events?: ChartEvent[];
  benchmark?: BenchmarkSeries;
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

// --------------------------------------------------------------------
// Per-user types -- Prompt 7. These are the first types describing data
// that belongs to one person rather than to the market.
// --------------------------------------------------------------------

/** GET /auth/me, and the body of signup and login. */
export type User = {
  id: string;
  email: string;
  is_active: boolean;
  email_verified: boolean;
  is_admin: boolean;
  created_at: string;
  /** Public attribution for community screens -- null until set. */
  handle: string | null;
  /** Prompt 21 -- subscription tier (raw DB value). */
  subscription_tier: "free" | "pro" | "trader";
  subscription_expires_at: string | null;
  trial_used_at: string | null;
  /** Computed by backend -- accounts for trial, expiry, grace period. */
  effective_tier: "free" | "pro";
};

export type WatchlistRow = {
  /** The watchlist item's own id -- what DELETE /watchlist/{id} takes. */
  id: number;
  symbol: string;
  name: string | null;
  sector: string | null;
  day_change_pct: number | null;
  /**
   * False when the company has no row in the screener snapshot. The row
   * is still returned -- the user added it, so it must not silently
   * vanish -- but every number on it will be null.
   */
  data_available: boolean;
  close: number | null;
  pe: number | null;
  roe: number | null;
  market_cap: number | null;
  rsi_14: number | null;
  sma_50: number | null;
  sma_200: number | null;
};

export type EnrichedWatchlist = {
  items: WatchlistRow[];
  count: number;
  priced?: number;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

export type WatchlistMove = {
  symbol: string;
  from_close: number;
  to_close: number;
  from_date: string;
  to_date: string;
  change_pct: number;
};

export type DigestNews = {
  symbol: string;
  title: string;
  published_at: string;
  source_name: string | null;
  source_url: string;
};

export type DigestAction = {
  symbol: string;
  type: string;
  action_date: string;
  ratio_or_amount: string | null;
};

export type WatchlistDigest = {
  window_days: number;
  since: string;
  moves: WatchlistMove[];
  news: DigestNews[];
  upcoming_actions: DigestAction[];
  /**
   * "no_watchlist" and "nothing_changed" are different states and need
   * different words -- a single generic empty state would make a working
   * feature look broken.
   */
  empty_reason: "no_watchlist" | "nothing_changed" | null;
  disclaimer: string;
};

export type Alert = {
  id: string;
  // Mutually exclusive, matching the backend's own CHECK constraint:
  // every condition type except screener_trigger sets symbol and
  // leaves screen_id/screen_name null; screener_trigger is the reverse
  // (Prompt 20 -- it watches a saved screen's match set, not one
  // company).
  symbol: string | null;
  screen_id: string | null;
  screen_name: string | null;
  condition: Record<string, unknown>;
  notify_email: boolean;
  notify_push: boolean;
  notify_telegram: boolean;
  notify_whatsapp: boolean;
  last_triggered_at: string | null;
};

export type AlertTriggers = {
  alert_id: string;
  triggers: { triggered_at: string; snapshot_value: string | null }[];
  disclaimer: string;
};

/** Prompt 20 -- the technical_signal alert condition's picker source
 * (BUILD_PLAN.md Prompt 4's scanner registry, GET
 * /screener/technical/scanners). */
export type TechnicalScanner = {
  slug: string;
  name: string;
  description: string;
  category: string;
};

export type TechnicalScannerRunResponse = {
  scanner: TechnicalScanner;
  results: Record<string, unknown>[];
  total_matched: number;
  returned: number;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

/** Prompt 20 -- the screener_trigger alert condition's picker source
 * (GET /screener/screens/mine). */
export type MyScreen = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  is_public: boolean;
  share_slug: string | null;
  updated_at: string;
};

/** Prompt 20 -- the in-app notification centre. */
export type Notification = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  kind: "alert" | "digest" | "system";
  related_alert_id: string | null;
  read_at: string | null;
  created_at: string;
};

export type NotificationsResponse = {
  notifications: Notification[];
  unread_count: number;
  disclaimer: string;
};

/** Prompt 20 -- web push. `vapid_public_key` is null when the backend
 * hasn't been configured with a real VAPID keypair. */
export type VapidPublicKeyResponse = {
  vapid_public_key: string | null;
};

/**
 * A home-page briefing article — BUILD_PLAN.md Prompt 7. The backend
 * endpoint (GET /market/briefing) and this type both existed well
 * before Prompt 19, but nothing in the app ever actually called it
 * until NewsBriefing.tsx wired it into the home page.
 */
export type BriefingArticle = {
  symbol: string | null;
  title: string;
  summary: string | null;
  published_at: string;
  source_name: string | null;
  source_url: string;
};

export type Briefing = {
  market: BriefingArticle[];
  company: BriefingArticle[];
  window_days: number;
  newest_published_at: string | null;
  /** True when nothing fell inside the window and older items are shown. */
  stale: boolean;
  disclaimer: string;
};

/** One entry of GET /screener/metrics -- the evaluator's own registry. */
export type ScreenerMetric = {
  name: string;
  display_name: string;
  unit: string;
  category: string;
};

export type ScreenerMetrics = {
  metrics: ScreenerMetric[];
  operators: string[];
};

/** Prompt 17 Slice D -- only present when total_matched is 0 and the
 * query shape allows a real diagnosis (a flat AND-group of plain
 * conditions; see backend evaluator.diagnose_empty_query). */
export type EmptyStateHint = {
  binding_metric: string;
  binding_display_name: string;
  would_match: number;
  suggested_value?: number;
};

/** POST /screener/run. Rows are flat snapshot dicts keyed by metric name. */
export type ScreenerRunResult = {
  results: Record<string, string | number | null>[];
  total_matched: number;
  returned: number;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
  empty_state_hint: EmptyStateHint | null;
};

/**
 * A built-in screener preset. The query comes with it so the UI can load
 * it into the rule builder rather than run an opaque named filter.
 */
export type ScreenerPreset = {
  slug: string;
  name: string;
  description: string;
  type: string;
  query: Record<string, unknown>;
};

/** Prompt 19 — the full company roster, for the command palette's
 * stock search. */
export type CompanyRosterItem = {
  symbol: string;
  name: string;
  industry: string | null;
};

/** A public community screen, as listed on the discover feed (Prompt
 * 17 Slice C) — reused here for the command palette's screen search. */
export type DiscoverScreen = {
  share_slug: string;
  name: string;
  description: string | null;
  type: string;
  creator_handle: string | null;
  match_count: number | null;
  usage_count: number;
  updated_at: string;
};

// --------------------------------------------------------------------
// Screener DSL -- Prompt 17 Slice B.
// --------------------------------------------------------------------

/** POST /screener/dsl/parse. `query` is the same structured shape the
 * visual builder produces -- run it via POST /screener/run same as any
 * other query, visual or DSL. */
export type DslParseResult = {
  query: Record<string, unknown>;
};

export type DslRenderResult = {
  text: string;
};

export type DslAutocompleteMetric = {
  name: string;
  display_name: string;
  aliases: string[];
  unit: string;
  category: string;
  range: { min: number; max: number } | null;
};

export type DslAutocomplete = {
  metrics: DslAutocompleteMetric[];
  operators: string[];
};

// --------------------------------------------------------------------
// Learning layer -- Prompt 8 Slice B/C.
// --------------------------------------------------------------------

/**
 * GET /learn/glossary/{slug}. For metric-backed terms the slug matches
 * app/services/screener/metrics.py's METRICS keys 1:1 (enforced by
 * backend/tests/test_metrics_glossary_coverage.py), so <MetricLabel>
 * fetches this directly by metric name rather than through a separate
 * lookup table.
 */
export type GlossaryTerm = {
  term: string;
  slug: string;
  short_definition: string;
  long_explanation: string | null;
  category: string | null;
  disclaimer: string;
};

/** GET /learn/glossary — same shape as GlossaryTerm minus the wrapper. */
export type GlossaryListItem = {
  term: string;
  slug: string;
  short_definition: string;
  long_explanation: string | null;
  category: string | null;
};

export type GlossaryList = {
  terms: GlossaryListItem[];
  disclaimer: string;
};

/** GET /learn/articles — index only, no body. */
export type ArticleSummary = {
  slug: string;
  title: string;
  category: string | null;
};

export type ArticleList = {
  articles: ArticleSummary[];
  disclaimer: string;
};

/**
 * GET /learn/articles/{slug}. `html` is already sanitised server-side
 * (app/services/sanitize.py's allow-list renderer) — never re-sanitise
 * or re-render markdown client-side, and never accept this shape from
 * anywhere other than that endpoint.
 */
export type ArticleDetail = {
  slug: string;
  title: string;
  category: string | null;
  html: string;
  disclaimer: string;
};

// --------------------------------------------------------------------
// Portfolio tracking -- Prompt 10. Types mirror
// backend/app/services/portfolio.py's real response shapes field for
// field. Every derived figure (holdings, XIRR, capital gains) is
// computed fresh from the transaction ledger on each request -- there is
// no separate "holdings" table to fall out of sync with it.
// --------------------------------------------------------------------

export type TransactionType = "buy" | "sell";

/** GET/POST /portfolio/transactions, and each row of an import. */
export type Transaction = {
  id: string;
  symbol: string;
  transaction_type: TransactionType;
  quantity: number;
  price: number;
  transaction_date: string;
  fees: number | null;
};

/**
 * One open FIFO lot, priced against the latest ingested close.
 * `price_available: false` means no live price exists for this symbol --
 * `current_price`/`market_value`/`unrealized_pnl` are null in that case,
 * never a fabricated zero.
 */
export type Holding = {
  symbol: string;
  quantity: number;
  avg_cost: number | null;
  cost_value: number;
  current_price: number | null;
  market_value: number | null;
  unrealized_pnl: number | null;
  unrealized_pnl_pct: number | null;
  price_available: boolean;
};

/**
 * A sell that exceeded every buy lot on record for that symbol -- a data
 * entry problem (missing buy, wrong order), surfaced rather than
 * silently absorbed into a fabricated cost basis. See
 * app/services/portfolio.py::match_fifo.
 */
export type UnmatchedSell = {
  symbol: string;
  sell_date: string;
  unmatched_quantity: number;
};

export type HoldingsResponse = {
  holdings: Holding[];
  unmatched_sells: UnmatchedSell[];
  total_cost_value: number;
  total_market_value: number | null;
  disclaimer: string;
};

/**
 * GET /portfolio/xirr. `xirr` is null when it couldn't be computed
 * (fewer than two cash flows, or Newton's method didn't converge) --
 * never a guessed number. `unpriced_symbols` lists holdings excluded
 * from the current-value cash flow for lack of a live price, so a
 * missing price doesn't silently understate the return.
 */
export type XirrResponse = {
  xirr: number | null;
  as_of: string;
  current_portfolio_value: number | null;
  unpriced_symbols: string[];
  cash_flow_count: number;
  disclaimer: string;
};

export type RealizedGain = {
  symbol: string;
  quantity: number;
  buy_date: string;
  sell_date: string;
  buy_price: number;
  sell_price: number;
  cost_basis: number;
  proceeds: number;
  gain: number;
  holding_period_days: number;
  term: "short_term" | "long_term";
};

/** GET /portfolio/capital-gains?financial_year=YYYY-YYYY */
export type CapitalGainsReport = {
  financial_year: string;
  period_start: string;
  period_end: string;
  short_term: RealizedGain[];
  long_term: RealizedGain[];
  short_term_total_gain: number;
  long_term_total_gain: number;
  unmatched_sells: UnmatchedSell[];
  disclaimer: string;
};

/** POST /portfolio/transactions/import. All-or-nothing: a non-empty
 * `errors` list means nothing was written, `imported` is always 0 in
 * that case. */
export type ImportTransactionsResult = {
  imported: number;
  errors: string[];
};

// --------------------------------------------------------------------
// Admin dashboard -- Prompt 11. Every fetcher/type here talks to a
// backend route gated on is_admin at the dependency level
// (app/api/deps.py::get_current_admin); the /admin page's own
// user.is_admin check is presentation only, same "not the real boundary"
// rule as the private nav links in SiteHeader.tsx.
// --------------------------------------------------------------------

export type JobRun = {
  id: number;
  job_type: string;
  started_at: string;
  completed_at: string | null;
  status: string;
  tickers_succeeded: number;
  tickers_failed: number;
  notes: string | null;
};

export type JobTypeRollup = {
  job_type: string;
  runs_in_window: number;
  succeeded: number;
  failed: number;
  last_started_at: string;
  last_completed_at: string | null;
  last_status: string;
};

/** GET /admin/job-runs */
export type JobRunsResponse = {
  rollup: JobTypeRollup[];
  runs: JobRun[];
};

export type DataQualityFlag = {
  id: number;
  symbol: string;
  date: string;
  field: string;
  issue: string;
  raw_value: string | null;
  reviewed: boolean;
};

/**
 * GET /admin/screen-reports. screen_name/share_slug are null when the
 * reported screen was hard-deleted before review (a defensive lookup
 * on the backend, see admin.py::list_screen_reports).
 */
export type ScreenReport = {
  id: number;
  screen_id: string;
  screen_name: string | null;
  share_slug: string | null;
  reason: string;
  created_at: string;
  status: string;
};

export type ApiUsageByEndpoint = {
  endpoint: string;
  request_count: number;
};

/** GET /admin/api-usage */
export type ApiUsageResponse = {
  month: string;
  total_requests: number;
  monthly_budget: number;
  /** Null only if monthly_budget were ever 0 -- division guard on the
   * backend, not expected in practice. */
  budget_used_pct: number | null;
  soft_limit_pct: number;
  by_endpoint: ApiUsageByEndpoint[];
};

/** GET /admin/accounts. Never carries a password hash -- see
 * app/services/admin.py::_account_public. */
export type AdminAccount = {
  id: string;
  email: string;
  created_at: string;
  is_active: boolean;
  is_admin: boolean;
  email_verified: boolean;
  consent_given_at: string | null;
  subscription_tier: string;
  effective_tier: string;
  is_trial: boolean;
  trial_used_at: string | null;
  subscription_expires_at: string | null;
};

// ==========================================
// Institutional Intelligence Types
// ==========================================

export type PiotroskiCriterion = {
  id: string;
  name: string;
  category: string;
  passed: boolean;
  detail: string;
};

export type PiotroskiFScore = {
  score: number | null;
  max_score: number;
  rating: "strong" | "moderate" | "weak";
  category: string;
  criteria: PiotroskiCriterion[];
};

export type AltmanZScore = {
  score: number | null;
  zone: string;
  zone_color: "green" | "amber" | "red" | "neutral";
  description: string;
  factors?: Record<string, number>;
  components?: Record<string, number>;
  note?: string;
};

export type BeneishMScore = {
  score: number | null;
  manipulation_risk: string;
  risk_level: "green" | "red" | "neutral";
  description: string;
  indices?: Record<string, number>;
};

export type CamelPillar = {
  name: string;
  value: string;
  benchmark: string;
  status: string;
};

export type CamelScorecard = {
  title: string;
  net_profit: number;
  pillars: CamelPillar[];
};

export type QvgmScores = {
  symbol: string;
  quality: number;
  value: number;
  growth: number;
  momentum: number;
  composite: number;
  rank_in_sector: number | null;
  total_in_sector: number | null;
  sector: string | null;
};

export type FinancialHealth = {
  symbol: string;
  pros: string[];
  cons: string[];
};

export type CompanyForensicsResponse = {
  symbol: string;
  name: string;
  sector: string;
  industry: string;
  is_financial: boolean;
  piotroski_f_score: PiotroskiFScore;
  altman_z_score: AltmanZScore;
  beneish_m_score: BeneishMScore;
  camel_scorecard: CamelScorecard | null;
  qvgm_scores: QvgmScores;
  financial_health: FinancialHealth;
  disclaimer: string;
};

export type DcfProjection = {
  year: string;
  growth_rate_pct: number;
  projected_fcf_cr: number;
  discount_factor: number;
  present_value_cr: number;
};

export type SensitivityMatrix = {
  terminal_growth_columns: number[];
  rows: { wacc_pct: number; values: (number | null)[] }[];
};

export type DcfModel = {
  symbol: string;
  wacc_pct: number;
  terminal_growth_pct: number;
  assumed_growth_5y_pct: number;
  base_fcf_cr: number;
  sum_pv_fcf_cr: number;
  pv_terminal_value_cr: number;
  enterprise_value_cr: number;
  equity_value_cr: number;
  fair_value_per_share: number;
  cmp: number;
  margin_of_safety_pct: number;
  valuation_verdict: "Undervalued" | "Fairly Valued" | "Overvalued";
  projections: DcfProjection[];
  sensitivity_matrix: SensitivityMatrix;
};

export type ReverseDcf = {
  symbol: string;
  cmp: number;
  implied_fcf_cagr_5y: number;
  historical_3y_cagr: number;
  growth_premium_pct: number;
  verdict: string;
};

export type GrahamAndLynch = {
  symbol: string;
  cmp: number;
  eps_ttm: number;
  bvps: number;
  eps_growth_3y: number;
  graham_number: number;
  graham_discount_pct: number;
  peter_lynch_fair_value: number;
  peter_lynch_discount_pct: number;
};

export type ValuationModelsResponse = {
  symbol: string;
  dcf_model: DcfModel;
  reverse_dcf: ReverseDcf;
  graham_and_lynch: GrahamAndLynch;
  disclaimer: string;
};

export type ValuationBandPoint = {
  date: string;
  close: number;
  pe: number;
  pe_median_line: number;
  pe_plus_1sd: number;
  pe_plus_2sd: number;
  pe_minus_1sd: number;
  pe_minus_2sd: number;
};

export type ValuationBandsResponse = {
  symbol: string;
  median_pe: number;
  stdev_pe: number;
  current_pe: number;
  series: ValuationBandPoint[];
  disclaimer: string;
};

export type SectorBenchmark = {
  name: string;
  level: number;
  ret_1d: number;
  ret_1w: number;
  ret_1m: number;
  ret_3m: number;
  ret_1y: number;
};

export type SectorLeaderLag = {
  symbol: string;
  change_pct: number | null;
};

export type SectorItem = {
  sector_name: string;
  index_code: string;
  index_name: string;
  level: number;
  ret_1d: number;
  ret_1w: number;
  ret_1m: number;
  ret_3m: number;
  ret_1y: number;
  alpha_1y: number;
  is_outperforming: boolean;
  rs_ratio?: number;
  rs_momentum?: number;
  quadrant?: "Leading" | "Weakening" | "Lagging" | "Improving";
  constituent_count: number;
  total_mcap_cr: number;
  median_pe: number;
  median_roe: number;
  leaders: SectorLeaderLag[];
  laggers: SectorLeaderLag[];
};

export type SectorMatrixResponse = {
  benchmark: SectorBenchmark;
  sectors: SectorItem[];
  disclaimer: string;
};

export type InstitutionalFlowTimelineItem = {
  date: string;
  avg_fii_pct: number;
  avg_dii_pct: number;
  avg_promoter_pct: number;
  avg_promoter_pledge_pct: number;
};

export type InstitutionalFlowResponse = {
  timeline: InstitutionalFlowTimelineItem[];
  fii_net_drift_1y: number;
  dii_net_drift_1y: number;
  disclaimer: string;
};

export type TechnicalSignalStock = {
  symbol: string;
  name: string;
  sector: string;
  cap_tier: string;
  cmp: number;
  day_change_pct: number;
  rsi_14: number;
  sma_50: number;
  sma_200: number;
  dist_from_52w_high?: number;
};

export type TechnicalSignalGroup = {
  title: string;
  count: number;
  stocks: TechnicalSignalStock[];
};

export type TechnicalSignalsResponse = {
  snapshot_refreshed_at: string | null;
  signals: {
    golden_cross: TechnicalSignalGroup;
    death_cross: TechnicalSignalGroup;
    high_52w_breakout: TechnicalSignalGroup;
    bollinger_squeeze: TechnicalSignalGroup;
    rsi_oversold: TechnicalSignalGroup;
    rsi_overbought: TechnicalSignalGroup;
    macd_bullish: TechnicalSignalGroup;
  };
  disclaimer: string;
};

export type RebasedTimelineItem = {
  date: string;
  [symbol: string]: number | string | null;
};

export type RebasedCompareResponse = {
  symbols: string[];
  range: string;
  timeline: RebasedTimelineItem[];
  returns: Record<string, number>;
  disclaimer: string;
};

export type BulkBlockDealItem = {
  id: string;
  symbol: string;
  company_name: string;
  date: string;
  deal_type: "BULK" | "BLOCK" | "INSIDER_BUY" | "INSIDER_SELL";
  client_name: string;
  action: "BUY" | "SELL";
  quantity: number;
  trade_price: number;
  value_cr: number;
  exchange: "NSE" | "BSE";
};

export type BulkBlockDealsSummary = {
  total_deals_count: number;
  total_buy_value_cr: number;
  total_sell_value_cr: number;
  net_institutional_flow_cr: number;
};

export type BulkBlockDealsResponse = {
  deals: BulkBlockDealItem[];
  summary: BulkBlockDealsSummary;
  snapshot_refreshed_at: string | null;
  disclaimer: string;
};

export type InsiderTradeRecord = {
  id: string;
  symbol: string;
  company_name: string;
  date: string;
  person_name: string;
  person_category:
    | "Promoter"
    | "Promoter Group"
    | "Director"
    | "KMP"
    | "Designated Person"
    | "Relative";
  transaction_type:
    | "BUY"
    | "SELL"
    | "PLEDGE_CREATE"
    | "PLEDGE_REVOKE"
    | "PLEDGE_INVOKE"
    | "ESOP_EXERCISE"
    | "GIFT"
    | "OPEN_OFFER";
  mode_of_acquisition:
    | "Market Purchase"
    | "Market Sale"
    | "Off Market"
    | "Preferential Offer"
    | "ESOP"
    | "Pledge Creation"
    | "Pledge Revocation";
  quantity: number;
  trade_price: number;
  total_value_lakhs: number;
  pre_transaction_stake_pct: number;
  post_transaction_stake_pct: number;
  net_delta_pct: number;
  is_high_conviction_signal: boolean;
  exchange: "NSE" | "BSE";
};

export type DeliveryVolumePoint = {
  date: string;
  traded_quantity: number;
  delivery_quantity: number;
  delivery_pct: number;
  delivery_ma_5d: number;
  delivery_ma_20d: number;
  volume_ma_20d: number;
  is_institutional_accumulation: boolean;
};

export type SuperInvestorHolding = {
  symbol: string;
  company_name: string;
  sector: string;
  stake_pct: number;
  holding_value_cr: number;
  change_qtr: "INCREASED" | "DECREASED" | "NEW" | "UNCHANGED";
  change_pct: number;
  date: string;
};

export type SuperInvestorSector = {
  sector: string;
  percentage: number;
};

export type SuperInvestorSummary = {
  slug: string;
  name: string;
  avatar_url: string | null;
  investing_style: string;
  bio: string;
  total_net_worth_cr: number;
  holdings_count: number;
  top_sectors: SuperInvestorSector[];
  top_holdings: SuperInvestorHolding[];
};

export type SuperInvestorDetail = {
  slug: string;
  name: string;
  avatar_url: string | null;
  investing_style: string;
  bio: string;
  total_net_worth_cr: number;
  holdings_count: number;
  top_sectors: SuperInvestorSector[];
  holdings: SuperInvestorHolding[];
};

export type SuperInvestorDetailResponse = {
  investor: SuperInvestorDetail;
  disclaimer: string;
  data_disclaimer?: string;
};

export type SuperInvestorsResponse = {
  investors: SuperInvestorSummary[];
  total_investors_tracked: number;
  disclaimer: string;
  data_disclaimer?: string;
};

export type MarketCorporateActionItem = {
  id: string;
  symbol: string;
  company_name: string;
  sector: string | null;
  action_type: string;
  details: string;
  record_date: string;
  is_upcoming: boolean;
  days_until: number | null;
  days_ago: number | null;
};

export type MarketCorporateActionsResponse = {
  corporate_actions: MarketCorporateActionItem[];
  summary: {
    total_events: number;
    upcoming_events: number;
    recent_events: number;
  };
  as_of: string;
  disclaimer: string;
};

export type BusinessSegmentItem = {
  segment_name: string;
  revenue_cr: number;
  revenue_share_pct: number;
  ebit_cr: number;
  ebit_margin_pct: number;
  yoy_growth_pct: number;
};

export type SegmentalRevenueResponse = {
  symbol: string;
  company_name: string;
  fiscal_year: string;
  total_revenue_cr: number;
  total_ebit_cr: number;
  segments: BusinessSegmentItem[];
  disclaimer: string;
};

export type PortfolioRiskFlag = {
  id: string;
  severity: "CRITICAL" | "WARNING" | "PASS";
  title: string;
  description: string;
  affected_symbols: string[];
};

export type PortfolioPrescription = {
  id: string;
  priority: "HIGH" | "MEDIUM" | "LOW";
  action_type: "REBALANCE" | "REPLACE" | "DIVERSIFY";
  title: string;
  recommendation: string;
  target_metric: string;
};

export type PortfolioDoctorPillarScores = {
  diversification: number;
  forensic_quality: number;
  solvency_health: number;
  valuation_balance: number;
};

export type PortfolioDoctorMetricsSummary = {
  weighted_pe: number;
  weighted_roe: number;
  max_stock_concentration_pct: number;
  max_stock_symbol: string;
  max_sector_concentration_pct: number;
  max_sector_name: string;
  high_risk_holdings_count: number;
};

export type PortfolioDoctorResponse = {
  has_holdings: boolean;
  health_score: number;
  rating: string;
  summary: string;
  pillar_scores: PortfolioDoctorPillarScores;
  risk_flags: PortfolioRiskFlag[];
  prescriptions: PortfolioPrescription[];
  metrics_summary: PortfolioDoctorMetricsSummary;
  disclaimer: string;
};

// ==========================================
// Portfolio Risk & Factor Analytics Types
// ==========================================

export type PortfolioRiskMetrics = {
  annualized_return_pct: number;
  annualized_volatility_pct: number;
  sharpe_ratio: number;
  sortino_ratio: number;
  treynor_ratio: number;
  beta: number;
  jensens_alpha_pct: number;
  max_drawdown_pct: number;
  daily_var_95_pct: number;
  daily_var_95_amount: number;
  risk_free_rate_pct: number;
};

export type AdminSubscriptionMetrics = {
  total_accounts: number;
  free: number;
  pro: number;
  trial_active: number;
  mrr_inr: number;
  kill_switch: boolean;
};

export type UniverseHealthCompany = {
  symbol: string;
  name: string;
  sector: string | null;
  industry: string | null;
  price_date: string;
  price_history_days: number;
  technicals_date: string;
  technicals_days: number;
  annual_periods: number;
  latest_fy: string;
  quarterly_periods: number;
  latest_quarter: string;
  shareholding_periods: number;
  latest_shareholding: string;
  corporate_actions: number;
  is_synced: boolean;
  issues: string[];
};

export type UniverseHealthResponse = {
  target_date: string;
  total_companies: number;
  verified_count: number;
  verified_pct: number;
  discrepancies_count: number;
  discrepant_symbols: string[];
  elapsed_seconds: number;
  companies: UniverseHealthCompany[];
};

export type MonteCarloPercentiles = {
  p5_bear: number;
  p25_lower: number;
  p50_median: number;
  p75_upper: number;
  p95_bull: number;
};

export type MonteCarloSimulation = {
  initial_value: number;
  horizon_days: number;
  simulations_count: number;
  percentiles: MonteCarloPercentiles;
  sample_trajectories: number[][];
};

export type DividendCalendarEvent = {
  symbol: string;
  ex_date: string | null;
  amount_per_share: number;
  quantity: number;
  estimated_payout: number;
};

export type DividendCalendar = {
  projected_annual_dividend: number;
  portfolio_dividend_yield_pct: number;
  events: DividendCalendarEvent[];
};

export type SectorWeight = {
  sector: string;
  weight_pct: number;
  value_cr: number;
};

export type CapTierWeight = {
  cap_tier: string;
  weight_pct: number;
};

export type PortfolioConcentration = {
  top3_weight_pct: number;
  top5_weight_pct: number;
  sector_weights: SectorWeight[];
  cap_tier_weights: CapTierWeight[];
  alerts: string[];
};

export type PortfolioAnalyticsResponse = {
  has_holdings: boolean;
  total_market_value: number;
  risk_metrics: PortfolioRiskMetrics | null;
  monte_carlo: MonteCarloSimulation | null;
  dividend_calendar: DividendCalendar | null;
  concentration: PortfolioConcentration | null;
  disclaimer: string;
};

export type AnalystConsensusData = {
  date: string;
  strong_buy: number | null;
  buy: number | null;
  hold: number | null;
  sell: number | null;
  strong_sell: number | null;
  total_analysts: number | null;
  mean_rating: number | null;
  consensus_rating_value: number | null;
  consensus_label: string | null;
};

export type RiskMeterData = {
  date: string;
  category_name: string | null;
  std_dev: number | null;
};

export type TargetPriceData = {
  date: string;
  target_mean: number | null;
  target_high: number | null;
  target_low: number | null;
  target_median: number | null;
  target_num_estimates: number | null;
  target_std_dev: number | null;
  rec_mean: number | null;
  rec_num: number | null;
  upside_pct: number | null;
};

export type AnalystSummaryResponse = {
  symbol: string;
  disclaimer: string;
  consensus: AnalystConsensusData | null;
  risk_meter: RiskMeterData | null;
  target_price: TargetPriceData | null;
};

export type ForecastPeriod = {
  fiscal_year: number | null;
  period_label: string | null;
  mean_value: number | null;
  high_value: number | null;
  low_value: number | null;
  num_estimates: number | null;
};

export type StockForecastGroup = {
  measure_code: string;
  measure_name: string | null;
  period_type: string;
  data_type: string;
  as_of_date: string;
  periods: ForecastPeriod[];
};

export type ForecastsResponse = {
  symbol: string;
  disclaimer: string;
  forecasts: StockForecastGroup[];
};

export type MaterialChange = {
  id: string;
  severity: number;
  impact: "POSITIVE" | "WARNING" | "NEGATIVE" | "NEUTRAL";
  title: string;
  metric_shift: string;
  why_it_matters: string;
  t0_label?: string;
  t1_label?: string;
  t0_value?: string;
  t1_value?: string;
};

export type WhatChangedResponse = {
  symbol: string;
  has_sufficient_data: boolean;
  reason?: string;
  as_of_period: string | null;
  previous_period: string | null;
  overall_trajectory: "IMPROVING" | "DETERIORATING" | "STABLE" | "NEUTRAL";
  total_shifts_detected: number;
  material_changes: MaterialChange[];
  disclaimer?: string;
};

export type EvidenceVariable = {
  name: string;
  value: string;
  benchmark?: string;
};

export type EvidencePayload = {
  conclusion: string;
  methodology: string;
  formula: string;
  variables: EvidenceVariable[];
  period: string;
  source: string;
  document_vault_ref?: string;
};

export type ScoreDimension = {
  score: number;
  verdict: string;
  evidence: EvidencePayload;
};

export type SnapshotScores = {
  period: string;
  reporting_period: string;
  financial_quality: ScoreDimension;
  business_quality: ScoreDimension;
  forensic_risk: ScoreDimension;
  valuation: ScoreDimension;
  balance_sheet: ScoreDimension;
  capital_allocation: ScoreDimension;
  momentum: ScoreDimension;
};

export type ScoreTrajectory = {
  direction: "IMPROVING" | "DETERIORATING" | "STABLE";
  delta: number;
};

export type PeerPercentiles = {
  quality_percentile?: number;
  peer_count?: number;
  peer_group?: string;
  summary?: string;
};

export type ScoreHistoryPoint = {
  period?: string;
  financial_quality?: number | null;
  business_quality?: number | null;
  balance_sheet?: number | null;
  capital_allocation?: number | null;
};

export type InvestmentSnapshotResponse = {
  symbol: string;
  name: string;
  sector?: string | null;
  industry?: string | null;
  is_financial: boolean;
  has_sufficient_data: boolean;
  reason?: string;
  overall_synthesis?: string;
  synthesis_tone?: "POSITIVE" | "WARNING" | "NEUTRAL";
  scores?: SnapshotScores;
  trajectory?: Record<string, ScoreTrajectory>;
  history?: ScoreHistoryPoint[];
  percentiles?: PeerPercentiles;
  disclaimer?: string;
  computed_at?: string;
};

