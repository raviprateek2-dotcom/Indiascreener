export type MarketClassification = "DEVELOPED" | "EMERGING" | "FRONTIER";
export type MacroRegime = "REFLATION" | "RECOVERY" | "OVERHEAT" | "STAGFLATION" | "CONTRACTION";
export type TransmissionSentiment = "BULLISH" | "BEARISH" | "NEUTRAL" | "HIGH_VOLATILITY";

export interface GlobalCountryMarket {
  iso2: string;
  iso3: string;
  name: string;
  region: "North America" | "Latin America" | "Western Europe" | "Eastern Europe" | "Asia-Pacific" | "Middle East" | "Africa";
  classification: MarketClassification;
  currency: string;
  currencySymbol: string;
  fxRateToUsd: number;
  fx1YChangePct: number;
  primaryIndex: string;
  primaryExchange: string;
  timezone: string;
  flagEmoji: string;

  // Equity Market Scale
  marketCapUsdBillions: number;
  marketCapInrLakhCrores: number;
  globalMarketSharePct: number;
  freeFloatPct: number;
  listedCompaniesCount: number;
  avgDailyTurnoverUsdBillions: number;
  marketCapToGdpPct: number; // Buffett Indicator

  // Macro
  gdpUsdBillions: number;
  realGdpGrowthPct: number;
  inflationCpiPct: number;
  unemploymentRatePct: number;
  centralBankPolicyRatePct: number;
  sovereign10YYieldPct: number;
  currentAccountGdpPct: number;
  govDebtToGdpPct: number;
  manufacturingPmi: number;

  // Valuation
  trailingPe: number;
  forwardPe: number;
  priceToBook: number;
  dividendYieldPct: number;
  expectedEpsGrowth3YrPct: number;
  pegRatio: number;
  valuation10YrPercentile: number; // 0 to 100

  // Performance
  return1D: number;
  return1W: number;
  return1M: number;
  return3M: number;
  return6M: number;
  returnYtd: number;
  return1Y: number;
  return3Y: number;
  return5Y: number;

  // Risk
  volatility30D: number;
  maxDrawdown1Y: number;
  marketBreadthPctAbove200Dma: number;

  // Capital & Flows
  netForeignEquityFlow3MUsdMillions: number;
  netForeignEquityFlow1YUsdMillions: number;

  // Foreign Investability
  investabilityScore: number; // 1 to 100
  foreignOwnershipLimitPct: number;
  indianInvestorAccessMethod: "Direct LRS" | "India Listed Feeder Fund / ETF" | "ADR / GDR" | "Restricted";
  primaryEtfTickerInIndia?: string;
}

export interface MacroCycleClockData {
  currentRegime: MacroRegime;
  regimeSummary: string;
  cycleScore: number; // -100 to +100
  leadingIndicatorTrend: "ACCELERATING" | "PEAKING" | "DECELERATING" | "BOTTOMING";
  quadrants: {
    name: MacroRegime;
    description: string;
    historicalBestAssets: string[];
    countriesInRegime: string[];
  }[];
}

export interface CrossAssetCorrelationItem {
  assetName: string;
  category: "Global Equities" | "Commodities" | "Bonds" | "Currencies";
  correlation30D: number;
  correlation90D: number;
  correlation1Y: number;
  betaToNifty: number;
  decouplingSignal: "DECOUPLED (IDIOSYNCRATIC)" | "MODERATE SYNC" | "HIGH GLOBAL BETA";
  transmissionInsight: string;
}

export interface CentralBankMeetingItem {
  institution: string;
  centralBankName: string;
  country: string;
  flag: string;
  nextMeetingDate: string;
  currentRatePct: number;
  expectedRateDecision: "25bps Cut" | "50bps Cut" | "Pause / Hold" | "25bps Hike";
  probabilityCutPct: number;
  probabilityHoldPct: number;
  probabilityHikePct: number;
  impliedIndiaImpact: string;
}

export interface IndiaTransmissionShock {
  id: string;
  title: string;
  globalTrigger: string;
  transmissionMechanism: string;
  elasticityMetric: string;
  sentimentForIndia: TransmissionSentiment;
  beneficiarySectors: string[];
  beneficiaryStocks: { symbol: string; name: string; rationale: string }[];
  vulnerableSectors: string[];
  vulnerableStocks: { symbol: string; name: string; rationale: string }[];
  historicalCaseStudy: string;
}

export interface IndianStockGeographicExposure {
  symbol: string;
  companyName: string;
  sector: string;
  marketCapInrCr: number;
  domesticRevenuePct: number;
  usRevenuePct: number;
  europeRevenuePct: number;
  middleEastRevenuePct: number;
  chinaRestOfAsiaRevenuePct: number;
  importRawMaterialIntensityPct: number;
  primaryFxSensitivity: "USD Strengthening (Positive)" | "USD Strengthening (Negative)" | "EUR Sensitive" | "Brent Sensitive";
}

export interface GlobalMegaThemeItem {
  id: string;
  title: string;
  globalMarketSizeUsdTrillions: number;
  cagrExpectationPct: number;
  catalystDescription: string;
  globalMarketLeaders: { name: string; ticker: string; country: string }[];
  indianListedWinners: { symbol: string; name: string; valueChainRole: string; upsideDriver: string }[];
}

export interface CrisisReplayScenario {
  id: string;
  name: string;
  period: string;
  globalTrigger: string;
  sp500DrawdownPct: number;
  nifty50DrawdownPct: number;
  usdInrMovePct: number;
  brentCrudeMovePct: number;
  fiiOutflowsUsdBillions: number;
  recoveryDurationDays: number;
  keyLessonForIndianInvestors: string;
}

export interface GlobalFeederFundItem {
  fundName: string;
  tickerOrCode: string;
  targetGlobalIndex: string;
  targetRegion: string;
  aumInrCr: number;
  expenseRatioPct: number;
  trackingErrorPct: number;
  return1YPct: number;
  return3YCagrPct: number;
  structure: "Domestic ETF" | "Fund of Funds (FoF)";
  rbiLrsRequired: boolean;
}

export interface SupplyChainChokepoint {
  name: string;
  location: string;
  globalMaritimeTradeSharePct: number;
  currentStatus: "NORMAL" | "CONGESTED" | "DISRUPTED / HIGH RISK";
  freightImpactEstimate: string;
  affectedIndianSectors: string[];
}
