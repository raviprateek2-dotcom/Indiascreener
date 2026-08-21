/**
 * Static educational metadata, quizzes, case studies, and track curriculum for IndiScreener Academy.
 * All slugs match the 20 seeded masterclass articles in content.learn_articles.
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
      "Master how financial markets work, core valuation multiples (P/E, P/B), market capitalization, and dividend mechanics.",
    competency: "Understand key valuation multiples and evaluate basic stock prices with zero speculation.",
    moduleSlugs: [
      "how-screening-works",
      "pe-and-pb",
      "market-capitalisation",
      "what-corporate-actions-are",
    ],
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
    moduleSlugs: [
      "how-to-read-a-pl",
      "understanding-the-balance-sheet",
      "reading-a-cash-flow-statement",
      "dupont-analysis-5-stage",
    ],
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
    moduleSlugs: [
      "forensic-accounting-beneish-piotroski-altman",
      "debt-leverage-and-equity-multiplier",
      "shareholding-patterns-and-pledging",
    ],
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
    moduleSlugs: [
      "dcf-valuation-and-intrinsic-value",
      "reverse-dcf-growth-expectations",
      "roe-and-roce",
    ],
  },
  {
    id: "technical-momentum",
    title: "Technical Momentum & Sector Rotation",
    badge: "Track 5",
    level: "Active Trader",
    duration: "30 mins · 4 Guides",
    description:
      "Understand candlestick anatomy, multi-timeframe moving averages (50/200 DMA), RSI, MACD, and Relative Rotation Graphs (RRG).",
    competency: "Identify high-probability technical setups with strict volume confirmation and sector alpha.",
    moduleSlugs: [
      "candlestick-patterns",
      "moving-averages-rsi-macd",
      "relative-rotation-graphs-sector-alpha",
      "52-week-highs-and-lows",
    ],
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
  "how-to-read-a-pl": [
    {
      id: "q1",
      question: "What is the primary difference between Operating Profit (EBITDA) and Net Profit (PAT)?",
      options: [
        "EBITDA includes tax payments while PAT excludes them",
        "EBITDA reflects core cash operating performance before depreciation, interest, and taxes; PAT is the bottom-line residual for shareholders",
        "EBITDA is calculated by the exchange while PAT is calculated by auditors",
        "EBITDA only includes dividend receipts",
      ],
      correctIndex: 1,
      explanation:
        "EBITDA isolates operational profitability without financing structure (interest), capital intensity (depreciation), or tax variations.",
    },
    {
      id: "q2",
      question: "If a company reports a 40% surge in Net Profit but Operating Profit is flat, what is the most likely driver?",
      options: [
        "Higher core sales volume",
        "One-off exceptional or other non-operating income (e.g., land sale, treasury gains)",
        "A decrease in total shares outstanding",
        "Higher raw material costs",
      ],
      correctIndex: 1,
      explanation:
        "When PAT surges without corresponding EBIT/EBITDA growth, the gain is typically driven by non-recurring other income or tax adjustments.",
    },
  ],
  "understanding-the-balance-sheet": [
    {
      id: "q1",
      question: "What is the fundamental accounting equation represented on the Balance Sheet?",
      options: [
        "Total Assets = Total Liabilities + Shareholders' Equity",
        "Net Profit = Revenue - Depreciation",
        "Current Assets = Cash Flow from Operations",
        "Market Cap = Book Value × PE",
      ],
      correctIndex: 0,
      explanation:
        "The balance sheet balances because all resources owned by the firm (Assets) are funded either by debt/creditors (Liabilities) or owners' capital (Equity).",
    },
    {
      id: "q2",
      question: "What is Net Working Capital (NWC)?",
      options: [
        "Total Assets minus Total Liabilities",
        "Current Assets minus Current Liabilities",
        "Operating Cash Flow minus Capital Expenditures",
        "Gross Fixed Assets minus Accumulated Depreciation",
      ],
      correctIndex: 1,
      explanation:
        "Net Working Capital = Current Assets (inventory, receivables, cash) minus Current Liabilities (payables, short-term debt).",
    },
  ],
  "reading-a-cash-flow-statement": [
    {
      id: "q1",
      question: "Why can a profitable company on paper (positive PAT) face bankruptcy?",
      options: [
        "Because stock exchanges require negative debt",
        "Because accounting revenue is recognized on accrual basis, while cash was not collected to service ongoing debt/operating obligations",
        "Because depreciation is paid in physical cash",
        "Because dividend yield was too low",
      ],
      correctIndex: 1,
      explanation:
        "Accrual accounting records revenues upon billing, not cash receipt. If customers fail to pay, receivables mount, leading to severe liquidity crises despite reported profits.",
    },
    {
      id: "q2",
      question: "How is Free Cash Flow to Firm (FCFF) derived from Operating Cash Flow (CFO)?",
      options: [
        "FCFF = CFO + Borrowings",
        "FCFF = CFO - Capital Expenditures (CapEx)",
        "FCFF = CFO × Dividend Yield",
        "FCFF = CFO - Employee Salaries",
      ],
      correctIndex: 1,
      explanation:
        "Free Cash Flow represents the actual surplus cash generated by core operations after reinvesting in essential capital assets (CapEx).",
    },
  ],
  "dupont-analysis-5-stage": [
    {
      id: "q1",
      question: "Which ratio in the 5-stage DuPont decomposition measures the tax efficiency / burden of a firm?",
      options: [
        "EBIT / Revenue",
        "Net Income / EBT (Earnings Before Tax)",
        "Revenue / Total Assets",
        "Total Assets / Shareholders' Equity",
      ],
      correctIndex: 1,
      explanation:
        "Tax Burden = Net Income / EBT. A value closer to 1.0 indicates lower corporate tax leakage.",
    },
    {
      id: "q2",
      question: "If Company A and Company B both have 25% ROE, but Company B has a Financial Leverage multiplier of 4.5x vs 1.2x for Company A, what does this indicate?",
      options: [
        "Company B is higher quality because it uses more debt",
        "Company A produces ROE through high operating margins and asset efficiency, while Company B relies heavily on financial borrowing (higher solvency risk)",
        "Both companies have identical risk profiles",
        "Company B has higher cash reserves",
      ],
      correctIndex: 1,
      explanation:
        "High equity multipliers inflate ROE artificially through leverage. Company A's unleveraged ROE reflects genuine operational competitive advantage.",
    },
  ],
  "pe-and-pb": [
    {
      id: "q1",
      question: "Why is P/B ratio widely used to value banks and financial institutions over P/E alone?",
      options: [
        "Banks do not report Net Profit",
        "Bank balance sheets consist predominantly of liquid financial assets marked near fair value (loans and securities), making Net Worth/Book Value a direct measure of capital base",
        "P/B ratios are mandated by RBI",
        "Banks have no physical branch offices",
      ],
      correctIndex: 1,
      explanation:
        "For financial institutions, loans and advances are the core productive assets, and book value represents regulatory capital solvency.",
    },
  ],
  "dcf-valuation-and-intrinsic-value": [
    {
      id: "q1",
      question: "In a Discounted Cash Flow model, what happens to the estimated intrinsic value if the discount rate (WACC) increases?",
      options: [
        "The intrinsic value increases",
        "The intrinsic value decreases because future cash flows are discounted more heavily",
        "The intrinsic value remains unchanged",
        "The stock splits automatically",
      ],
      correctIndex: 1,
      explanation:
        "Because future cash flows are divided by (1 + WACC)^t, a higher discount rate reduces the present value of future cash streams.",
    },
    {
      id: "q2",
      question: "Why must the perpetual Terminal Growth Rate (g) never exceed long-term GDP growth?",
      options: [
        "Because SEBI forbids it",
        "Because if a company grew faster than the economy indefinitely, it would mathematically become larger than the entire global economy",
        "Because WACC would become negative",
        "Because inflation would drop to zero",
      ],
      correctIndex: 1,
      explanation:
        "In economic theory, terminal growth must reflect mature macroeconomic limits, typically capped at 4% to 6% in India.",
    },
  ],
  "reverse-dcf-growth-expectations": [
    {
      id: "q1",
      question: "What is the primary objective of a Reverse DCF model?",
      options: [
        "To forecast future revenues using technical charts",
        "To calculate the forward cash flow growth rate that the current stock market price is pricing in",
        "To reverse previous accounting entries",
        "To eliminate all debt from the balance sheet",
      ],
      correctIndex: 1,
      explanation:
        "Reverse DCF solves for the market-implied growth rate, allowing investors to evaluate whether the market's implicit growth expectations are realistic or euphoric.",
    },
  ],
  "forensic-accounting-beneish-piotroski-altman": [
    {
      id: "q1",
      question: "What threshold in the Beneish M-Score indicates a higher statistical probability of earnings manipulation?",
      options: [
        "M-Score < -3.0",
        "M-Score > -1.78",
        "M-Score = 0.0",
        "M-Score < -5.0",
      ],
      correctIndex: 1,
      explanation:
        "An M-Score greater than -1.78 (e.g. -1.20 or +0.50) indicates financial statements exhibiting traits typical of earnings overstatement.",
    },
    {
      id: "q2",
      question: "In the Altman Z''-Score distress model, what score zone indicates high solvency distress?",
      options: [
        "Z'' > 2.60 (Safe Zone)",
        "Z'' < 1.10 (Distress Zone)",
        "Z'' between 1.10 and 2.60 (Grey Zone)",
        "Z'' = 5.0",
      ],
      correctIndex: 1,
      explanation:
        "A Z''-Score below 1.10 signals high vulnerability to liquidity or balance sheet insolvency.",
    },
  ],
  "candlestick-patterns": [
    {
      id: "q1",
      question: "What does a Bullish Hammer candlestick with a long lower shadow indicate?",
      options: [
        "Sellers dominated the entire day and closed at lows",
        "Sellers drove prices down intraday, but strong buyers absorbed all supply and forced the close back near the highs",
        "Trading was halted by the circuit limit",
        "Dividend was credited",
      ],
      correctIndex: 1,
      explanation:
        "The long lower wick shows strong intraday price rejection and demand absorption by institutional participants.",
    },
  ],
  "moving-averages-rsi-macd": [
    {
      id: "q1",
      question: "What is a 'Golden Cross' in classical trend analysis?",
      options: [
        "When the 50-day SMA crosses above the 200-day SMA",
        "When RSI drops below 30",
        "When MACD line crosses below the zero line",
        "When stock reaches a 52-week low",
      ],
      correctIndex: 0,
      explanation:
        "A Golden Cross occurs when the intermediate 50-day moving average moves above the long-term 200-day moving average, signaling an upward trend transition.",
    },
  ],
  "tax-loss-harvesting-and-capital-gains": [
    {
      id: "q1",
      question: "Under Section 112A of the Indian Income Tax Act, what is the tax rate on Long-Term Capital Gains (LTCG) for listed equities exceeding ₹1.25 Lakh?",
      options: ["10%", "12.5%", "15%", "20%"],
      correctIndex: 1,
      explanation:
        "Following recent Finance Act revisions, LTCG on listed equities held >= 12 months is taxed at 12.5% on gains above the ₹1.25 Lakh threshold.",
    },
  ],
  "relative-rotation-graphs-sector-alpha": [
    {
      id: "q1",
      question: "In a Relative Rotation Graph (RRG), which quadrant indicates a sector outperforming the benchmark with accelerating momentum?",
      options: ["Leading (Top Right)", "Weakening (Bottom Right)", "Lagging (Bottom Left)", "Improving (Top Left)"],
      correctIndex: 0,
      explanation:
        "The Leading quadrant (RS-Ratio > 100 and RS-Momentum > 100) indicates both relative outperformance and positive momentum velocity.",
    },
  ],
};

export const CASE_STUDIES: Record<string, LiveStockCaseStudyData> = {
  "dupont-analysis-5-stage": {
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
        verdict: "Pure quality-driven ROE. High net margins and negligible borrowing ensure resilient capital compounding.",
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
  "how-to-read-a-pl": {
    title: "Operating Margin Resilience Across Economic Cycles",
    subtitle: "How pricing power protects bottom-line margins during raw material cost inflation.",
    companies: [
      {
        symbol: "HINDUNILVR",
        name: "Hindustan Unilever Ltd",
        badge: "Consumer Pricing Power",
        metrics: [
          { label: "Operating Margin", value: "23.8%", isHighlight: true },
          { label: "Gross Margin", value: "51.2%" },
          { label: "Net Profit Margin", value: "17.1%" },
          { label: "ROCE", value: "28.4%" },
        ],
        verdict: "Strong brand moats enable regular price pass-through to end consumers, maintaining steady operating margins.",
      },
      {
        symbol: "TATASTEEL",
        name: "Tata Steel Ltd",
        badge: "Cyclical Commodity Producer",
        metrics: [
          { label: "Operating Margin", value: "11.4%" },
          { label: "Gross Margin", value: "34.1%" },
          { label: "Net Profit Margin", value: "4.8%" },
          { label: "ROCE", value: "9.2%" },
        ],
        verdict: "Commodity price taker with margins heavily dictated by international coking coal and steel spot prices.",
      },
    ],
    screenerDsl: "Operating Margin >= 20% AND Net Margin >= 12% AND ROCE >= 20%",
    screenerTitle: "Screen High Pricing Power Leaders",
  },
  "reading-a-cash-flow-statement": {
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
  "dcf-valuation-and-intrinsic-value": {
    title: "DCF Intrinsic Valuation vs Market Euphoria",
    subtitle: "Comparing high-growth tech platform valuation multiples with cash flow realities.",
    companies: [
      {
        symbol: "INFY",
        name: "Infosys Ltd",
        badge: "Predictable Cash Flow Compounder",
        metrics: [
          { label: "Free Cash Flow Yield", value: "4.2%", isHighlight: true },
          { label: "WACC Estimate", value: "11.5%" },
          { label: "Terminal Growth Assumed", value: "5.0%" },
          { label: "DCF Fair Value", value: "₹1,840" },
        ],
        verdict: "Consistent free cash flow generation provides tight DCF valuation boundaries and clear margin of safety.",
      },
    ],
    screenerDsl: "Free Cash Flow Yield >= 3.5% AND ROCE >= 25%",
    screenerTitle: "Screen High Free Cash Flow Yielders",
  },
};
