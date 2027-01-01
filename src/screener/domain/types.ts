export type StatementType = "quarterly" | "annual";
export type ReportingType = "consolidated" | "standalone";

export interface Company {
  id: number;
  symbol: string;
  name: string;
  isin: string;
  bseCode?: string;
  nseSymbol?: string;
  sector: string;
  industry: string;
  about?: string;
  website?: string;
  faceValue: string;
  currentPrice: string;
  high52w: string;
  low52w: string;
  marketCap: string; // in ₹ Cr
  sharesOutstanding: string; // in Cr
  createdAt?: string;
  updatedAt?: string;
}

export interface FinancialStatementRow {
  id?: number;
  companyId: number;
  statementType: StatementType;
  reportingType: ReportingType;
  fiscalYear: number;
  periodEnd: string; // YYYY-MM-DD
  periodName: string; // 'Mar 2024'

  // Operating
  sales: string;
  expenses: string;
  materialCost?: string;
  employeeCost?: string;
  otherExpenses?: string;
  operatingProfit: string;
  opmPercent: string;
  otherIncome?: string;
  interest?: string;
  depreciation?: string;
  profitBeforeTax: string;
  taxAmount?: string;
  taxPercent?: string;
  netProfit: string;
  eps: string;
  dividendPayoutPercent?: string;

  // Balance sheet
  equityCapital?: string;
  reserves?: string;
  borrowings?: string;
  otherLiabilities?: string;
  totalLiabilities?: string;
  fixedAssets?: string;
  cwip?: string;
  investments?: string;
  otherAssets?: string;
  totalAssets?: string;

  // Cash flow
  cfOperating?: string;
  cfInvesting?: string;
  cfFinancing?: string;
  cfNet?: string;

  // Provenance
  source: string;
  ingestedAt?: string;
  isRestated: boolean;
}

export interface CorporateAction {
  id?: number;
  companyId: number;
  actionType: "SPLIT" | "BONUS" | "RIGHTS" | "DIVIDEND";
  exDate: string;
  recordDate?: string;
  ratioNumerator: string;
  ratioDenominator: string;
  adjustmentFactor: string;
  description: string;
}

export interface ShareholdingPattern {
  id?: number;
  companyId: number;
  quarterEnd: string;
  quarterName: string;
  promoterHolding: string;
  promoterPledged: string;
  fiiHolding: string;
  diiHolding: string;
  governmentHolding: string;
  publicHolding: string;
  numShareholders: number;
}

export interface PricePoint {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  deliveryVolume?: number;
  deliveryPercentage?: number;
  peRatio?: number;
}

export interface DocumentFiling {
  id?: number;
  companyId: number;
  category:
    | "ANNUAL_REPORT"
    | "INVESTOR_PRESENTATION"
    | "CONCALL_TRANSCRIPT"
    | "CREDIT_RATING"
    | "ANNOUNCEMENT";
  title: string;
  date: string;
  url: string;
  fileSizeMb?: number;
}

export interface InsiderTrade {
  id?: number;
  companyId: number;
  personName: string;
  category: string;
  transactionType: string;
  numShares: number;
  valueCr: number;
  date: string;
}

export interface CalculatedRatios {
  peRatio: string | null;
  bookValue: string | null;
  priceToBook: string | null;
  dividendYield: string | null;
  roce: string | null; // %
  roe: string | null; // %
  opmPercent: string | null;
  debtToEquity: string | null;
  interestCoverage: string | null;
  evToEbitda: string | null;
  pegRatio: string | null;
  salesGrowth3Yr: string | null;
  salesGrowth5Yr: string | null;
  profitGrowth3Yr: string | null;
  profitGrowth5Yr: string | null;
}

export interface ProsAndConsResult {
  pros: string[];
  cons: string[];
  sebiDisclaimer: string;
}
