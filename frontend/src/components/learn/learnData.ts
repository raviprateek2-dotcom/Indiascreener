/**
 * Static educational metadata, quizzes, case studies, and track curriculum for IndiScreener Academy.
 */

export type LearningTrack = {
  id: string;
  title: string;
  badge: string;
  level: "Beginner" | "Intermediate" | "Advanced" | "Quantitative" | "Active Trader";
  duration: string;
  description: string;
  competency: string;
  moduleSlugs: string[];
};

export type QuizQuestion = {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  mathFormula?: string;
};

export type ArticleQuizData = {
  articleSlug: string;
  questions: QuizQuestion[];
};

export type LiveStockCaseStudyData = {
  title: string;
  subtitle: string;
  companies: {
    symbol: string;
    name: string;
    badge: string;
    metrics: { label: string; value: string; isHighlight?: boolean }[];
    verdict: string;
  }[];
  screenerDsl?: string;
  screenerTitle?: string;
};

export const LEARNING_TRACKS: LearningTrack[] = [
  {
    id: "foundations",
    title: "Stock Market & Valuation Foundations",
    badge: "Track 1",
    level: "Beginner",
    duration: "25 mins · 4 Guides",
    description:
      "Master how financial markets work, core valuation multiples (P/E, P/B), market capitalization, and dividend metrics.",
    competency: "Understand key valuation multiples and evaluate basic stock prices with zero speculation.",
    moduleSlugs: ["how-screening-works", "reading-financial-statements", "understanding-pe-pb-ratios", "corporate-actions-explained"],
  },
  {
    id: "financial-mastery",
    title: "Financial Statement & Margin Mastery",
    badge: "Track 2",
    level: "Intermediate",
    duration: "30 mins · 4 Guides",
    description:
      "Deconstruct Profit & Loss, Balance Sheets, Cash Flows, Working Capital, and the 5-stage DuPont ROE decomposition.",
    competency: "Connect financial statements, detect accrual cash flow drag, and analyze capital efficiency.",
    moduleSlugs: ["reading-financial-statements", "understanding-pe-pb-ratios", "shareholding-patterns-and-promoter-pledging", "mutual-funds-and-nav-basics"],
  },
  {
    id: "forensic-risk",
    title: "Institutional Forensic & Risk Audit",
    badge: "Track 3",
    level: "Advanced",
    duration: "35 mins · 3 Guides",
    description:
      "Learn forensic accounting techniques: Piotroski F-Score, Altman Z''-Score distress zones, promoter pledging, and red flags.",
    competency: "Spot corporate governance risks, accounting manipulation, and balance sheet distress before the market.",
    moduleSlugs: ["shareholding-patterns-and-promoter-pledging", "reading-financial-statements", "how-screening-works"],
  },
  {
    id: "intrinsic-valuation",
    title: "Intrinsic Valuation Studio & DCF",
    badge: "Track 4",
    level: "Quantitative",
    duration: "30 mins · 3 Guides",
    description:
      "Master Discounted Cash Flow (DCF), Reverse DCF implied growth rates, Graham Number, and Peter Lynch fair value.",
    competency: "Calculate fair intrinsic value and margin of safety independently without relying on broker tips.",
    moduleSlugs: ["understanding-pe-pb-ratios", "reading-financial-statements", "how-screening-works"],
  },
  {
    id: "technical-momentum",
    title: "Technical Momentum & Sector Rotation",
    badge: "Track 5",
    level: "Active Trader",
    duration: "25 mins · 3 Guides",
    description:
      "Understand candlestick anatomy, multi-timeframe moving averages (50/200 DMA), RSI, MACD, and Relative Rotation Graphs (RRG).",
    competency: "Identify high-probability technical setups with strict volume confirmation and sector alpha.",
    moduleSlugs: ["candlestick-patterns-and-volume", "how-screening-works", "corporate-actions-explained"],
  },
];

