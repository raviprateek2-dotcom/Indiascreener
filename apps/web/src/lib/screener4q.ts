// Generated from src/screener/domain/screener4q.ts. Run npm run screener:sync-profiles.
export type ScreenerQuestionId =
  | "IDENTIFY"
  | "WHEN_TO_BUY"
  | "HOW_MUCH"
  | "WHEN_TO_SELL";

export type AudienceModeId =
  | "mature_investor"
  | "mf_migrator"
  | "mature_trader"
  | "first_time";

export const PRIMARY_SCREEN_FILTERS = {
  mature_investor: [
    { label: "ROCE above 20%", clause: "Return on capital employed > 20" },
    {
      label: "P/E between 0 and 25",
      clause: "Price to Earning > 0 AND Price to Earning < 25",
    },
    { label: "Sales growth above 10%", clause: "Sales growth 5yr > 10" },
    { label: "Debt/equity below 0.5", clause: "Debt to equity < 0.5" },
  ],
  mf_migrator: [
    {
      label: "Market cap above ₹50,000 cr",
      clause: "Market Capitalization > 50000",
    },
    { label: "ROE above 17%", clause: "Return on equity > 17" },
    { label: "Profit growth above 10%", clause: "Profit growth 5yr > 10" },
    { label: "Dividend yield above 1%", clause: "Dividend Yield > 1" },
  ],
  mature_trader: [
    {
      label: "Market cap above ₹5,000 cr",
      clause: "Market Capitalization > 5000",
    },
    { label: "Price above ₹100", clause: "Current Price > 100" },
    { label: "ROE above 12%", clause: "Return on equity > 12" },
    { label: "Profit growth above 10%", clause: "Profit growth 3yr > 10" },
  ],
  first_time: [
    {
      label: "Market cap above ₹1 lakh cr",
      clause: "Market Capitalization > 100000",
    },
    { label: "ROE above 18%", clause: "Return on equity > 18" },
    { label: "Debt/equity below 0.2", clause: "Debt to equity < 0.2" },
    {
      label: "P/E between 0 and 25",
      clause: "Price to Earning > 0 AND Price to Earning < 25",
    },
  ],
} satisfies Record<AudienceModeId, { label: string; clause: string }[]>;

export interface QuestionRuleTag {
  question: ScreenerQuestionId;
  rule: string;
}

export interface SizingDefaults {
  enabled: boolean;
  maxPositionPct: number;
  riskPerTradePct: number;
  defaultStopPct: number;
  tranches: number;
  guidance: string;
  allocationCaps?: { core: number; satellite: number };
}

export interface AudienceScreenerProfile {
  id: AudienceModeId;
  label: string;
  fitTier: "Core Primary" | "High Fit" | "Secondary (Guarded)";
  summary: string;
  questionsAnswered: ScreenerQuestionId[];
  defaultFormula: string;
  questionRules: QuestionRuleTag[];
  sizingDefaults: SizingDefaults;
  exitRules: string[];
  edgeCaseNote: string;
}

export const QUESTION_LABELS: Record<ScreenerQuestionId, string> = {
  IDENTIFY: "1. What to Buy",
  WHEN_TO_BUY: "2. When to Buy",
  HOW_MUCH: "3. How Much to Buy",
  WHEN_TO_SELL: "4. When to Sell",
};

export const HNI_COUNTER_GUIDANCE = {
  segment: "HNI with No Time",
  stance: "Out of Scope (Non-Core)",
  message:
    "Self-serve screening is not an autopilot wealth substitute for time-poor HNIs. Consult a SEBI-registered Investment Adviser (RIA) or Portfolio Manager (PMS) for discretionary/mandated allocation.",
};

