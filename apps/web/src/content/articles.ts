export interface ArticleChartBar {
  label: string;
  value: number;
  tone?: "good" | "warn" | "bad" | "accent";
}

export interface ResearchArticle {
  slug: string;
  title: string;
  category:
    | "Sector Playbooks"
    | "Forensics"
    | "Valuation"
    | "Technicals"
    | "Platform Guides"
    | "Daily Market Mood";
  mood?: string | null;
  readTime: string;
  publishedAt: string;
  summary: string;
  learningOutcome?: string;
  keyTakeaways: string[];
  sections: Array<{ heading: string; paragraphs: string[] }>;
  chartData?: {
    title: string;
    unit: string;
    bars: ArticleChartBar[];
  };
  ctaLinks: Array<{ label: string; href: string }>;
  isDailyMood?: boolean;
}

export const RESEARCH_ARTICLES: ResearchArticle[] = [
  {
    slug: "analyzing-indian-banks-pb-vs-roe",
    title:
      "Analyzing Indian Banks & NBFCs: Why P/B vs. ROE Beats P/E and EV/EBITDA",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "Why standard corporate metrics like ROCE and Debt-to-Equity distort lender, nd how to benchmark banks using P/B, ROE, and Equity-to-Assets.",
    learningOutcome:
      "Evaluate any Indian bank or NBFC using Price-to-Book relative to sustainable ROE and Equity-to-Assets, rather than misapplying Debt-to-Equity or EV/EBITDA.",
    keyTakeaways: [
      "Customer deposits are raw material for banks, making Debt-to-Equity and EV/EBITDA not meaningful.",
      "High-ROE banks (>15%) historically command higher Price-to-Book multiples than low-ROE peers.",
      "Indiscreener evaluates bank Financial Health via Equity-to-Assets, ROE, and Net Margin.",
    ],
    chartData: {
      title: "Typical Indian Lender P/B vs. ROE Tiers (Illustrative Benchmark)",
      unit: "% ROE",
      bars: [
        {
          label: "Tier-1 Private Banks (2.5x–3.2x P/B)",
          value: 16.5,
          tone: "good",
        },
        {
          label: "Large PSU Leaders (1.4x–2.4x P/B)",
          value: 15.8,
          tone: "good",
        },
        {
          label: "Mid-Tier Regional Banks (0.9x–1.3x P/B)",
          value: 10.5,
          tone: "accent",
        },
        {
          label: "Restructuring Lenders (<0.8x P/B)",
          value: 5.2,
          tone: "warn",
        },
      ],
    },
    sections: [
      {
        heading: "Observation: Standard Manufacturing Ratios Break on Lenders",
        paragraphs: [
          "Open any bank XBRL balance sheet and Debt-to-Equity appears 8x–12x while Operating Cash Flow swings wildly year to year. Applying industrial screener filters immediately eliminates healthy Tier-1 banks.",
        ],
      },
      {
        heading: "Analysis: Deposits Are Inventory, Not Financial Leverage",
        paragraphs: [
          "Customer deposits and wholesale borrowings fund loan books, so interest expense is cost of goods sold and credit-demand swings move cash flow. Indiscreener explicitly marks ROCE, Debt-to-Equity, and Altman Z-Score as Not Meaningful (n/m) on financial lenders.",
        ],
      },
      {
        heading: "Benchmark & Evidence: P/B vs. Sustainable ROE Tiers",
        paragraphs: [
          "Across Indian private and PSU banks, 15%+ sustainable ROE with 7%+ Equity-to-Assets consistently separates 2.0x+ P/B compounders from sub-1.0x P/B balance-sheet turnarounds.",
        ],
      },
      {
        heading: "Conclusion & Learning Outcome: How to Screen Banks Cleanly",
        paragraphs: [
          "Compare peers side-by-side in /compare on Price-to-Book, ROE, Net Margin, and Equity-to-Assets. You now know how to avoid false red flags on bank debt ratios and benchmark valuation against return on equity.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Financial Services Sector Study →",
        href: "/sectors/financial-services",
      },
      {
        label: "Compare SBIN, HDFCBANK & ICICIBANK →",
        href: "/compare?symbols=SBIN,HDFCBANK,ICICIBANK",
      },
    ],
  },
  {
    slug: "forensic-red-flags-beneish-cfo-pat",
    title:
      "Forensic Accounting Checklist: Catching Earnings Quality Red Flags Early",
    category: "Forensics",
    readTime: "6 min read",
    publishedAt: "2026-12-07",
    summary:
      "Combine 5-year CFO/PAT cash conversion, Beneish M-Score, and promoter pledge checks before trusting headline profit growth.",
    learningOutcome:
      "Cross-verify headline EPS growth against 5-year CFO/PAT cash conversion, Beneish M-Score (-2.22 threshold), and Piotroski F-Score before sizing a position.",
    keyTakeaways: [
      "Cumulative 5Y Operating Cash Flow / Net Profit below 0.8x signals aggressive working-capital build-up.",
      "Beneish M-Score above -2.22 flags potential accrual manipulation for deeper footnote review.",
      "Piotroski F-Score (0–9) separates genuine balance-sheet turnarounds from value traps.",
    ],
    chartData: {
      title: "Forensic Quality Thresholds (Target Reference)",
      unit: "Score / Ratio",
      bars: [
        { label: "Healthy CFO / PAT (5Y >= 0.80x)", value: 95, tone: "good" },
        { label: "Piotroski High Quality (7–9 / 9)", value: 85, tone: "good" },
        { label: "Beneish Safe Zone (< -2.22)", value: 78, tone: "accent" },
        { label: "Accrual Warning (CFO/PAT < 0.50x)", value: 35, tone: "bad" },
      ],
    },
    sections: [
      {
        heading:
          "Observation: Rising Net Profit With Flat Cash From Operations",
        paragraphs: [
          "In distressed Indian mid-caps, reported PAT often expands for 3–5 consecutive years even while Operating Cash Flow lags far behind or turns negative.",
        ],
      },
      {
        heading: "Analysis: How Accruals & Working Capital Mask Cash Burn",
        paragraphs: [
          "Aggressive revenue recognition inflates trade receivables and inventory while deferring write-downs. Checking 5-year cumulative CFO / PAT smooths single-year tax and working-capital swings to expose persistent cash leakage.",
        ],
      },
      {
        heading: "Benchmark & Evidence: Quantitative Forensic Guardrails",
        paragraphs: [
          "Indiscreener pairs 5Y CFO/PAT (>= 0.80x healthy) with the 8-component Beneish M-Score (<-2.22 safe zone) and Piotroski F-Score (7–9 high quality) inside every company #forensics and #score tab.",
        ],
      },
      {
        heading:
          "Conclusion & Learning Outcome: Running a 3-Check Forensic Gate",
        paragraphs: [
          "Before trusting a low P/E multiple, verify 5Y CFO/PAT >= 0.80x, Beneish M-Score < -2.22, and stable promoter pledge %. You can now filter out accrual-driven value traps in under two minutes.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Run Piotroski High Quality Screen →", href: "/screens/3" },
      { label: "Inspect Value Bargains Screen →", href: "/screens/7" },
    ],
  },
  {
    slug: "dupont-roe-decomposition-guide",
    title:
      "3-Factor DuPont ROE Decomposition: Separating Margin Power from Leverage",
    category: "Valuation",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Two companies can both report 18% RO, ne via high margins and asset turnover, the other via debt. DuPont exposes the difference.",
    keyTakeaways: [
      "Implied ROE = Net Profit Margin × Asset Turnover × Equity Multiplier (Leverage).",
      "Margin-led and turnover-led ROE compound more resiliently through interest-rate cycles.",
    ],
    chartData: {
      title: "How Different Sectors Reach ~18% ROE",
      unit: "% Net Margin",
      bars: [
        {
          label: "IT Services (High Margin, ~1.1x Leverage)",
          value: 21.0,
          tone: "good",
        },
        {
          label: "FMCG / Consumer (High Turnover, ~1.5x Lev)",
          value: 14.5,
          tone: "good",
        },
        {
          label: "Capital Goods (Balanced, ~2.2x Lev)",
          value: 9.5,
          tone: "accent",
        },
        {
          label: "PSU/Private Banks (~12x–14x Deposit Lev)",
          value: 18.0,
          tone: "accent",
        },
      ],
    },
    sections: [
      {
        heading: "1. Breaking Down the Three Drivers",
        paragraphs: [
          "Net Margin measures pricing power; Asset Turnover measures capital efficiency; Leverage measures balance-sheet gearing. Every Indiscreener company page displays this 3-factor equation above the 6-year Operating Margin chart.",
        ],
      },
    ],
    ctaLinks: [
      { label: "High Operating Margin Leaders →", href: "/screens/6" },
      { label: "Open Sectoral Heatmap →", href: "/sectors" },
    ],
  },
  {
    slug: "formula-screening-playbook",
    title:
      "Formula Screening Playbook: Multi-Factor Screens Across 4,900+ Stocks",
    category: "Platform Guides",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Combine growth, return-on-capital, and balance-sheet filters in Indiscreener’s URL-first AST screener without overfitting.",
    keyTakeaways: [
      "Pair profitability (ROCE > 15) with a leverage guard (Debt to Equity < 0.5).",
      "Use 3yr/5yr Sales and Profit growth filters (Sales growth 5yrs > 15) to avoid one-off spikes.",
    ],
    chartData: {
      title: "Live Universe Funnel: Filtering 4,972 Listed Stocks",
      unit: "Companies",
      bars: [
        { label: "Full Universe", value: 4972, tone: "accent" },
        { label: "Debt to Equity < 0.5", value: 4037, tone: "accent" },
        { label: "Sales Growth 5Y > 10%", value: 1665, tone: "good" },
        { label: "ROCE > 15%", value: 669, tone: "good" },
        { label: "Magic Formula (Greenblatt)", value: 283, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Start Broad, Then Tighten",
        paragraphs: [
          "Start with 2–3 core rules to inspect sector mix before adding valuation caps. Share any screen directly via its URL.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open Formula Screener →", href: "/screens" },
      { label: "High Growth Compounders →", href: "/screens/2" },
    ],
  },
  {
    slug: "it-services-margin-vs-ai-transition",
    title:
      "Indian IT Services Study: Cash Flow Richness, Payouts & Valuation Multiples",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "Benchmarking India’s 568-company Information Technology sector on median P/E, ROE, asset-light cash conversion, and dividend payouts.",
    keyTakeaways: [
      "IT Services leads India’s sectors in median ROE (~14.1%) and low leverage.",
      "High free cash flow enables consistent buybacks and 2.5%–4.1% dividend yields among bellwethers.",
    ],
    chartData: {
      title: "IT Sector Median Valuation & Return Profile",
      unit: "Multiple / %",
      bars: [
        { label: "Sector Median P/E (x)", value: 28.0, tone: "accent" },
        { label: "Sector Median ROE (%)", value: 14.1, tone: "good" },
        { label: "Sector Median ROCE (%)", value: 9.6, tone: "good" },
        { label: "Sector Median P/B (x)", value: 3.7, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Capital-Light Compounding",
        paragraphs: [
          "Asset-light delivery models keep capex low and cash conversion high, allowing large-cap IT firms to return 70%+ of PAT via dividends and buybacks.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Information Technology Sector Study →",
        href: "/sectors/information-technology",
      },
    ],
  },
  {
    slug: "energy-and-power-capex-cycle",
    title:
      "Energy & Power Sector Playbook: Regulated Utilities vs. Refining & Renewables",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "How regulated ROE utilities, upstream oil producers, and renewable developers differ on leverage, P/B, and cash flows.",
    keyTakeaways: [
      "Energy & Power accounts for ~12.8% of India’s listed market cap across 182 companies.",
      "Regulated utilities trade closer to P/B and dividend yield than pure P/E.",
    ],
    chartData: {
      title: "Energy & Power Snapshot (182 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 18.4, tone: "good" },
        { label: "Median ROE (%)", value: 13.0, tone: "good" },
        { label: "MCap Share (%)", value: 12.8, tone: "accent" },
        { label: "Median P/B (x)", value: 2.5, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Balance-Sheet Discipline in Power",
        paragraphs: [
          "Check Debt-to-Equity alongside Interest Coverage and CWIP-to-Fixed-Assets to track when heavy capex turns revenue-generating.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Energy & Power Sector Study →",
        href: "/sectors/energy-and-power",
      },
    ],
  },
  {
    slug: "healthcare-pharma-rd-and-usfda",
    title:
      "Healthcare & Pharma: Pricing Specialty Pipelines, Hospitals & API Makers",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "Why Healthcare & Pharma carries India’s highest sector median P/E (~34x) and how to separate specialty margins from commodity APIs.",
    keyTakeaways: [
      "277 listed Healthcare & Pharma companies represent ~8.3% of total market cap.",
      "Track Operating Margin stability and R&D/Asset turnover across 5Y cycles.",
    ],
    chartData: {
      title: "Healthcare & Pharma Sector Medians",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 34.0, tone: "warn" },
        { label: "Median ROE (%)", value: 12.8, tone: "good" },
        { label: "Median P/B (x)", value: 4.4, tone: "accent" },
        { label: "MCap Share (%)", value: 8.3, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Domestic Branded vs. Export Generics",
        paragraphs: [
          "Domestic chronic therapies deliver steady 20%+ OPM and high ROCE, while export generics experience cyclical US pricing pressure.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Healthcare & Pharma Sector Study →",
        href: "/sectors/healthcare-and-pharma",
      },
    ],
  },
  {
    slug: "infrastructure-capital-goods-orderbooks",
    title:
      "Infrastructure & Capital Goods: Reading Working Capital & Execution Cycles",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "How to evaluate 478 EPC, defence, and capital-goods companies without getting caught by stretched receivables.",
    keyTakeaways: [
      "Watch Debtor Days and CFO/PAT closely during rapid order-book expansion.",
      "Debt-free capital-goods leaders earn 20%+ ROCE with strong advance-payment terms.",
    ],
    chartData: {
      title: "Infrastructure & Capital Goods Profile",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 24.5, tone: "accent" },
        { label: "MCap Share (%)", value: 11.3, tone: "accent" },
        { label: "Median ROE (%)", value: 9.9, tone: "warn" },
        { label: "Median ROCE (%)", value: 6.7, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Cash Conversion Separates Winners",
        paragraphs: [
          "Companies with customer advances and milestone billing convert EBITDA into operating cash flow even during multi-year execution cycles.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Infrastructure & Capital Goods Study →",
        href: "/sectors/infrastructure-and-capital-goods",
      },
    ],
  },
  {
    slug: "consumer-retail-fmcg-moats",
    title:
      "Consumer & Retail Playbook: Pricing Power, Inventory Turns & Valuation Ceilings",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Understanding why high-ROE FMCG & retail compounders trade at premium P/E multiple, nd when growth slows.",
    keyTakeaways: [
      "365 companies in Consumer & Retail account for ~9.9% of market cap.",
      "Track 5Y Sales CAGR vs. P/E (PEG discipline) to avoid overpaying for decelerating volume growth.",
    ],
    chartData: {
      title: "Consumer & Retail Sector Medians",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 21.9, tone: "accent" },
        { label: "Median ROE (%)", value: 13.7, tone: "good" },
        { label: "Median P/B (x)", value: 2.9, tone: "accent" },
        { label: "MCap Share (%)", value: 9.9, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Volume Growth Over Price Hikes",
        paragraphs: [
          "Sustainable FMCG compounding comes from distribution expansion and volume growth rather than temporary raw-material margin windfalls.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Consumer & Retail Sector Study →",
        href: "/sectors/consumer-and-retail",
      },
    ],
  },
  {
    slug: "automobile-ev-and-ancillaries",
    title:
      "Automobile & Auto Ancillaries: Operating Leverage & EV Capex Readiness",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "How India’s 131 listed OEMs and component suppliers compound ROE (~14.3% sector median) through product mix upgrades.",
    keyTakeaways: [
      "SUV/premium mix and export diversification expand OPM faster than unit volumes.",
      "Check Fixed Asset Turnover and R&D capex as EV penetration rises.",
    ],
    chartData: {
      title: "Automobile Sector Medians (131 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 24.5, tone: "accent" },
        { label: "Median ROE (%)", value: 14.3, tone: "good" },
        { label: "Median P/B (x)", value: 3.9, tone: "accent" },
        { label: "MCap Share (%)", value: 6.8, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Ancillaries vs. OEMs",
        paragraphs: [
          "Tier-1 component makers supplying multiple OEMs often smooth single-model cyclicality and earn steady 15%+ ROCE.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Automobile Sector Study →", href: "/sectors/automobile" },
    ],
  },
  {
    slug: "chemicals-and-materials-cycle",
    title:
      "Chemicals & Materials: Navigating China-Plus-One & Commodity Destocking",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Evaluating 304 Indian chemical manufacturers across specialty vs. bulk commodity spreads, capex intensity, and working capital.",
    keyTakeaways: [
      "Specialty chemical makers protect 18%+ OPM through custom synthesis.",
      "Watch Inventory Days and Gross Margin recovery across quarterly results.",
    ],
    chartData: {
      title: "Chemicals & Materials Medians (304 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 17.1, tone: "good" },
        { label: "Median ROE (%)", value: 11.9, tone: "accent" },
        { label: "Median ROCE (%)", value: 7.4, tone: "warn" },
        { label: "Median P/B (x)", value: 2.1, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Capex Timing Matters",
        paragraphs: [
          "High CWIP during a global destocking trough compresses near-term ROCE before utilization ramps up.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Chemicals & Materials Study →",
        href: "/sectors/chemicals-and-materials",
      },
    ],
  },
  {
    slug: "metals-and-mining-cyclical-valuation",
    title: "Metals & Mining: Why Low P/E at Cycle Peaks Can Be a Value Trap",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "How to value 169 steel, aluminium, and mining stocks using normalized mid-cycle margins, EV/EBITDA, and net-debt reduction.",
    keyTakeaways: [
      "Commodity producers look cheapest on trailing P/E right at peak spreads.",
      "Prefer EV/EBITDA, P/B vs. historical band, and Net Debt / EBITDA across cycles.",
    ],
    chartData: {
      title: "Metals & Mining Medians (169 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 21.3, tone: "accent" },
        { label: "Median ROE (%)", value: 12.4, tone: "accent" },
        { label: "Median ROCE (%)", value: 8.6, tone: "accent" },
        { label: "Median P/B (x)", value: 2.4, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. De-leveraging Creates Equity Value",
        paragraphs: [
          "Using up-cycle cash flows to retire high-cost debt permanently lowers interest drag and raises trough-cycle ROE.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Metals & Mining Sector Study →",
        href: "/sectors/metals-and-mining",
      },
    ],
  },
  {
    slug: "media-and-telecom-arpu-leverage",
    title: "Media & Telecom: Spectrum Debt, ARPU Compounding & Digital Reach",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Analyzing 95 telecom and media companies where high depreciation and spectrum debt mask underlying operating cash generation.",
    keyTakeaways: [
      "Compare Operating Profit (EBITDA) margins and Free Cash Flow rather than net margin alone.",
      "Watch ARPU expansion and debt-service coverage ratios.",
    ],
    chartData: {
      title: "Media & Telecom Medians (95 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 24.7, tone: "accent" },
        { label: "Median ROE (%)", value: 8.8, tone: "warn" },
        { label: "MCap Share (%)", value: 6.3, tone: "accent" },
        { label: "Median P/B (x)", value: 2.5, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Operating Leverage in Telecom",
        paragraphs: [
          "Once 4G/5G tower and fiber capex stabilizes, incremental ARPU increases flow disproportionately to EBITDA and FCF.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Media & Telecom Sector Study →",
        href: "/sectors/media-and-telecom",
      },
    ],
  },
  {
    slug: "textiles-and-apparel-export-competitiveness",
    title:
      "Textiles & Apparel: Cotton Spreads, Export Orders & Balance-Sheet Health",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Evaluating 308 Indian textile and apparel exporters on inventory management, debt discipline, and garmenting value-add.",
    keyTakeaways: [
      "Integrated garmenters earn steadier margins than pure yarn spinners.",
      "Focus on Debt-to-Equity < 0.5 and 5Y Sales CAGR > 10%.",
    ],
    chartData: {
      title: "Textiles & Apparel Medians (308 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 20.7, tone: "accent" },
        { label: "Median ROE (%)", value: 10.5, tone: "accent" },
        { label: "Median P/B (x)", value: 2.3, tone: "good" },
        { label: "Median ROCE (%)", value: 4.9, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Moving Up the Value Chain",
        paragraphs: [
          "Home textiles and branded apparel command higher asset turns and better customer stickiness than commodity spinning.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Textiles & Apparel Sector Study →",
        href: "/sectors/textiles-and-apparel",
      },
    ],
  },
  {
    slug: "logistics-and-shipping-asset-turns",
    title: "Logistics & Shipping: Ports, Multimodal Rail & Asset-Light Freight",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Comparing port operators, container rail, and asset-light 3PL players across 45 listed Indian logistics companies.",
    keyTakeaways: [
      "Ports enjoy 50%+ EBITDA margins and long concessions; 3PL relies on high asset turnover.",
      "Sector median ROE sits at ~13.1% with reasonable ~19.4x median P/E.",
    ],
    chartData: {
      title: "Logistics & Shipping Medians (45 Companies)",
      unit: "Multiple / %",
      bars: [
        { label: "Median P/E (x)", value: 19.4, tone: "good" },
        { label: "Median ROE (%)", value: 13.1, tone: "good" },
        { label: "Median P/B (x)", value: 2.1, tone: "good" },
        { label: "Median ROCE (%)", value: 4.3, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Infrastructure Bottleneck Moats",
        paragraphs: [
          "Dedicated freight corridors and coastal port concessions create durable pricing power when utilization rises.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Logistics & Shipping Study →",
        href: "/sectors/logistics-and-shipping",
      },
    ],
  },
  {
    slug: "reverse-dcf-expectations-investing",
    title: "Reverse DCF: What Growth Rate Is the Market Already Pricing In?",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "Instead of guessing 10-year cash flows, invert the DCF to read the market’s implied 5Y EPS/FCF CAGR directly from today’s price.",
    keyTakeaways: [
      "A high P/E stock might already price in 22%+ annual compounding for 5 years.",
      "Compare implied growth against the company’s own 5Y historical Sales & Profit CAGR.",
    ],
    chartData: {
      title: "Implied 5Y Growth at 18x Exit Multiple (Illustrative)",
      unit: "% CAGR",
      bars: [
        { label: "Current P/E 15x (Value Zone)", value: 0.0, tone: "good" },
        { label: "Current P/E 25x (Moderate)", value: 6.8, tone: "good" },
        { label: "Current P/E 40x (Growth Priced)", value: 17.3, tone: "warn" },
        {
          label: "Current P/E 65x (Perfection Priced)",
          value: 29.3,
          tone: "bad",
        },
      ],
    },
    sections: [
      {
        heading: "1. Stress-Testing WACC & Terminal Multiple",
        paragraphs: [
          "Use the interactive WACC and horizon sliders on every non-bank company page to test margin of safety.",
        ],
      },
    ],
    ctaLinks: [{ label: "Value Bargains with Low P/E →", href: "/screens/7" }],
  },
  {
    slug: "piotroski-f-score-nine-signals",
    title:
      "Piotroski F-Score Explained: 9 Accounting Signals for Balance-Sheet Strength",
    category: "Forensics",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "How Joseph Piotroski’s 9 binary checks across profitability, leverage, and operating efficiency filter out weak balance sheets.",
    keyTakeaways: [
      "Scores 7–9 indicate improving ROA, positive CFO, falling leverage, and expanding gross margins.",
      "Pairs powerfully with low P/B or low P/E screens.",
    ],
    chartData: {
      title: "Piotroski F-Score Signal Distribution",
      unit: "Points",
      bars: [
        {
          label: "Profitability & Cash Flow (4 checks)",
          value: 4,
          tone: "good",
        },
        { label: "Leverage & Liquidity (3 checks)", value: 3, tone: "accent" },
        { label: "Operating Efficiency (2 checks)", value: 2, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Why Trend Matters More Than Static Snapshot",
        paragraphs: [
          "Piotroski rewards year-over-year improvemen, ising ROA, falling debt-to-assets, and no equity dilutio, aking it ideal for turnaround detection.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Run Piotroski High Quality Screen →", href: "/screens/3" },
    ],
  },
  {
    slug: "altman-z-score-solvency-check",
    title:
      "Altman Z-Score: Quantitative Bankruptcy & Distress Triage for Non-Financials",
    category: "Forensics",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Understanding Safe (>2.6), Grey (1.1–2.6), and Distress (<1.1) zone, nd why lenders are excluded.",
    keyTakeaways: [
      "Combines Working Capital, Retained Earnings, EBIT, Market Cap/Liabilities, and Asset Turnover.",
      "Always check Interest Coverage alongside Altman Z-Score.",
    ],
    chartData: {
      title: "Altman Z-Score Risk Zones",
      unit: "Z-Score",
      bars: [
        { label: "Safe Zone (> 2.6)", value: 3.2, tone: "good" },
        { label: "Grey Zone (1.1 – 2.6)", value: 1.8, tone: "warn" },
        { label: "Distress Zone (< 1.1)", value: 0.8, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Early Warning Before Defaults",
        paragraphs: [
          "Rising liabilities paired with shrinking retained earnings push Z-Score below 1.1 well before credit-rating downgrades.",
        ],
      },
    ],
    ctaLinks: [{ label: "Debt-Free High Return Giants →", href: "/screens/5" }],
  },
  {
    slug: "promoter-holding-fii-dii-flows",
    title:
      "Reading Shareholding Patterns: Promoter Pledges, FIIs, DIIs & Float Tightening",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "What quarterly NSE SHP shifts reveal about institutional accumulation, promoter skin-in-the-game, and pledge risks.",
    keyTakeaways: [
      "Rising DII + FII stakes alongside steady promoter holding signal institutional conviction.",
      "High promoter pledging (>15%) creates forced-selling risk during market drawdowns.",
    ],
    chartData: {
      title: "Ownership Signal Weights in Indiscreener Scorecard",
      unit: "% Weight",
      bars: [
        { label: "Valuation", value: 24, tone: "accent" },
        { label: "Ownership", value: 24, tone: "good" },
        { label: "Quality", value: 22, tone: "good" },
        { label: "Momentum", value: 12, tone: "accent" },
        { label: "Growth & Health (9% each)", value: 18, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Tracking Quarter-on-Quarter Flows",
        paragraphs: [
          "Every Indiscreener company page includes a 100% stacked ownership bar and multi-quarter FII/DII/Promoter trend chart.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Inspect SBIN Shareholding →",
        href: "/company/SBIN#shareholding",
      },
    ],
  },
  {
    slug: "sma-50-200-and-rsi-momentum",
    title:
      "Technical Context for Fundamental Analysts: SMA 50/200, RSI 14 & Classic Pivots",
    category: "Technicals",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Using moving averages and RSI as timing and trend-health context rather than standalone buy/sell signals.",
    keyTakeaways: [
      "Price above SMA 50 & SMA 200 confirms primary uptrend alignment.",
      "RSI 14 between 45–68 reflects healthy momentum without extreme overbought stretch.",
    ],
    chartData: {
      title: "RSI 14 Regime Bands",
      unit: "RSI",
      bars: [
        { label: "Overbought Zone (> 70)", value: 78, tone: "warn" },
        { label: "Healthy Bullish Momentum (45–68)", value: 60, tone: "good" },
        { label: "Neutral Consolidation (40–50)", value: 45, tone: "accent" },
        { label: "Oversold Territory (< 30)", value: 25, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Combining Fundamentals with Trend",
        paragraphs: [
          "Even strong compounders experience multi-month consolidations; checking SMA 200 distance prevents chasing parabolic spikes.",
        ],
      },
    ],
    ctaLinks: [
      { label: "View SBIN Technicals →", href: "/company/SBIN#technicals" },
    ],
  },
  {
    slug: "dividend-yield-vs-payout-sustainability",
    title: "Dividend Yield Traps vs. Sustainable Cash-Flow Compounders",
    category: "Valuation",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "How to distinguish genuine cash-rich dividend payers from companies paying out more than they earn in free cash flow.",
    keyTakeaways: [
      "Check Dividend Payout % against CFO/PAT and Debt-to-Equity.",
      "Consistent 2%–5% yields backed by <60% payout leave room for reinvestment.",
    ],
    chartData: {
      title: "Dividend Sustainability Spectrum",
      unit: "% Payout",
      bars: [
        {
          label: "Healthy Reinvesting Payer (20–45%)",
          value: 35,
          tone: "good",
        },
        { label: "Mature Cash Cow (50–75%)", value: 65, tone: "accent" },
        { label: "Stretched Payout (> 95%)", value: 98, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Yield Comes From Earnings + Price",
        paragraphs: [
          "A sudden spike in dividend yield often reflects a falling stock price before a dividend cut; verify TTM EPS coverage first.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Inspect VEDL Dividend Profile →", href: "/company/VEDL" },
    ],
  },
  {
    slug: "roce-vs-roe-capital-allocation",
    title:
      "ROCE vs. ROE: Why Pre-Tax Capital Efficiency Exposes Debt-Boosted Returns",
    category: "Valuation",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "How comparing ROCE against ROE quickly reveals whether high shareholder returns come from operations or heavy borrowing.",
    keyTakeaways: [
      "ROCE measures return on both equity and debt capital.",
      "In debt-free businesses, ROCE typically exceeds ROE due to pre-tax vs. post-tax basis.",
    ],
    chartData: {
      title: "Live Universe Quality Counts",
      unit: "Companies",
      bars: [
        { label: "ROE > 15%", value: 1048, tone: "good" },
        { label: "Operating Margin > 15%", value: 949, tone: "accent" },
        { label: "ROCE > 15%", value: 669, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Capital Allocation Discipline",
        paragraphs: [
          "Businesses sustaining ROCE > 18% with Debt/Equity < 0.2 self-fund growth without diluting equity holders.",
        ],
      },
    ],
    ctaLinks: [{ label: "Magic Formula (Greenblatt) →", href: "/screens/1" }],
  },
  {
    slug: "bulk-block-deals-and-insider-trades",
    title:
      "Interpreting Bulk Deals, Block Deals & SEBI SAST Insider Disclosures",
    category: "Platform Guides",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "How to read daily exchange bulk/block deal prints on /markets without overreacting to intraday arbitrage.",
    keyTakeaways: [
      "Separate high-frequency prop-desk churn (matched buy & sell same day) from directional institutional blocks.",
      "Track net delivery % alongside bulk deals.",
    ],
    chartData: {
      title: "Evaluating Bulk Deal Signal Quality",
      unit: "Signal Score",
      bars: [
        { label: "Long-Only Fund Open-Market Buy", value: 90, tone: "good" },
        { label: "Promoter Open-Market Purchase", value: 85, tone: "good" },
        { label: "PE/VC Partial Exit via Block", value: 50, tone: "accent" },
        { label: "Intraday Quant Churn (Buy=Sell)", value: 15, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Filtering Noise on /markets",
        paragraphs: [
          "Use the Buy/Sell side filters and company search on /markets to isolate genuine institutional blocks.",
        ],
      },
    ],
    ctaLinks: [{ label: "Open Markets & Bulk Deals →", href: "/markets" }],
  },
  {
    slug: "working-capital-and-cash-conversion-cycle",
    title:
      "Working Capital & Cash Conversion Cycle: Why Growth Can Starve Cash",
    category: "Forensics",
    readTime: "5 min read",
    publishedAt: "2026-12-07",
    summary:
      "How Debtor Days + Inventory Days − Payable Days dictates whether 25% revenue growth generates cash or forces borrowing.",
    keyTakeaways: [
      "Negative or short Cash Conversion Cycles act as interest-free supplier funding.",
      "Rising Debtor Days faster than Sales signals channel stuffing or collection stress.",
    ],
    chartData: {
      title: "Cash Conversion Cycle Benchmarks (Days)",
      unit: "Days",
      bars: [
        { label: "Negative CCC (QSR / Cash Retail)", value: 10, tone: "good" },
        {
          label: "Tight Manufacturing (45–65 Days)",
          value: 55,
          tone: "accent",
        },
        {
          label: "Stretched EPC / Working Cap (>140 Days)",
          value: 150,
          tone: "bad",
        },
      ],
    },
    sections: [
      {
        heading: "1. Watch Balance Sheet Alongside P&L",
        paragraphs: [
          "Always inspect Other Assets (receivables/inventory) growth relative to Sales growth in the Balance Sheet table.",
        ],
      },
    ],
    ctaLinks: [{ label: "Explore Formula Screener →", href: "/screens" }],
  },
  {
    slug: "comparing-peers-and-sector-medians",
    title: "Relative Valuation Done Right: Peer Medians vs. Absolute Multiples",
    category: "Platform Guides",
    readTime: "4 min read",
    publishedAt: "2026-12-07",
    summary:
      "Why a 22x P/E can be expensive in Energy & Power (median 18.4x) yet discounted in Healthcare & Pharma (median 34.0x).",
    keyTakeaways: [
      "Always compare a stock’s P/E, P/B, and ROE against its canonical sector median first.",
      "Use /compare for 2–4 direct peers side-by-side with Best/Worst highlights.",
    ],
    chartData: {
      title: "Cross-Sector Median P/E Comparison (Live DB)",
      unit: "x P/E",
      bars: [
        { label: "Healthcare & Pharma", value: 34.0, tone: "warn" },
        { label: "Information Technology", value: 28.0, tone: "accent" },
        { label: "Consumer & Retail", value: 21.9, tone: "accent" },
        { label: "Energy & Power", value: 18.4, tone: "good" },
        { label: "Financial Services", value: 13.8, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Context Beats Raw Numbers",
        paragraphs: [
          "Indiscreener computes outlier-filtered PERCENTILE_CONT(0.5) medians across all 13 canonical sectors so single distressed names never skew your benchmark.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open Sectoral Heatmap →", href: "/sectors" },
      {
        label: "Open Side-by-Side Compare →",
        href: "/compare?symbols=SBIN,HDFCBANK,ICICIBANK",
      },
    ],
  },
  {
    slug: "it-services-margin-and-ai-deal-cycles",
    title:
      "Indian IT Services: Operating Margins, Attrition, and AI Deal Ramp-Ups",
    category: "Sector Playbooks",
    readTime: "6 min read",
    publishedAt: "2026-12-08",
    summary:
      "How utilization, offshore mix, and GenAI pilot conversions drive 20%–25% EBIT margins across Tier-1 Indian IT exporters.",
    keyTakeaways: [
      "Large-cap IT firms sustain 20%–25% OPM with near-zero net debt and 85%+ FCF/PAT conversion.",
      "Track Total Contract Value (TCV) alongside 5Y Sales CAGR to spot demand inflection early.",
    ],
    chartData: {
      title: "Typical Indian IT Operating Margin Bands (%)",
      unit: "% OPM",
      bars: [
        {
          label: "Tier-1 Bellwether (TCS / Infosys)",
          value: 24.5,
          tone: "good",
        },
        { label: "Mid-Cap ER&D / Digital", value: 18.8, tone: "accent" },
        { label: "Legacy Turnaround Vendors", value: 11.4, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Margin Levers Beyond Headcount",
        paragraphs: [
          "Subcontractor optimization, pyramid flattening, and fixed-price AI productivity gains separate Tier-1 compounders from commodity staffing vendors.",
        ],
      },
      {
        heading: "2. Capital Allocation & Buybacks",
        paragraphs: [
          "Consistent 70%–90% payout ratios via dividends and buybacks support high ROE (>28%) even during muted US BFSI spend cycles.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Compare IT Leaders →",
        href: "/compare?symbols=TCS,INFY,HCLTECH,WIPRO",
      },
      { label: "Explore IT Sector →", href: "/sectors/information-technology" },
    ],
  },
  {
    slug: "indian-pharma-usfda-and-chronic-mix",
    title:
      "Indian Pharma Playbook: USFDA Inspection Risk vs. Domestic Chronic Brands",
    category: "Sector Playbooks",
    readTime: "6 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why branded chronic therapies in India command higher valuations than pure US generics exporters.",
    keyTakeaways: [
      "Domestic chronic portfolios (cardiac, diabetes, CNS) deliver 12%–15% steady compounding with sticky prescriber moats.",
      "Specialty US molecules and complex injectables cushion generic price erosion.",
    ],
    chartData: {
      title: "Pharma Business Model EBITDA Margin & Multiple Profile",
      unit: "% EBITDA",
      bars: [
        { label: "Specialty + Domestic Chronic", value: 27.5, tone: "good" },
        { label: "Diversified Generics + API", value: 21.0, tone: "accent" },
        { label: "Commodity API Exporters", value: 13.5, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Reading R&D Intensity & Gross Margins",
        paragraphs: [
          "R&D spend at 6%–8% of sales builds future ANDA pipelines; monitor capitalized vs. expensed R&D in XBRL notes.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Healthcare & Pharma Study →",
        href: "/sectors/healthcare-and-pharma",
      },
    ],
  },
  {
    slug: "auto-ev-transition-and-capex-intensity",
    title:
      "Automobiles & Ancillaries: EV Capex Intensity, Mix Shift & Operating Leverage",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Evaluating SUV premiumization, EV battery capex, and asset turnover across Indian OEMs and component leaders.",
    keyTakeaways: [
      "Higher SUV and 2W-premium mix expands realization per vehicle faster than unit volume.",
      "Watch CWIP and Fixed Asset Turnover to ensure EV capex earns >18% incremental ROCE.",
    ],
    chartData: {
      title: "Auto Segment ROCE Spread (Illustrative)",
      unit: "% ROCE",
      bars: [
        { label: "2W & Premium OEM Leaders", value: 28.0, tone: "good" },
        { label: "Passenger Vehicle Leaders", value: 21.5, tone: "good" },
        { label: "Heavy EV Capex Challengers", value: 11.0, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Commodity Pass-Through & Margin Resilience",
        paragraphs: [
          "Steel and aluminum lag effects typically normalize over 1–2 quarters; focus on structural EBITDA per vehicle.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open Automobile Sector →", href: "/sectors/automobile" },
    ],
  },
  {
    slug: "power-and-renewables-regulated-roe",
    title:
      "Power Utilities & Renewables: Regulated ROE vs. Merchant Capacity Risk",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "How CERC regulated equity returns create predictable cash flows while debt-funded merchant projects carry spread risk.",
    keyTakeaways: [
      "Regulated utilities earn 15.5% assured ROE on approved equity once plants achieve COD.",
      "Check Net Debt / EBITDA and interest coverage before chasing high-growth renewable developers.",
    ],
    chartData: {
      title: "Utility Leverage vs. Cash Flow Visibility",
      unit: "% ROE",
      bars: [
        {
          label: "Regulated Transmission & Thermal",
          value: 15.8,
          tone: "good",
        },
        { label: "Hybrid Solar + Wind PPA", value: 13.5, tone: "accent" },
        { label: "Merchant Power Exposure", value: 9.2, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Tracking CWIP Commissioning",
        paragraphs: [
          "Every gigawatt moving from CWIP to Gross Block generates regulated earnings and cash flow.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Energy & Power Study →",
        href: "/sectors/energy-and-power",
      },
    ],
  },
  {
    slug: "fmcg-rural-volume-and-gross-margins",
    title:
      "FMCG & Consumer Staples: Volume Growth, Gross Margin Cycles & Ad Spend",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why sustainable FMCG compounding requires underlying tonnage volume growth, not just price hikes.",
    keyTakeaways: [
      "Negative working capital cycles allow top FMCG leaders to post >40% ROCE.",
      "Watch palm oil and crude input deflation: winners reinvest part of gross margin expansion into A&P.",
    ],
    chartData: {
      title: "FMCG ROCE & Working Capital Advantage",
      unit: "% ROCE",
      bars: [
        { label: "Category-Leading Staples", value: 44.0, tone: "good" },
        { label: "Urban Discretionary & QSR", value: 24.5, tone: "accent" },
        { label: "Regional Commoditized Foods", value: 12.0, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Separating Price from Volume",
        paragraphs: [
          "When raw material costs fall, price cuts can mask healthy volume recover, ead management commentary alongside revenue growth.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Consumer & Retail Study →",
        href: "/sectors/consumer-and-retail",
      },
    ],
  },
  {
    slug: "chemicals-china-plus-one-capex",
    title:
      "Specialty Chemicals: China+1 Capex, Capacity Utilization & Margin Normalization",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "How to distinguish structural custom-synthesis (CDMO) moats from cyclical agrochemical destocking.",
    keyTakeaways: [
      "Contract manufacturing with multi-year take-or-pay clauses resists Chinese dumping.",
      "Monitor Gross Block turns and Inventory Days during global destocking cycles.",
    ],
    chartData: {
      title: "Chemical Sub-Segment Margin Stability",
      unit: "% OPM",
      bars: [
        {
          label: "Custom Synthesis / Fluorochemicals",
          value: 23.0,
          tone: "good",
        },
        { label: "Specialty Intermediates", value: 16.5, tone: "accent" },
        { label: "Basic Bulk Chemicals", value: 9.8, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Capex Payback Discipline",
        paragraphs: [
          "Check if 3-year cumulative CFO covers at least 70% of growth capex without equity dilution.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Chemicals & Materials Study →",
        href: "/sectors/chemicals-and-materials",
      },
    ],
  },
  {
    slug: "detecting-channel-stuffing-via-receivables",
    title:
      "Forensic Red Flag: Detecting Channel Stuffing via Receivable Days (DSRI)",
    category: "Forensics",
    readTime: "6 min read",
    publishedAt: "2026-12-08",
    summary:
      "How Days Sales Outstanding spikes in Q4 reveal aggressive revenue recognition before cash collection stalls.",
    keyTakeaways: [
      "If Trade Receivables grow >2x faster than Sales for two consecutive years, investigate credit terms.",
      "Beneish DSRI > 1.03 is an early quantitative warning flag.",
    ],
    chartData: {
      title: "Receivable Days Divergence Profile",
      unit: "Days",
      bars: [
        { label: "Healthy B2B Collections", value: 48, tone: "good" },
        { label: "Moderate Credit Extension", value: 78, tone: "warn" },
        { label: "Channel Stuffing Risk (>120d)", value: 135, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Cross-Check CFO / EBITDA",
        paragraphs: [
          "Real sales convert to cash; falling CFO/EBITDA alongside rising DSRI demands caution.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Inspect Forensic Scores →", href: "/company/TCS#forensics" },
    ],
  },
  {
    slug: "cwip-to-gross-block-expansion-traps",
    title:
      "CWIP-to-Gross-Block Traps: Spotting Stalled Projects & Capitalized Expenses",
    category: "Forensics",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why Capital Work-in-Progress (CWIP) sitting uncommissioned for years often signals cost overruns or disguised opex.",
    keyTakeaways: [
      "Healthy expansion projects convert CWIP into revenue-generating Gross Block within 12–24 months.",
      "Capitalizing interest and employee costs into CWIP artificially inflates current-year EBITDA.",
    ],
    chartData: {
      title: "CWIP as % of Gross Block Risk Bands",
      unit: "% CWIP/GB",
      bars: [
        {
          label: "Maintenance / Steady Growth (<15%)",
          value: 12,
          tone: "good",
        },
        {
          label: "Active Brownfield Cycle (15%–35%)",
          value: 28,
          tone: "accent",
        },
        { label: "Stalled / Overrun Risk (>50%)", value: 58, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Auditing Fixed Asset Schedules",
        paragraphs: [
          "Compare CWIP additions against Depreciation and Asset Turnover in the Balance Sheet tab.",
        ],
      },
    ],
    ctaLinks: [{ label: "Open Screener →", href: "/screens" }],
  },
  {
    slug: "contingent-liabilities-and-related-parties",
    title:
      "Off-Balance-Sheet Risk: Contingent Liabilities & Related-Party Transactions",
    category: "Forensics",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why bank guarantees, tax disputes, and promoter entity loans must be deducted from headline net worth.",
    keyTakeaways: [
      "Contingent liabilities exceeding 25% of Net Worth merit deep note-to-accounts scrutiny.",
      "Loans & advances to related parties with zero interest signal governance leakage.",
    ],
    chartData: {
      title: "Governance Risk Thresholds (% of Net Worth)",
      unit: "% Net Worth",
      bars: [
        { label: "Normal Commercial Guarantees", value: 8, tone: "good" },
        { label: "Elevated Tax/Litigation Exposure", value: 28, tone: "warn" },
        { label: "Severe Off-Balance-Sheet Risk", value: 62, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Governance Checklist",
        paragraphs: [
          "Always inspect Promoter Pledge trends and Auditor Qualifications alongside reported ROE.",
        ],
      },
    ],
    ctaLinks: [{ label: "View Methodology →", href: "/methodology" }],
  },
  {
    slug: "ev-ebitda-vs-pe-on-industrials",
    title: "EV/EBITDA vs. P/E on Capital-Intensive Industrials & Metals",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why P/E misleads on leveraged or high-depreciation cyclical businesse, nd how EV/EBITDA normalizes capital structure.",
    keyTakeaways: [
      "Enterprise Value accounts for Net Debt, preventing cheap-looking P/E traps on heavily indebted firms.",
      "Compare EV/EBITDA at mid-cycle margins rather than peak commodity cycles.",
    ],
    chartData: {
      title: "Mid-Cycle EV/EBITDA Benchmarks",
      unit: "x EV/EBITDA",
      bars: [
        { label: "Metals & Mining (Mid-Cycle)", value: 6.5, tone: "good" },
        { label: "Infrastructure & EPC", value: 11.0, tone: "accent" },
        { label: "Precision Capital Goods", value: 24.0, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Avoiding Peak-Margin Value Traps",
        paragraphs: [
          "Cyclicals look cheapest on trailing P/E right at earnings peaks when EV/EBITDA on normalized margins is actually expensive.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open Metals & Mining →", href: "/sectors/metals-and-mining" },
    ],
  },
  {
    slug: "peg-ratio-pitfalls-in-cyclicals",
    title:
      "PEG Ratio Pitfalls: When High Short-Term Profit Growth Distorts Valuation",
    category: "Valuation",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why dividing P/E by a 1-year rebound EPS growth rate makes cyclical turnarounds look artificially cheap.",
    keyTakeaways: [
      "Use 5-year Sales & Profit CAGR (not 1Y rebound growth) for sustainable PEG benchmarking.",
      "Pair PEG < 1.2 with ROCE > 18% to filter out capital-destructive growth.",
    ],
    chartData: {
      title: "Sustainable Compounder PEG Zones",
      unit: "PEG Ratio",
      bars: [
        { label: "GARP Compounder (< 1.2x)", value: 1.0, tone: "good" },
        {
          label: "Fairly Priced Quality (1.2x–1.8x)",
          value: 1.5,
          tone: "accent",
        },
        { label: "Richly Valued (> 2.5x)", value: 2.8, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Top-Line Anchoring",
        paragraphs: [
          "Profit cannot outgrow revenue indefinitely; confirm 5Y Sales CAGR supports PAT CAGR.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Run Growth Compounders Screen →", href: "/screens/2" },
    ],
  },
  {
    slug: "dividend-yield-traps-vs-payout-sustainability",
    title: "Dividend Yield Traps vs. Sustainable Cash Return Compounders",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Separating genuine cash-cow PSU/IT dividend payers from structurally declining businesses paying out borrowed cash.",
    keyTakeaways: [
      "Verify Free Cash Flow covers dividends by at least 1.3x over a 3-year window.",
      "Check Debt-to-Equity < 0.5 and stable OPM before buying high-yield stocks.",
    ],
    chartData: {
      title: "Dividend Sustainability Matrix (FCF Coverage)",
      unit: "x FCF/Div",
      bars: [
        { label: "Fortress Cash Generators", value: 2.1, tone: "good" },
        { label: "Adequate Coverage", value: 1.2, tone: "accent" },
        { label: "Debt-Funded Payout Trap", value: 0.6, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Yield + Growth Beats Yield Alone",
        paragraphs: [
          "A 2%–3% yield growing dividends at 12% annually compounds far better than a stagnant 7% yield.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open Undervalued Dividend Stars →", href: "/screens/4" },
    ],
  },
  {
    slug: "roic-vs-wacc-spread-analysis",
    title: "ROIC vs. WACC Spread: The True Engine of Intrinsic Value Creation",
    category: "Valuation",
    readTime: "6 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why revenue growth only creates shareholder wealth when Return on Invested Capital exceeds Cost of Capital.",
    keyTakeaways: [
      "Growth with ROIC < 12% destroys economic value and forces repeated equity dilution.",
      "Use Indiscreener’s Interactive Reverse DCF to test WACC sensitivity.",
    ],
    chartData: {
      title: "Economic Spread (ROCE minus 11.5% WACC)",
      unit: "% Spread",
      bars: [
        { label: "Wide-Moat Compounder (28% ROCE)", value: 16.5, tone: "good" },
        { label: "Marginal Earner (13% ROCE)", value: 1.5, tone: "warn" },
        { label: "Value Destroyer (7% ROCE)", value: -4.5, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Reinvestment Runway Matters",
        paragraphs: [
          "High ROIC paired with high reinvestment rate is the hallmark of multi-bagger compounding.",
        ],
      },
    ],
    ctaLinks: [{ label: "Test Reverse DCF →", href: "/company/TCS#forensics" }],
  },
  {
    slug: "200-dma-regime-filters-and-trend-health",
    title: "Using the 200-DMA Regime Filter to Avoid Value Traps",
    category: "Technicals",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Combining fundamental value screens with a simple 200-day moving average check to avoid catching falling knives.",
    keyTakeaways: [
      "Price above rising 200-DMA indicates institutional accumulation rather than distribution.",
      "Toggle SMA 50 and SMA 200 directly on Indiscreener’s TradingView price chart.",
    ],
    chartData: {
      title: "Trend Confirmation Signal Breakdown",
      unit: "Score",
      bars: [
        { label: "Price > SMA 50 > SMA 200", value: 90, tone: "good" },
        { label: "Consolidation Near SMA 200", value: 55, tone: "accent" },
        { label: "Below Falling SMA 200", value: 20, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Aligning Price & Fundamentals",
        paragraphs: [
          "Wait for earnings momentum and technical trend stabilization to align.",
        ],
      },
    ],
    ctaLinks: [{ label: "Open Interactive Chart →", href: "/company/SBIN" }],
  },
  {
    slug: "rsi-14-divergence-and-momentum-zones",
    title: "Reading RSI 14 Oversold Bounces vs. Structural Breakdowns",
    category: "Technicals",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why RSI 14 below 30 in an uptrend differs fundamentally from prolonged oversold readings in a downtrend.",
    keyTakeaways: [
      "RSI 40–50 often acts as support in strong bull trends.",
      "Enable the new RSI 14 overlay on any Company Price Chart.",
    ],
    chartData: {
      title: "RSI 14 Momentum Zones",
      unit: "RSI",
      bars: [
        { label: "Bullish Momentum Zone", value: 65, tone: "good" },
        { label: "Neutral Pullback Zone", value: 45, tone: "accent" },
        { label: "Deeply Oversold (<30)", value: 26, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Never Trade RSI in Isolation",
        paragraphs: [
          "Always pair RSI divergence with Classic Pivot support levels (S1–S3) and volume confirmation.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Inspect SBIN Technicals →", href: "/company/SBIN#technicals" },
    ],
  },
  {
    slug: "delivery-percentage-spikes-and-accumulation",
    title:
      "Delivery Percentage & Bulk Deals: Tracking Institutional Footprints",
    category: "Technicals",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "How high NSE delivery % combined with bulk/block deal disclosures reveals long-term institutional positioning.",
    keyTakeaways: [
      "Delivery % > 55% on rising volume signals genuine institutional buying rather than intraday churn.",
      "Cross-reference Bulk Deals in /markets with quarterly FII/DII shareholding changes.",
    ],
    chartData: {
      title: "NSE Delivery % Conviction Bands",
      unit: "% Delivery",
      bars: [
        { label: "High Institutional Delivery", value: 64, tone: "good" },
        { label: "Balanced Mixed Flow", value: 42, tone: "accent" },
        { label: "Speculative Intraday Churn", value: 18, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Filtering Noise in Small Caps",
        paragraphs: [
          "Delivery volume spikes on clean breakouts carry higher follow-through odds.",
        ],
      },
    ],
    ctaLinks: [{ label: "View Live Bulk Deals →", href: "/markets" }],
  },
  {
    slug: "infrastructure-epc-order-book-to-bill",
    title:
      "Infrastructure & EPC: Order Book-to-Bill Ratios & Working Capital Discipline",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why a 3x Book-to-Bill ratio only creates value when execution converts into positive operating cash flow.",
    keyTakeaways: [
      "Optimal Book-to-Bill sits at 2.5x–4.0x trailing revenue for 2–3 years of visibility.",
      "Watch Net Working Capital Days and Debt-to-Equity on government-heavy EPC contractors.",
    ],
    chartData: {
      title: "EPC Order Visibility vs. Cash Conversion",
      unit: "x Book/Bill",
      bars: [
        { label: "Disciplined Tier-1 EPC", value: 3.2, tone: "good" },
        { label: "Aggressive Leveraged Bidder", value: 4.8, tone: "warn" },
        { label: "Slowing Order Pipeline", value: 1.4, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Margin Quality Matters",
        paragraphs: [
          "Fixed-price legacy contracts carry commodity inflation risk; favor escalation-clause backlogs.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Infra & Capital Goods →",
        href: "/sectors/infrastructure-and-capital-goods",
      },
    ],
  },
  {
    slug: "telecom-arpu-and-5g-capex-harvest",
    title:
      "Media & Telecom: ARPU Expansion, Spectrum Debt & Free Cash Flow Inflection",
    category: "Sector Playbooks",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "How tariff hikes flow almost 70% straight to EBITDA once 5G peak capex rolls off.",
    keyTakeaways: [
      "Consolidated 3-player market structure supports steady ARPU compounding.",
      "Track Capex-to-Sales decline as the catalyst for deleveraging and ROE expansion.",
    ],
    chartData: {
      title: "Incremental Margin Flow-Through on Tariff Hikes",
      unit: "% Margin",
      bars: [
        { label: "Tariff Hike EBITDA Flow-Through", value: 68, tone: "good" },
        { label: "Blended Telecom EBITDA Margin", value: 48, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Deleveraging Trajectory",
        paragraphs: [
          "Watch Interest Coverage improvements quarter-over-quarter in XBRL filings.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Media & Telecom Study →",
        href: "/sectors/media-and-telecom",
      },
    ],
  },
  {
    slug: "logistics-and-dedicated-freight-corridors",
    title:
      "Logistics & Shipping: Multimodal Efficiency & Asset-Light vs. Fleet Models",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Comparing ROCE profiles of asset-light express logistics vs. port/rail terminal operators.",
    keyTakeaways: [
      "Port and rail terminal concessions enjoy 50%+ EBITDA margins and high barriers to entry.",
      "Asset-light 3PL players generate >25% ROCE with minimal capex.",
    ],
    chartData: {
      title: "Logistics Business Model ROCE Comparison",
      unit: "% ROCE",
      bars: [
        { label: "Asset-Light Express & 3PL", value: 26.0, tone: "good" },
        { label: "Port & Container Terminals", value: 18.5, tone: "accent" },
        { label: "Unorganized Trucking", value: 9.5, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Formalization Tailwinds",
        paragraphs: [
          "GST e-way bills and Dedicated Freight Corridors shift share toward organized national operators.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Logistics & Shipping →",
        href: "/sectors/logistics-and-shipping",
      },
    ],
  },
  {
    slug: "textiles-and-apparel-fta-export-cycle",
    title:
      "Textiles & Apparel: Cotton Spreads, Garmenting Value-Add & Export Cycles",
    category: "Sector Playbooks",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why integrated home-textile and garment exporters command higher margins than pure yarn spinners.",
    keyTakeaways: [
      "Yarn spinning suffers sharp inventory gains/losses; value-added garmenting stabilizes OPM at 14%–18%.",
      "Watch US/EU retailer inventory restocking cycles.",
    ],
    chartData: {
      title: "Textile Value Chain OPM Comparison",
      unit: "% OPM",
      bars: [
        {
          label: "Integrated Home Textiles & Apparel",
          value: 17.5,
          tone: "good",
        },
        { label: "Fabric Processing", value: 13.0, tone: "accent" },
        { label: "Pure Cotton Yarn Spinning", value: 8.5, tone: "warn" },
      ],
    },
    sections: [
      {
        heading: "1. Margin Protection",
        paragraphs: [
          "Favor players with direct global retail relationships and low leverage.",
        ],
      },
    ],
    ctaLinks: [
      {
        label: "Open Textiles & Apparel →",
        href: "/sectors/textiles-and-apparel",
      },
    ],
  },
  {
    slug: "how-to-build-custom-formula-screens",
    title:
      "Platform Guide: Building Multi-Factor Screens with Indiscreener AST Syntax",
    category: "Platform Guides",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Step-by-step guide to combining Quality, Growth, and Valuation filters in the Formula Screener IDE.",
    keyTakeaways: [
      "Combine Market Capitalization > 2000 AND ROCE > 18 AND Price to Earning < 25 for GARP lists.",
      "Share any screen via URL or save it for daily alert digests.",
    ],
    chartData: {
      title: "Universe Funneling Example (4,972 Equities)",
      unit: "Stocks",
      bars: [
        { label: "Full Universe", value: 4972, tone: "accent" },
        { label: "MCap > ₹1,000 Cr", value: 1180, tone: "accent" },
        { label: "ROCE > 18% & D/E < 0.5", value: 245, tone: "good" },
      ],
    },
    sections: [
      {
        heading: "1. Saving & Alerting",
        paragraphs: [
          "Enable alerts on saved screens to receive daily EOD match digests in your /account inbox.",
        ],
      },
    ],
    ctaLinks: [{ label: "Open Formula Screener →", href: "/screens" }],
  },
  {
    slug: "using-quant-api-keys-for-backtesting",
    title: "Platform Guide: Querying Indiscreener via Scoped Quant API Keys",
    category: "Platform Guides",
    readTime: "4 min read",
    publishedAt: "2026-12-08",
    summary:
      "Automate your fundamental screening and company ratio pulls using x-api-key authentication from /account.",
    keyTakeaways: [
      "Generate up to 5 scoped keys in /account under Developer & Quant API Keys.",
      "Pass x-api-key: indis_live_... to /api/v1/screener/run or /api/v1/companies/:symbol.",
    ],
    chartData: {
      title: "API Response Latency Targets (ms)",
      unit: "ms",
      bars: [
        { label: "Company Overview API", value: 65, tone: "good" },
        { label: "Formula Screener Query", value: 120, tone: "good" },
        { label: "Multi-Tab Excel Export", value: 380, tone: "accent" },
      ],
    },
    sections: [
      {
        heading: "1. Security & Key Rotation",
        paragraphs: [
          "Keys are SHA-256 hashed at rest and can be revoked instantaneously from /account.",
        ],
      },
    ],
    ctaLinks: [{ label: "Manage API Keys →", href: "/account" }],
  },
  {
    slug: "small-cap-liquidity-and-impact-cost",
    title:
      "Small-Cap Investing: Market Cap Filters, Float Liquidity & Impact Cost",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why a 10x P/E micro-cap with thin daily volume can trap institutional and retail capital alike.",
    keyTakeaways: [
      "Always check trailing 20-day average traded value before sizing small-cap positions.",
      "Use Market Capitalization > 500 filters to avoid illiquid micro-cap noise.",
    ],
    chartData: {
      title: "Estimated Slippage by Market Cap Tier",
      unit: "% Impact",
      bars: [
        { label: "Large Cap (>₹20k Cr)", value: 0.1, tone: "good" },
        { label: "Mid Cap (₹5k–20k Cr)", value: 0.35, tone: "accent" },
        { label: "Micro Cap (<₹500 Cr)", value: 2.4, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Quality Over Illiquidity Discount",
        paragraphs: [
          "Illiquidity is a risk, not a free lunc, emand higher ROE and cleaner governance in small caps.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Filter by Cap Tier →", href: "/companies?capTier=mid" },
    ],
  },
  {
    slug: "promoter-shareholding-and-fii-dii-flows",
    title:
      "Ownership Signals: Promoter Creeping Acquisition vs. FII/DII Rotation",
    category: "Forensics",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Interpreting quarterly NSE shareholding pattern shifts across Promoters, FIIs, DIIs, and Retail.",
    keyTakeaways: [
      "Rising DII + FII ownership alongside falling retail float often precedes sustained re-ratings.",
      "Sharp promoter stake sales without strategic rationale warrant scrutiny.",
    ],
    chartData: {
      title: "Typical Institutional Ownership Re-Rating Pattern",
      unit: "% Stake",
      bars: [
        { label: "Promoter Holding", value: 54, tone: "good" },
        { label: "FII + DII Combined", value: 32, tone: "accent" },
        {
          label: "Public / Retail Float",
          value: 14,
          tone: "neutral" as unknown as "accent",
        },
      ],
    },
    sections: [
      {
        heading: "1. Inspecting Shareholding Deltas",
        paragraphs: [
          "Indiscreener highlights quarter-over-quarter percentage-point deltas on every company’s Shareholding tab.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Inspect TCS Ownership →", href: "/company/TCS#shareholding" },
    ],
  },
  {
    slug: "dupont-three-factor-roe-mastery",
    title: "DuPont 3-Factor ROE Mastery: Margin vs. Asset Turns vs. Leverage",
    category: "Valuation",
    readTime: "5 min read",
    publishedAt: "2026-12-08",
    summary:
      "Why a 22% ROE driven by Asset Turnover is far safer than a 22% ROE juiced by 3x Financial Leverage.",
    keyTakeaways: [
      "ROE = Net Profit Margin × Asset Turnover × Equity Multiplier.",
      "Inspect the interactive DuPont breakdown inside Pro Deep Dive on any non-financial stock.",
    ],
    chartData: {
      title: "ROE Quality Comparison (Same 22% Headline ROE)",
      unit: "x Leverage",
      bars: [
        {
          label: "Asset-Light / High Margin Quality",
          value: 1.2,
          tone: "good",
        },
        { label: "Balanced Industrial", value: 1.8, tone: "accent" },
        { label: "Leverage-Driven Risk", value: 3.6, tone: "bad" },
      ],
    },
    sections: [
      {
        heading: "1. Decomposing Sustainability",
        paragraphs: [
          "Leverage-driven ROE collapses rapidly when interest rates rise or margins compress.",
        ],
      },
    ],
    ctaLinks: [
      { label: "Open DuPont Snapshot →", href: "/company/TCS#forensics" },
    ],
  },
];