export const ARTICLE_QUIZZES: Record<string, QuizQuestion[]> = {
  "how-screening-works": [
    {
      id: "q1",
      question: "In an AND group query, when does a company match the screen?",
      options: [
        "When at least one condition in the group is satisfied",
        "When every single condition in the group evaluates to true",
        "When the company is listed on both NSE and BSE",
        "When the company has a market cap above ₹10,000 Cr",
      ],
      correctIndex: 1,
      explanation:
        "An AND group enforces conjunction: a company is included if and only if all conditions in that group evaluate to true.",
    },
    {
      id: "q2",
      question: "How does the screener handle a company that is missing a metric value (e.g. unreported Debt/Equity)?",
      options: [
        "It treats missing values as 0.0",
        "It automatically passes the condition by default",
        "It excludes the company from matching that condition entirely",
        "It uses the sector median value",
      ],
      correctIndex: 2,
      explanation:
        "In strict financial screening, missing data is never assumed to be zero. A missing value never satisfies a condition and is safely excluded.",
    },
    {
      id: "q3",
      question: "What is the primary benefit of nesting an OR group inside an AND group?",
      options: [
        "It speeds up database execution by 10x",
        "It allows expressing composite logic like: Quality Compounder AND (Low PE OR High ROE)",
        "It bypasses SEBI disclosure rules",
        "It converts annual figures into quarterly figures",
      ],
      correctIndex: 1,
      explanation:
        "Nesting logic allows multi-dimensional factor screening, such as demanding debt discipline while accepting either valuation discount or high profitability.",
    },
  ],
  "reading-financial-statements": [
    {
      id: "q1",
      question: "If a company's Net Profit (PAT) is growing at 25% YoY but Cash Flow from Operations (CFO) is consistently negative, what is the most likely cause?",
      options: [
        "The company is paying too much dividend to shareholders",
        "Revenue is locked up in uncollected trade receivables or unsold inventory (accrual drag)",
        "Depreciation was calculated using the wrong method",
        "The company issued bonus shares during the year",
      ],
      correctIndex: 1,
      explanation:
        "When PAT significantly exceeds CFO over multi-year periods, accounting profits have not been converted into real cash, often due to aggressive credit sales or inventory buildup.",
    },
    {
      id: "q2",
      question: "Which financial statement provides a snapshot of a company's financial position at a single specific point in time?",
      options: [
        "Profit and Loss Statement (P&L)",
        "Cash Flow Statement",
        "Balance Sheet",
        "Statement of Changes in Equity",
      ],
      correctIndex: 2,
      explanation:
        "The Balance Sheet is a point-in-time snapshot (e.g. as of March 31st), whereas the P&L and Cash Flow statements measure flows over a period of time (e.g. full fiscal year).",
    },
    {
      id: "q3",
      question: "In the 3-statement link, how does Capital Expenditure (CapEx) from the Cash Flow Statement impact the Balance Sheet?",
      options: [
        "It reduces Current Liabilities and increases Retained Earnings",
        "It increases Gross Property, Plant & Equipment (Fixed Assets) and reduces Cash",
        "It directly increases Net Profit on the Income Statement",
        "It increases Share Capital",
      ],
      correctIndex: 1,
      explanation:
        "CapEx (cash outflow in CFI) capitalizes physical assets on the Balance Sheet under Property, Plant & Equipment (PP&E) while reducing cash.",
    },
  ],
  "understanding-pe-pb-ratios": [
    {
      id: "q1",
      question: "Why can comparing the P/E ratio of a Software IT company directly against a Steel manufacturer be misleading?",
      options: [
        "IT companies are not allowed to report depreciation",
        "They have vastly different capital intensities, asset turnovers, and cyclicality profiles",
        "Steel companies do not have market capitalizations",
        "P/E ratios only apply to financial sector stocks",
      ],
      correctIndex: 1,
      explanation:
        "Asset-light companies (IT) require little reinvestment to grow, justifying higher normalized P/E multiples, whereas capital-heavy cyclicals (Steel) experience severe earnings swings.",
    },
    {
      id: "q2",
      question: "What does the Price-to-Book (P/B) ratio measure?",
      options: [
        "Market price per share relative to Net Asset Value / Book Value per share",
        "Annual revenue divided by outstanding debt",
        "Dividends paid per share relative to market price",
        "The number of books sold by the company",
      ],
      correctIndex: 0,
      explanation:
        "P/B compares the market capitalization of a company to its accounting book value (Total Assets minus Total Liabilities / Equity Net Worth).",
    },
    {
      id: "q3",
      question: "If a company has a P/E of 30x and an expected EPS growth rate of 30% per annum, what is its PEG ratio?",
      options: ["0.5x", "1.0x", "2.0x", "3.0x"],
      correctIndex: 1,
      explanation:
        "PEG Ratio = P/E / Growth Rate = 30 / 30 = 1.0x. A PEG of 1.0x indicates fair valuation relative to its earnings growth pace.",
      mathFormula: "\\text{PEG} = \\frac{\\text{P/E}}{\\text{EPS Growth Rate}} = \\frac{30}{30} = 1.0",
    },
  ],
  "candlestick-patterns-and-volume": [
    {
      id: "q1",
      question: "What does a Bullish Hammer candlestick pattern with a long lower shadow indicate?",
      options: [
        "Sellers dominated throughout the session and closed at the low",
        "Sellers pushed prices down intraday, but strong buyers stepped in to absorb all supply and push price back up",
        "Trading volume was halted by the exchange",
        "A corporate dividend was announced",
      ],
      correctIndex: 1,
      explanation:
        "The long lower shadow represents rejection of lower prices—institutional buyers absorbed selling pressure and drove the close back near the session high.",
    },
    {
      id: "q2",
      question: "Why is volume confirmation critical when identifying a technical breakout?",
      options: [
        "Volume is required by SEBI for valid trades",
        "A breakout with low volume indicates lack of institutional participation and high risk of a bull/bear trap",
        "Volume automatically triggers dividend credits",
        "Volume increases the company's book value",
      ],
      correctIndex: 1,
      explanation:
        "Breakouts on sub-average volume often represent retail noise. True institutional accumulation is accompanied by volume surges &ge;1.5x to 3x of the 20-day SMA.",
    },
    {
      id: "q3",
      question: "What is a 'Golden Cross' in technical momentum analysis?",
      options: [
        "When the 50-day Simple Moving Average crosses above the 200-day Simple Moving Average",
        "When the stock price doubles in 52 weeks",
        "When RSI drops below 20",
        "When MACD histogram turns negative",
      ],
      correctIndex: 0,
      explanation:
        "A Golden Cross occurs when the short-term 50 DMA crosses above the long-term 200 DMA, signaling a long-term bullish trend transition.",
    },
  ],
};