export const SCREENER_4Q_PROFILES: AudienceScreenerProfile[] = [
  {
    id: "mature_investor",
    label: "Mature Investor",
    fitTier: "Core Primary",
    summary:
      "Multi-year compounders with valuation comfort and thesis-break exit discipline.",
    questionsAnswered: ["IDENTIFY", "WHEN_TO_BUY", "WHEN_TO_SELL"],
    defaultFormula:
      "Market Capitalization > 5000 AND Return on capital employed > 15 AND Debt to equity < 0.8 AND Price to Earning > 0 AND Price to Earning < 35",
    questionRules: [
      {
        question: "IDENTIFY",
        rule: "ROCE > 15%, Debt/Equity < 0.8, MCap > ₹5,000 Cr",
      },
      {
        question: "WHEN_TO_BUY",
        rule: "0 < P/E < 35 + Reverse DCF implied growth <= 5Y profit CAGR",
      },
      {
        question: "WHEN_TO_SELL",
        rule: "Exit/review if M-Score > -1.78, CFO < 70% PAT, or OPM drops > 200 bps YoY",
      },
    ],
    sizingDefaults: {
      enabled: false,
      maxPositionPct: 8,
      riskPerTradePct: 1.5,
      defaultStopPct: 15,
      tranches: 3,
      guidance:
        "Mature Investor mode focuses on Identify, When to Buy, and When to Sell.",
    },
    exitRules: [
      "Accounting flag: Beneish M-Score crosses > -1.78.",
      "Cash divergence: Operating Cash Flow < 70% of Net Profit for 2 consecutive years.",
      "Margin erosion: Operating Margin compresses > 200 bps YoY for 2+ quarters.",
      "Valuation stretch: P/E exceeds 2x sector median without matching profit acceleration.",
    ],
    edgeCaseNote:
      "Banks & NBFCs have n/m ROCE and Debt/Equity; filter lenders separately using ROE and P/B.",
  },
  {
    id: "mf_migrator",
    label: "MF → Direct Stocks",
    fitTier: "Core Primary",
    summary:
      "Large-cap quality consistency, strict position caps, and disciplined rebalance exits.",
    questionsAnswered: ["IDENTIFY", "HOW_MUCH", "WHEN_TO_SELL"],
    defaultFormula:
      "Market Capitalization > 25000 AND Return on equity > 14 AND Debt to equity < 0.5 AND Dividend Yield > 0.5",
    questionRules: [
      {
        question: "IDENTIFY",
        rule: "Large-cap stability (MCap > ₹25,000 Cr), ROE > 14%, D/E < 0.5",
      },
      {
        question: "HOW_MUCH",
        rule: "Core cap 5%, Satellite cap 2%; use three staggered tranches",
      },
      {
        question: "WHEN_TO_SELL",
        rule: "Trim if position > 8% weight; review/exit if ROE < 10% for 2 quarters",
      },
    ],
    sizingDefaults: {
      enabled: true,
      maxPositionPct: 5,
      riskPerTradePct: 1.0,
      defaultStopPct: 20,
      tranches: 3,
      allocationCaps: { core: 5, satellite: 2 },
      guidance:
        "Illustrative caps of 5% for Core and 2% for Satellite, subject to a 20% sector cap.",
    },
    exitRules: [
      "Concentration trim: Rebalance if a single stock grows beyond 8% of your equity portfolio.",
      "Quality deterioration: ROE drops below 10% for 2 consecutive quarters.",
      "Promoter/governance flag: Promoter holding drops > 2pp QoQ or pledge rises.",
    ],
    edgeCaseNote:
      "Loss-making firms (P/E <= 0) are excluded from quality screens; P/E displays as N/M.",
  },
  {
    id: "mature_trader",
    label: "Mature Trader",
    fitTier: "High Fit",
    summary:
      "Liquid setups with risk-budgeted position sizing and explicit invalidation stops.",
    questionsAnswered: ["WHEN_TO_BUY", "HOW_MUCH", "WHEN_TO_SELL"],
    defaultFormula:
      "Market Capitalization > 2000 AND Current Price > 50 AND Return on capital employed > 10",
    questionRules: [
      {
        question: "WHEN_TO_BUY",
        rule: "Liquid universe (MCap > ₹2,000 Cr, Price > ₹50) + Delivery % >= 45%",
      },
      {
        question: "HOW_MUCH",
        rule: "Risk-budget sizing: (Portfolio x 1.0% Risk) / Stop % (max 10% cap)",
      },
      {
        question: "WHEN_TO_SELL",
        rule: "Hard invalidation at -8% stop or close below 50-DMA on high volume",
      },
    ],
    sizingDefaults: {
      enabled: true,
      maxPositionPct: 10,
      riskPerTradePct: 1.0,
      defaultStopPct: 8,
      tranches: 1,
      guidance:
        "Size by fixed-fractional portfolio risk (default 1% risk / 8% stop, capped at 10% gross).",
    },
    exitRules: [
      "Hard invalidation stop: Exit immediately at -8% from entry or on 50-DMA breakdown.",
      "Trailing profit protect: Trail stop 15% below swing high once up > 20%.",
      "Time stop: Rotate out if thesis fails to move after 20 trading sessions.",
    ],
    edgeCaseNote:
      "Uses EOD NSE/BSE Bhavcopy liquidity and Delivery %; not an intraday tick terminal.",
  },
  {
    id: "first_time",
    label: "First-Time (Guarded)",
    fitTier: "Secondary (Guarded)",
    summary:
      "Conservative mega-cap guardrails, strict 3% caps, and plain-English safety exits.",
    questionsAnswered: ["IDENTIFY", "HOW_MUCH", "WHEN_TO_SELL"],
    defaultFormula:
      "Market Capitalization > 50000 AND Debt to equity < 0.3 AND Return on equity > 15 AND Price to Earning > 0 AND Price to Earning < 40",
    questionRules: [
      {
        question: "IDENTIFY",
        rule: "Mega-cap (MCap > ₹50,000 Cr), low debt (D/E < 0.3), profitable (0 < P/E < 40)",
      },
      {
        question: "HOW_MUCH",
        rule: "Strict starter cap: max 3% per stock; keep >= 70% in diversified funds",
      },
      {
        question: "WHEN_TO_SELL",
        rule: "Safety review if company reports a quarterly net loss or D/E > 1.0",
      },
    ],
    sizingDefaults: {
      enabled: true,
      maxPositionPct: 3,
      riskPerTradePct: 0.5,
      defaultStopPct: 15,
      tranches: 3,
      guidance:
        "Keep single-stock exposure <= 3% while learning; deploy gradually across 3 tranches.",
    },
    exitRules: [
      "Profitability safety rule: Review/exit if the company posts a quarterly net loss.",
      "Leverage guardrail: Review/exit if Debt/Equity rises above 1.0.",
      "Accounting safety: Review/exit if Beneish M-Score flags > -1.78.",
    ],
    edgeCaseNote:
      "Starter presets intentionally filter out micro-caps, high-debt companies, and loss-makers.",
  },
];

