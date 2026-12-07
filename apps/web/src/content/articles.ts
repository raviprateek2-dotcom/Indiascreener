export interface ResearchArticle {
  slug: string;
  title: string;
  category: 'Sector Playbooks' | 'Forensics' | 'Valuation' | 'Platform Guides';
  readTime: string;
  publishedAt: string;
  summary: string;
  keyTakeaways: string[];
  sections: Array<{ heading: string; paragraphs: string[] }>;
  ctaLinks: Array<{ label: string; href: string }>;
}

export const RESEARCH_ARTICLES: ResearchArticle[] = [
  {
    slug: 'analyzing-indian-banks-pb-vs-roe',
    title: 'Analyzing Indian Banks & NBFCs: Why P/B vs. ROE Beats P/E and EV/EBITDA',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary:
      'Why standard corporate metrics like ROCE, Debt-to-Equity, and Operating Cash Flow are not meaningful for lenders—and what to check instead.',
    keyTakeaways: [
      'Deposits are a bank’s raw material, so Debt-to-Equity and EV/EBITDA distort lender balance sheets.',
      'Price-to-Book (P/B) anchored against sustainable ROE and Equity-to-Assets gives a cleaner valuation lens.',
      'Always inspect Net Margin × Asset Turnover × Leverage (DuPont) alongside shareholding stability.',
    ],
    sections: [
      {
        heading: '1. Why Non-Financial Ratios Break on Banks',
        paragraphs: [
          'For a manufacturing or IT services company, debt represents optional financial leverage and operating cash flow measures cash conversion. For a bank or NBFC, customer deposits and wholesale borrowings are the core funding base used to originate loans.',
          'Because deposits and loan growth dominate cash-flow statements, Indiscreener explicitly marks ROCE, Debt-to-Equity, and Altman Z-Score as Not Meaningful (n/m) on financial lenders and scores Financial Health using Equity-to-Assets, ROE, and Net Margin instead.',
        ],
      },
      {
        heading: '2. Pairing P/B with ROE and Capital Adequacy',
        paragraphs: [
          'A bank trading at 1.5x–2.5x Price-to-Book while compounding ROE at 15–18% sits in a fundamentally different tier from a low-P/B lender earning 7% ROE. Compare peers side-by-side on P/B, ROE, and Dividend Yield rather than P/E alone.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'Explore Financial Services Sector Study →', href: '/sectors/financial-services' },
      { label: 'Compare SBIN, HDFCBANK & ICICIBANK →', href: '/compare?symbols=SBIN,HDFCBANK,ICICIBANK' },
    ],
  },
  {
    slug: 'forensic-red-flags-beneish-cfo-pat',
    title: 'Forensic Accounting Checklist: Catching Earnings Quality Red Flags Early',
    category: 'Forensics',
    readTime: '6 min read',
    publishedAt: '2026-12-07',
    summary:
      'How to combine CFO-to-PAT cash conversion, Beneish M-Score, and promoter pledge trends before trusting headline profit growth.',
    keyTakeaways: [
      'Cumulative 5-year Operating Cash Flow / Net Profit below 0.8x flags aggressive working-capital or accrual build-up.',
      'Beneish M-Score above -2.22 warrants checking receivables growth, margin expansion, and depreciation policy.',
      'Piotroski F-Score (0–9) separates genuine balance-sheet turnarounds from value traps.',
    ],
    sections: [
      {
        heading: '1. Paper Profits vs. Cash Conversion',
        paragraphs: [
          'Accounting profit can rise for several quarters even while cash is trapped in uncollected receivables or swelling inventory. Checking 5-year cumulative CFO / PAT smooths single-year tax or working-capital timing swings.',
        ],
      },
      {
        heading: '2. Using Composite Signals Together',
        paragraphs: [
          'No single forensic ratio proves fraud or distress on its own. Treat Beneish M-Score, Altman Z-Score, and promoter pledging as triage signals that tell you which footnotes and cash-flow lines to inspect first.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'Run Piotroski High Quality Screen →', href: '/screens/3' },
      { label: 'Inspect Value Bargains Screen →', href: '/screens/7' },
    ],
  },
  {
    slug: 'dupont-roe-decomposition-guide',
    title: '3-Factor DuPont ROE Decomposition: Separating Margin Power from Leverage',
    category: 'Valuation',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary:
      'Two companies can both report 18% ROE—one via high margins and asset efficiency, the other via heavy leverage. DuPont makes the difference obvious.',
    keyTakeaways: [
      'Implied ROE = Net Profit Margin × Asset Turnover × Equity Multiplier (Leverage).',
      'Margin-led and turnover-led ROE compound more resiliently through rate cycles than leverage-led ROE.',
    ],
    sections: [
      {
        heading: '1. Breaking Down the Three Drivers',
        paragraphs: [
          'Net Margin measures pricing power and cost control; Asset Turnover measures how many rupees of revenue each rupee of assets generates; Leverage measures total assets per rupee of shareholder equity.',
          'On every Indiscreener company page, the DuPont Snapshot displays all three components side-by-side above the 6-year Operating Margin trajectory.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'View High Operating Margin Leaders →', href: '/screens/6' },
      { label: 'Open Sectoral Heatmap →', href: '/sectors' },
    ],
  },
  {
    slug: 'formula-screening-playbook',
    title: 'Formula Screening Playbook: Building Clean Multi-Factor Screens Across 4,900+ Stocks',
    category: 'Platform Guides',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary:
      'How to combine growth, return-on-capital, and balance-sheet filters in Indiscreener’s URL-first AST screener without over-fitting.',
    keyTakeaways: [
      'Always pair a profitability threshold (ROE > 15 or ROCE > 15) with a leverage guard (Debt to Equity < 0.5).',
      'Use 3yr/5yr Sales and Profit growth filters (Sales growth 5yrs > 15) to avoid one-off cyclical spikes.',
      'Share or bookmark any screen directly via its ?formula= URL.',
    ],
    sections: [
      {
        heading: '1. Start Broad, Then Tighten',
        paragraphs: [
          'Start with 2–3 core rules (for example: Market Capitalization > 5000 AND ROCE > 15 AND Debt to Equity < 0.5) to inspect the sector mix before adding valuation caps.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'Open Formula Stock Screener →', href: '/screens' },
      { label: 'Run High Growth Compounders →', href: '/screens/2' },
    ],
  },
];