export const CASE_STUDIES: Record<string, LiveStockCaseStudyData> = {
  "understanding-pe-pb-ratios": {
    title: "DuPont ROE & Quality vs Leverage in Action",
    subtitle: "Comparing high-margin pricing power against capital-intensive debt gearing.",
    companies: [
      {
        symbol: "TCS",
        name: "Tata Consultancy Services",
        badge: "Asset-Light / Quality ROE",
        metrics: [
          { label: "Net Margin", value: "19.4%", isHighlight: true },
          { label: "Asset Turnover", value: "1.2x" },
          { label: "Financial Leverage", value: "1.3x (Low Debt)", isHighlight: true },
          { label: "Reported ROE", value: "30.2%" },
        ],
        verdict: "Pure quality-driven ROE. High net margins and zero debt ensure resilience across economic cycles.",
      },
      {
        symbol: "TATAMOTORS",
        name: "Tata Motors Ltd",
        badge: "Capital-Intensive / Turnaround",
        metrics: [
          { label: "Net Margin", value: "7.2%" },
          { label: "Asset Turnover", value: "0.9x" },
          { label: "Financial Leverage", value: "2.8x (Gearing)", isHighlight: true },
          { label: "Reported ROE", value: "18.1%" },
        ],
        verdict: "Turnaround ROE partially magnified by balance sheet leverage. Operational improvements driving margins.",
      },
    ],
    screenerDsl: "ROE >= 20% AND Debt to Equity < 0.3 AND Net Margin >= 15%",
    screenerTitle: "Screen High Margin + Low Debt Compounders",
  },
  "reading-financial-statements": {
    title: "Working Capital Efficiency: Negative Cash Conversion Advantage",
    subtitle: "How retail leaders fund expansion through supplier credit vs traditional inventory drag.",
    companies: [
      {
        symbol: "DMART",
        name: "Avenue Supermarts",
        badge: "Negative Working Capital Model",
        metrics: [
          { label: "Days Inventory (DIO)", value: "32 Days", isHighlight: true },
          { label: "Days Receivables (DSO)", value: "2 Days (Instant Cash)", isHighlight: true },
          { label: "Days Payable (DPO)", value: "45 Days" },
          { label: "Cash Conversion Cycle", value: "-11 Days (Free Float)" },
        ],
        verdict: "Negative Cash Conversion Cycle allows the business to fund store expansion using supplier float rather than debt.",
      },
      {
        symbol: "RELIANCE",
        name: "Reliance Industries",
        badge: "Diversified Conglomerate",
        metrics: [
          { label: "Days Inventory (DIO)", value: "48 Days" },
          { label: "Days Receivables (DSO)", value: "18 Days" },
          { label: "Days Payable (DPO)", value: "55 Days" },
          { label: "Cash Conversion Cycle", value: "11 Days" },
        ],
        verdict: "Balanced working capital management across heavy refining O2C and fast-moving retail/telecom operations.",
      },
    ],
    screenerDsl: "ROCE >= 18% AND Cash Flow from Operations > Net Profit",
    screenerTitle: "Screen High Cash Conversion Compounders",
  },
};