export interface PositionSizingInput {
  portfolioValueInr: number;
  riskPct: number;
  stopLossPct: number;
  maxPositionPct: number;
  currentPrice?: number | null;
  tranches?: number;
}

export interface PositionSizingResult {
  riskBudgetInr: number;
  riskBasedAllocationInr: number;
  maxCapAllocationInr: number;
  recommendedAllocationInr: number;
  allocationPctOfPortfolio: number;
  estimatedShares: number | null;
  perTrancheInr: number;
  cappedByMaxLimit: boolean;
}

/**
 * Computes deterministic, non-advisory position sizing bounded by both risk budget and max position cap.
 */
export function calculatePositionSizing(
  input: PositionSizingInput,
): PositionSizingResult {
  const portfolio =
    Number.isFinite(input.portfolioValueInr) && input.portfolioValueInr > 0
      ? input.portfolioValueInr
      : 0;
  const riskPct = Math.min(
    5,
    Math.max(0.1, Number.isFinite(input.riskPct) ? input.riskPct : 1),
  );
  const stopPct = Math.min(
    50,
    Math.max(1, Number.isFinite(input.stopLossPct) ? input.stopLossPct : 10),
  );
  const maxPct = Math.min(
    25,
    Math.max(
      1,
      Number.isFinite(input.maxPositionPct) ? input.maxPositionPct : 5,
    ),
  );
  const tranches = Math.min(6, Math.max(1, Math.trunc(input.tranches ?? 1)));

  const riskBudgetInr = Math.round(portfolio * (riskPct / 100));
  const riskBasedAllocationInr = Math.round(riskBudgetInr / (stopPct / 100));
  const maxCapAllocationInr = Math.round(portfolio * (maxPct / 100));
  const recommendedAllocationInr = Math.min(
    riskBasedAllocationInr,
    maxCapAllocationInr,
  );
  const cappedByMaxLimit = riskBasedAllocationInr > maxCapAllocationInr;
  const allocationPctOfPortfolio =
    portfolio > 0
      ? Math.round((recommendedAllocationInr / portfolio) * 1000) / 10
      : 0;

  const price =
    input.currentPrice != null &&
    Number.isFinite(input.currentPrice) &&
    input.currentPrice > 0
      ? input.currentPrice
      : null;
  const estimatedShares = price
    ? Math.floor(recommendedAllocationInr / price)
    : null;
  const perTrancheInr = Math.round(recommendedAllocationInr / tranches);

  return {
    riskBudgetInr,
    riskBasedAllocationInr,
    maxCapAllocationInr,
    recommendedAllocationInr,
    allocationPctOfPortfolio,
    estimatedShares,
    perTrancheInr,
    cappedByMaxLimit,
  };
}

export interface ScreenerRowSafety {
  isNegativeOrNullPe: boolean;
  isLender: boolean;
  peDisplay: string;
  roceDisplay: string;
}

/**
 * Normalizes display & edge-case flags for negative earnings and banking/NBFC rows.
 */
export function evaluateScreenerRowSafety(row: {
  pe_ratio?: number | string | null;
  roce?: number | string | null;
  sector?: string | null;
}): ScreenerRowSafety {
  const pe =
    row.pe_ratio !== null && row.pe_ratio !== undefined && row.pe_ratio !== ""
      ? Number(row.pe_ratio)
      : null;
  const roce =
    row.roce !== null && row.roce !== undefined && row.roce !== ""
      ? Number(row.roce)
      : null;
  const isLender = /bank|nbfc|financ|insur/i.test(String(row.sector || ""));
  const isNegativeOrNullPe = pe === null || !Number.isFinite(pe) || pe <= 0;

  return {
    isNegativeOrNullPe,
    isLender,
    peDisplay: isNegativeOrNullPe ? "N/M" : pe.toFixed(2),
    roceDisplay: isLender
      ? "n/m"
      : roce !== null && Number.isFinite(roce)
        ? `${roce.toFixed(1)}%`
        : "—",
  };
}
