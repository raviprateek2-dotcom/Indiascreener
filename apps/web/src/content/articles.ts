export interface ArticleChartBar {
  label: string;
  value: number;
  tone?: 'good' | 'warn' | 'bad' | 'accent';
}

export interface ResearchArticle {
  slug: string;
  title: string;
  category: 'Sector Playbooks' | 'Forensics' | 'Valuation' | 'Technicals' | 'Platform Guides' | 'Daily Market Mood';
  mood?: string | null;
  readTime: string;
  publishedAt: string;
  summary: string;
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
    slug: 'analyzing-indian-banks-pb-vs-roe',
    title: 'Analyzing Indian Banks & NBFCs: Why P/B vs. ROE Beats P/E and EV/EBITDA',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'Why standard corporate metrics like ROCE and Debt-to-Equity distort lenders—and how to benchmark banks using P/B, ROE, and Equity-to-Assets.',
    keyTakeaways: [
      'Customer deposits are raw material for banks, making Debt-to-Equity and EV/EBITDA not meaningful.',
      'High-ROE banks (>15%) historically command higher Price-to-Book multiples than low-ROE peers.',
      'Indiscreener evaluates bank Financial Health via Equity-to-Assets, ROE, and Net Margin.',
    ],
    chartData: {
      title: 'Typical Indian Lender P/B vs. ROE Tiers (Illustrative Benchmark)',
      unit: '% ROE',
      bars: [
        { label: 'Tier-1 Private Banks (2.5x–3.2x P/B)', value: 16.5, tone: 'good' },
        { label: 'Large PSU Leaders (1.4x–2.4x P/B)', value: 15.8, tone: 'good' },
        { label: 'Mid-Tier Regional Banks (0.9x–1.3x P/B)', value: 10.5, tone: 'accent' },
        { label: 'Restructuring Lenders (<0.8x P/B)', value: 5.2, tone: 'warn' },
      ],
    },
    sections: [
      {
        heading: '1. Why Non-Financial Ratios Break on Banks',
        paragraphs: [
          'Customer deposits and wholesale borrowings fund loan books, so operating cash flow swings with credit demand rather than earnings quality. Indiscreener explicitly marks ROCE, Debt-to-Equity, and Altman Z-Score as Not Meaningful (n/m) on financial lenders.',
        ],
      },
      {
        heading: '2. Benchmarking P/B Against Sustainable ROE',
        paragraphs: [
          'Compare peers side-by-side on Price-to-Book, ROE, and Dividend Yield rather than P/E alone. A lender compounding ROE above 15% with 7%+ Equity-to-Assets creates book-value compounding every year.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'Financial Services Sector Study →', href: '/sectors/financial-services' },
      { label: 'Compare SBIN, HDFCBANK & ICICIBANK →', href: '/compare?symbols=SBIN,HDFCBANK,ICICIBANK' },
    ],
  },
  {
    slug: 'forensic-red-flags-beneish-cfo-pat',
    title: 'Forensic Accounting Checklist: Catching Earnings Quality Red Flags Early',
    category: 'Forensics',
    readTime: '6 min read',
    publishedAt: '2026-12-07',
    summary: 'Combine 5-year CFO/PAT cash conversion, Beneish M-Score, and promoter pledge checks before trusting headline profit growth.',
    keyTakeaways: [
      'Cumulative 5Y Operating Cash Flow / Net Profit below 0.8x signals aggressive working-capital build-up.',
      'Beneish M-Score above -2.22 flags potential accrual manipulation for deeper footnote review.',
      'Piotroski F-Score (0–9) separates genuine balance-sheet turnarounds from value traps.',
    ],
    chartData: {
      title: 'Forensic Quality Thresholds (Target Reference)',
      unit: 'Score / Ratio',
      bars: [
        { label: 'Healthy CFO / PAT (5Y >= 0.80x)', value: 95, tone: 'good' },
        { label: 'Piotroski High Quality (7–9 / 9)', value: 85, tone: 'good' },
        { label: 'Beneish Safe Zone (< -2.22)', value: 78, tone: 'accent' },
        { label: 'Accrual Warning (CFO/PAT < 0.50x)', value: 35, tone: 'bad' },
      ],
    },
    sections: [
      {
        heading: '1. Paper Profits vs. Cash Conversion',
        paragraphs: [
          'Accounting profit can rise for quarters while cash stays locked in receivables or inventory. Checking 5-year cumulative CFO / PAT smooths single-year tax and working-capital swings.',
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
    summary: 'Two companies can both report 18% ROE—one via high margins and asset turnover, the other via debt. DuPont exposes the difference.',
    keyTakeaways: [
      'Implied ROE = Net Profit Margin × Asset Turnover × Equity Multiplier (Leverage).',
      'Margin-led and turnover-led ROE compound more resiliently through interest-rate cycles.',
    ],
    chartData: {
      title: 'How Different Sectors Reach ~18% ROE',
      unit: '% Net Margin',
      bars: [
        { label: 'IT Services (High Margin, ~1.1x Leverage)', value: 21.0, tone: 'good' },
        { label: 'FMCG / Consumer (High Turnover, ~1.5x Lev)', value: 14.5, tone: 'good' },
        { label: 'Capital Goods (Balanced, ~2.2x Lev)', value: 9.5, tone: 'accent' },
        { label: 'PSU/Private Banks (~12x–14x Deposit Lev)', value: 18.0, tone: 'accent' },
      ],
    },
    sections: [
      {
        heading: '1. Breaking Down the Three Drivers',
        paragraphs: [
          'Net Margin measures pricing power; Asset Turnover measures capital efficiency; Leverage measures balance-sheet gearing. Every Indiscreener company page displays this 3-factor equation above the 6-year Operating Margin chart.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'High Operating Margin Leaders →', href: '/screens/6' },
      { label: 'Open Sectoral Heatmap →', href: '/sectors' },
    ],
  },
  {
    slug: 'formula-screening-playbook',
    title: 'Formula Screening Playbook: Multi-Factor Screens Across 4,900+ Stocks',
    category: 'Platform Guides',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Combine growth, return-on-capital, and balance-sheet filters in Indiscreener’s URL-first AST screener without overfitting.',
    keyTakeaways: [
      'Pair profitability (ROCE > 15) with a leverage guard (Debt to Equity < 0.5).',
      'Use 3yr/5yr Sales and Profit growth filters (Sales growth 5yrs > 15) to avoid one-off spikes.',
    ],
    chartData: {
      title: 'Live Universe Funnel: Filtering 4,972 Listed Stocks',
      unit: 'Companies',
      bars: [
        { label: 'Full Universe', value: 4972, tone: 'accent' },
        { label: 'Debt to Equity < 0.5', value: 4037, tone: 'accent' },
        { label: 'Sales Growth 5Y > 10%', value: 1665, tone: 'good' },
        { label: 'ROCE > 15%', value: 669, tone: 'good' },
        { label: 'Magic Formula (Greenblatt)', value: 283, tone: 'good' },
      ],
    },
    sections: [
      {
        heading: '1. Start Broad, Then Tighten',
        paragraphs: [
          'Start with 2–3 core rules to inspect sector mix before adding valuation caps. Share any screen directly via its URL.',
        ],
      },
    ],
    ctaLinks: [
      { label: 'Open Formula Screener →', href: '/screens' },
      { label: 'High Growth Compounders →', href: '/screens/2' },
    ],
  },
  {
    slug: 'it-services-margin-vs-ai-transition',
    title: 'Indian IT Services Study: Cash Flow Richness, Payouts & Valuation Multiples',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'Benchmarking India’s 568-company Information Technology sector on median P/E, ROE, asset-light cash conversion, and dividend payouts.',
    keyTakeaways: [
      'IT Services leads India’s sectors in median ROE (~14.1%) and low leverage.',
      'High free cash flow enables consistent buybacks and 2.5%–4.1% dividend yields among bellwethers.',
    ],
    chartData: {
      title: 'IT Sector Median Valuation & Return Profile',
      unit: 'Multiple / %',
      bars: [
        { label: 'Sector Median P/E (x)', value: 28.0, tone: 'accent' },
        { label: 'Sector Median ROE (%)', value: 14.1, tone: 'good' },
        { label: 'Sector Median ROCE (%)', value: 9.6, tone: 'good' },
        { label: 'Sector Median P/B (x)', value: 3.7, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Capital-Light Compounding', paragraphs: ['Asset-light delivery models keep capex low and cash conversion high, allowing large-cap IT firms to return 70%+ of PAT via dividends and buybacks.'] }],
    ctaLinks: [{ label: 'Information Technology Sector Study →', href: '/sectors/information-technology' }],
  },
  {
    slug: 'energy-and-power-capex-cycle',
    title: 'Energy & Power Sector Playbook: Regulated Utilities vs. Refining & Renewables',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'How regulated ROE utilities, upstream oil producers, and renewable developers differ on leverage, P/B, and cash flows.',
    keyTakeaways: ['Energy & Power accounts for ~12.8% of India’s listed market cap across 182 companies.', 'Regulated utilities trade closer to P/B and dividend yield than pure P/E.'],
    chartData: {
      title: 'Energy & Power Snapshot (182 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 18.4, tone: 'good' },
        { label: 'Median ROE (%)', value: 13.0, tone: 'good' },
        { label: 'MCap Share (%)', value: 12.8, tone: 'accent' },
        { label: 'Median P/B (x)', value: 2.5, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Balance-Sheet Discipline in Power', paragraphs: ['Check Debt-to-Equity alongside Interest Coverage and CWIP-to-Fixed-Assets to track when heavy capex turns revenue-generating.'] }],
    ctaLinks: [{ label: 'Energy & Power Sector Study →', href: '/sectors/energy-and-power' }],
  },
  {
    slug: 'healthcare-pharma-rd-and-usfda',
    title: 'Healthcare & Pharma: Pricing Specialty Pipelines, Hospitals & API Makers',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'Why Healthcare & Pharma carries India’s highest sector median P/E (~34x) and how to separate specialty margins from commodity APIs.',
    keyTakeaways: ['277 listed Healthcare & Pharma companies represent ~8.3% of total market cap.', 'Track Operating Margin stability and R&D/Asset turnover across 5Y cycles.'],
    chartData: {
      title: 'Healthcare & Pharma Sector Medians',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 34.0, tone: 'warn' },
        { label: 'Median ROE (%)', value: 12.8, tone: 'good' },
        { label: 'Median P/B (x)', value: 4.4, tone: 'accent' },
        { label: 'MCap Share (%)', value: 8.3, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Domestic Branded vs. Export Generics', paragraphs: ['Domestic chronic therapies deliver steady 20%+ OPM and high ROCE, while export generics experience cyclical US pricing pressure.'] }],
    ctaLinks: [{ label: 'Healthcare & Pharma Sector Study →', href: '/sectors/healthcare-and-pharma' }],
  },
  {
    slug: 'infrastructure-capital-goods-orderbooks',
    title: 'Infrastructure & Capital Goods: Reading Working Capital & Execution Cycles',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'How to evaluate 478 EPC, defence, and capital-goods companies without getting caught by stretched receivables.',
    keyTakeaways: ['Watch Debtor Days and CFO/PAT closely during rapid order-book expansion.', 'Debt-free capital-goods leaders earn 20%+ ROCE with strong advance-payment terms.'],
    chartData: {
      title: 'Infrastructure & Capital Goods Profile',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 24.5, tone: 'accent' },
        { label: 'MCap Share (%)', value: 11.3, tone: 'accent' },
        { label: 'Median ROE (%)', value: 9.9, tone: 'warn' },
        { label: 'Median ROCE (%)', value: 6.7, tone: 'warn' },
      ],
    },
    sections: [{ heading: '1. Cash Conversion Separates Winners', paragraphs: ['Companies with customer advances and milestone billing convert EBITDA into operating cash flow even during multi-year execution cycles.'] }],
    ctaLinks: [{ label: 'Infrastructure & Capital Goods Study →', href: '/sectors/infrastructure-and-capital-goods' }],
  },
  {
    slug: 'consumer-retail-fmcg-moats',
    title: 'Consumer & Retail Playbook: Pricing Power, Inventory Turns & Valuation Ceilings',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Understanding why high-ROE FMCG & retail compounders trade at premium P/E multiples—and when growth slows.',
    keyTakeaways: ['365 companies in Consumer & Retail account for ~9.9% of market cap.', 'Track 5Y Sales CAGR vs. P/E (PEG discipline) to avoid overpaying for decelerating volume growth.'],
    chartData: {
      title: 'Consumer & Retail Sector Medians',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 21.9, tone: 'accent' },
        { label: 'Median ROE (%)', value: 13.7, tone: 'good' },
        { label: 'Median P/B (x)', value: 2.9, tone: 'accent' },
        { label: 'MCap Share (%)', value: 9.9, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Volume Growth Over Price Hikes', paragraphs: ['Sustainable FMCG compounding comes from distribution expansion and volume growth rather than temporary raw-material margin windfalls.'] }],
    ctaLinks: [{ label: 'Consumer & Retail Sector Study →', href: '/sectors/consumer-and-retail' }],
  },
  {
    slug: 'automobile-ev-and-ancillaries',
    title: 'Automobile & Auto Ancillaries: Operating Leverage & EV Capex Readiness',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'How India’s 131 listed OEMs and component suppliers compound ROE (~14.3% sector median) through product mix upgrades.',
    keyTakeaways: ['SUV/premium mix and export diversification expand OPM faster than unit volumes.', 'Check Fixed Asset Turnover and R&D capex as EV penetration rises.'],
    chartData: {
      title: 'Automobile Sector Medians (131 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 24.5, tone: 'accent' },
        { label: 'Median ROE (%)', value: 14.3, tone: 'good' },
        { label: 'Median P/B (x)', value: 3.9, tone: 'accent' },
        { label: 'MCap Share (%)', value: 6.8, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Ancillaries vs. OEMs', paragraphs: ['Tier-1 component makers supplying multiple OEMs often smooth single-model cyclicality and earn steady 15%+ ROCE.'] }],
    ctaLinks: [{ label: 'Automobile Sector Study →', href: '/sectors/automobile' }],
  },
  {
    slug: 'chemicals-and-materials-cycle',
    title: 'Chemicals & Materials: Navigating China-Plus-One & Commodity Destocking',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Evaluating 304 Indian chemical manufacturers across specialty vs. bulk commodity spreads, capex intensity, and working capital.',
    keyTakeaways: ['Specialty chemical makers protect 18%+ OPM through custom synthesis.', 'Watch Inventory Days and Gross Margin recovery across quarterly results.'],
    chartData: {
      title: 'Chemicals & Materials Medians (304 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 17.1, tone: 'good' },
        { label: 'Median ROE (%)', value: 11.9, tone: 'accent' },
        { label: 'Median ROCE (%)', value: 7.4, tone: 'warn' },
        { label: 'Median P/B (x)', value: 2.1, tone: 'good' },
      ],
    },
    sections: [{ heading: '1. Capex Timing Matters', paragraphs: ['High CWIP during a global destocking trough compresses near-term ROCE before utilization ramps up.'] }],
    ctaLinks: [{ label: 'Chemicals & Materials Study →', href: '/sectors/chemicals-and-materials' }],
  },
  {
    slug: 'metals-and-mining-cyclical-valuation',
    title: 'Metals & Mining: Why Low P/E at Cycle Peaks Can Be a Value Trap',
    category: 'Sector Playbooks',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'How to value 169 steel, aluminium, and mining stocks using normalized mid-cycle margins, EV/EBITDA, and net-debt reduction.',
    keyTakeaways: ['Commodity producers look cheapest on trailing P/E right at peak spreads.', 'Prefer EV/EBITDA, P/B vs. historical band, and Net Debt / EBITDA across cycles.'],
    chartData: {
      title: 'Metals & Mining Medians (169 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 21.3, tone: 'accent' },
        { label: 'Median ROE (%)', value: 12.4, tone: 'accent' },
        { label: 'Median ROCE (%)', value: 8.6, tone: 'accent' },
        { label: 'Median P/B (x)', value: 2.4, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. De-leveraging Creates Equity Value', paragraphs: ['Using up-cycle cash flows to retire high-cost debt permanently lowers interest drag and raises trough-cycle ROE.'] }],
    ctaLinks: [{ label: 'Metals & Mining Sector Study →', href: '/sectors/metals-and-mining' }],
  },
  {
    slug: 'media-and-telecom-arpu-leverage',
    title: 'Media & Telecom: Spectrum Debt, ARPU Compounding & Digital Reach',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Analyzing 95 telecom and media companies where high depreciation and spectrum debt mask underlying operating cash generation.',
    keyTakeaways: ['Compare Operating Profit (EBITDA) margins and Free Cash Flow rather than net margin alone.', 'Watch ARPU expansion and debt-service coverage ratios.'],
    chartData: {
      title: 'Media & Telecom Medians (95 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 24.7, tone: 'accent' },
        { label: 'Median ROE (%)', value: 8.8, tone: 'warn' },
        { label: 'MCap Share (%)', value: 6.3, tone: 'accent' },
        { label: 'Median P/B (x)', value: 2.5, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Operating Leverage in Telecom', paragraphs: ['Once 4G/5G tower and fiber capex stabilizes, incremental ARPU increases flow disproportionately to EBITDA and FCF.'] }],
    ctaLinks: [{ label: 'Media & Telecom Sector Study →', href: '/sectors/media-and-telecom' }],
  },
  {
    slug: 'textiles-and-apparel-export-competitiveness',
    title: 'Textiles & Apparel: Cotton Spreads, Export Orders & Balance-Sheet Health',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Evaluating 308 Indian textile and apparel exporters on inventory management, debt discipline, and garmenting value-add.',
    keyTakeaways: ['Integrated garmenters earn steadier margins than pure yarn spinners.', 'Focus on Debt-to-Equity < 0.5 and 5Y Sales CAGR > 10%.'],
    chartData: {
      title: 'Textiles & Apparel Medians (308 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 20.7, tone: 'accent' },
        { label: 'Median ROE (%)', value: 10.5, tone: 'accent' },
        { label: 'Median P/B (x)', value: 2.3, tone: 'good' },
        { label: 'Median ROCE (%)', value: 4.9, tone: 'warn' },
      ],
    },
    sections: [{ heading: '1. Moving Up the Value Chain', paragraphs: ['Home textiles and branded apparel command higher asset turns and better customer stickiness than commodity spinning.'] }],
    ctaLinks: [{ label: 'Textiles & Apparel Sector Study →', href: '/sectors/textiles-and-apparel' }],
  },
  {
    slug: 'logistics-and-shipping-asset-turns',
    title: 'Logistics & Shipping: Ports, Multimodal Rail & Asset-Light Freight',
    category: 'Sector Playbooks',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Comparing port operators, container rail, and asset-light 3PL players across 45 listed Indian logistics companies.',
    keyTakeaways: ['Ports enjoy 50%+ EBITDA margins and long concessions; 3PL relies on high asset turnover.', 'Sector median ROE sits at ~13.1% with reasonable ~19.4x median P/E.'],
    chartData: {
      title: 'Logistics & Shipping Medians (45 Companies)',
      unit: 'Multiple / %',
      bars: [
        { label: 'Median P/E (x)', value: 19.4, tone: 'good' },
        { label: 'Median ROE (%)', value: 13.1, tone: 'good' },
        { label: 'Median P/B (x)', value: 2.1, tone: 'good' },
        { label: 'Median ROCE (%)', value: 4.3, tone: 'warn' },
      ],
    },
    sections: [{ heading: '1. Infrastructure Bottleneck Moats', paragraphs: ['Dedicated freight corridors and coastal port concessions create durable pricing power when utilization rises.'] }],
    ctaLinks: [{ label: 'Logistics & Shipping Study →', href: '/sectors/logistics-and-shipping' }],
  },
  {
    slug: 'reverse-dcf-expectations-investing',
    title: 'Reverse DCF: What Growth Rate Is the Market Already Pricing In?',
    category: 'Valuation',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'Instead of guessing 10-year cash flows, invert the DCF to read the market’s implied 5Y EPS/FCF CAGR directly from today’s price.',
    keyTakeaways: [
      'A high P/E stock might already price in 22%+ annual compounding for 5 years.',
      'Compare implied growth against the company’s own 5Y historical Sales & Profit CAGR.',
    ],
    chartData: {
      title: 'Implied 5Y Growth at 18x Exit Multiple (Illustrative)',
      unit: '% CAGR',
      bars: [
        { label: 'Current P/E 15x (Value Zone)', value: 0.0, tone: 'good' },
        { label: 'Current P/E 25x (Moderate)', value: 6.8, tone: 'good' },
        { label: 'Current P/E 40x (Growth Priced)', value: 17.3, tone: 'warn' },
        { label: 'Current P/E 65x (Perfection Priced)', value: 29.3, tone: 'bad' },
      ],
    },
    sections: [{ heading: '1. Stress-Testing WACC & Terminal Multiple', paragraphs: ['Use the interactive WACC and horizon sliders on every non-bank company page to test margin of safety.'] }],
    ctaLinks: [{ label: 'Value Bargains with Low P/E →', href: '/screens/7' }],
  },
  {
    slug: 'piotroski-f-score-nine-signals',
    title: 'Piotroski F-Score Explained: 9 Accounting Signals for Balance-Sheet Strength',
    category: 'Forensics',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'How Joseph Piotroski’s 9 binary checks across profitability, leverage, and operating efficiency filter out weak balance sheets.',
    keyTakeaways: ['Scores 7–9 indicate improving ROA, positive CFO, falling leverage, and expanding gross margins.', 'Pairs powerfully with low P/B or low P/E screens.'],
    chartData: {
      title: 'Piotroski F-Score Signal Distribution',
      unit: 'Points',
      bars: [
        { label: 'Profitability & Cash Flow (4 checks)', value: 4, tone: 'good' },
        { label: 'Leverage & Liquidity (3 checks)', value: 3, tone: 'accent' },
        { label: 'Operating Efficiency (2 checks)', value: 2, tone: 'good' },
      ],
    },
    sections: [{ heading: '1. Why Trend Matters More Than Static Snapshot', paragraphs: ['Piotroski rewards year-over-year improvement—rising ROA, falling debt-to-assets, and no equity dilution—making it ideal for turnaround detection.'] }],
    ctaLinks: [{ label: 'Run Piotroski High Quality Screen →', href: '/screens/3' }],
  },
  {
    slug: 'altman-z-score-solvency-check',
    title: 'Altman Z-Score: Quantitative Bankruptcy & Distress Triage for Non-Financials',
    category: 'Forensics',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Understanding Safe (>2.6), Grey (1.1–2.6), and Distress (<1.1) zones—and why lenders are excluded.',
    keyTakeaways: ['Combines Working Capital, Retained Earnings, EBIT, Market Cap/Liabilities, and Asset Turnover.', 'Always check Interest Coverage alongside Altman Z-Score.'],
    chartData: {
      title: 'Altman Z-Score Risk Zones',
      unit: 'Z-Score',
      bars: [
        { label: 'Safe Zone (> 2.6)', value: 3.2, tone: 'good' },
        { label: 'Grey Zone (1.1 – 2.6)', value: 1.8, tone: 'warn' },
        { label: 'Distress Zone (< 1.1)', value: 0.8, tone: 'bad' },
      ],
    },
    sections: [{ heading: '1. Early Warning Before Defaults', paragraphs: ['Rising liabilities paired with shrinking retained earnings push Z-Score below 1.1 well before credit-rating downgrades.'] }],
    ctaLinks: [{ label: 'Debt-Free High Return Giants →', href: '/screens/5' }],
  },
  {
    slug: 'promoter-holding-fii-dii-flows',
    title: 'Reading Shareholding Patterns: Promoter Pledges, FIIs, DIIs & Float Tightening',
    category: 'Valuation',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'What quarterly NSE SHP shifts reveal about institutional accumulation, promoter skin-in-the-game, and pledge risks.',
    keyTakeaways: ['Rising DII + FII stakes alongside steady promoter holding signal institutional conviction.', 'High promoter pledging (>15%) creates forced-selling risk during market drawdowns.'],
    chartData: {
      title: 'Ownership Signal Weights in Indiscreener Scorecard',
      unit: '% Weight',
      bars: [
        { label: 'Valuation', value: 24, tone: 'accent' },
        { label: 'Ownership', value: 24, tone: 'good' },
        { label: 'Quality', value: 22, tone: 'good' },
        { label: 'Momentum', value: 12, tone: 'accent' },
        { label: 'Growth & Health (9% each)', value: 18, tone: 'accent' },
      ],
    },
    sections: [{ heading: '1. Tracking Quarter-on-Quarter Flows', paragraphs: ['Every Indiscreener company page includes a 100% stacked ownership bar and multi-quarter FII/DII/Promoter trend chart.'] }],
    ctaLinks: [{ label: 'Inspect SBIN Shareholding →', href: '/company/SBIN#shareholding' }],
  },
  {
    slug: 'sma-50-200-and-rsi-momentum',
    title: 'Technical Context for Fundamental Analysts: SMA 50/200, RSI 14 & Classic Pivots',
    category: 'Technicals',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Using moving averages and RSI as timing and trend-health context rather than standalone buy/sell signals.',
    keyTakeaways: ['Price above SMA 50 & SMA 200 confirms primary uptrend alignment.', 'RSI 14 between 45–68 reflects healthy momentum without extreme overbought stretch.'],
    chartData: {
      title: 'RSI 14 Regime Bands',
      unit: 'RSI',
      bars: [
        { label: 'Overbought Zone (> 70)', value: 78, tone: 'warn' },
        { label: 'Healthy Bullish Momentum (45–68)', value: 60, tone: 'good' },
        { label: 'Neutral Consolidation (40–50)', value: 45, tone: 'accent' },
        { label: 'Oversold Territory (< 30)', value: 25, tone: 'bad' },
      ],
    },
    sections: [{ heading: '1. Combining Fundamentals with Trend', paragraphs: ['Even strong compounders experience multi-month consolidations; checking SMA 200 distance prevents chasing parabolic spikes.'] }],
    ctaLinks: [{ label: 'View SBIN Technicals →', href: '/company/SBIN#technicals' }],
  },
  {
    slug: 'dividend-yield-vs-payout-sustainability',
    title: 'Dividend Yield Traps vs. Sustainable Cash-Flow Compounders',
    category: 'Valuation',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'How to distinguish genuine cash-rich dividend payers from companies paying out more than they earn in free cash flow.',
    keyTakeaways: ['Check Dividend Payout % against CFO/PAT and Debt-to-Equity.', 'Consistent 2%–5% yields backed by <60% payout leave room for reinvestment.'],
    chartData: {
      title: 'Dividend Sustainability Spectrum',
      unit: '% Payout',
      bars: [
        { label: 'Healthy Reinvesting Payer (20–45%)', value: 35, tone: 'good' },
        { label: 'Mature Cash Cow (50–75%)', value: 65, tone: 'accent' },
        { label: 'Stretched Payout (> 95%)', value: 98, tone: 'bad' },
      ],
    },
    sections: [{ heading: '1. Yield Comes From Earnings + Price', paragraphs: ['A sudden spike in dividend yield often reflects a falling stock price before a dividend cut; verify TTM EPS coverage first.'] }],
    ctaLinks: [{ label: 'Inspect VEDL Dividend Profile →', href: '/company/VEDL' }],
  },
  {
    slug: 'roce-vs-roe-capital-allocation',
    title: 'ROCE vs. ROE: Why Pre-Tax Capital Efficiency Exposes Debt-Boosted Returns',
    category: 'Valuation',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'How comparing ROCE against ROE quickly reveals whether high shareholder returns come from operations or heavy borrowing.',
    keyTakeaways: ['ROCE measures return on both equity and debt capital.', 'In debt-free businesses, ROCE typically exceeds ROE due to pre-tax vs. post-tax basis.'],
    chartData: {
      title: 'Live Universe Quality Counts',
      unit: 'Companies',
      bars: [
        { label: 'ROE > 15%', value: 1048, tone: 'good' },
        { label: 'Operating Margin > 15%', value: 949, tone: 'accent' },
        { label: 'ROCE > 15%', value: 669, tone: 'good' },
      ],
    },
    sections: [{ heading: '1. Capital Allocation Discipline', paragraphs: ['Businesses sustaining ROCE > 18% with Debt/Equity < 0.2 self-fund growth without diluting equity holders.'] }],
    ctaLinks: [{ label: 'Magic Formula (Greenblatt) →', href: '/screens/1' }],
  },
  {
    slug: 'bulk-block-deals-and-insider-trades',
    title: 'Interpreting Bulk Deals, Block Deals & SEBI SAST Insider Disclosures',
    category: 'Platform Guides',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'How to read daily exchange bulk/block deal prints on /markets without overreacting to intraday arbitrage.',
    keyTakeaways: ['Separate high-frequency prop-desk churn (matched buy & sell same day) from directional institutional blocks.', 'Track net delivery % alongside bulk deals.'],
    chartData: {
      title: 'Evaluating Bulk Deal Signal Quality',
      unit: 'Signal Score',
      bars: [
        { label: 'Long-Only Fund Open-Market Buy', value: 90, tone: 'good' },
        { label: 'Promoter Open-Market Purchase', value: 85, tone: 'good' },
        { label: 'PE/VC Partial Exit via Block', value: 50, tone: 'accent' },
        { label: 'Intraday Quant Churn (Buy=Sell)', value: 15, tone: 'warn' },
      ],
    },
    sections: [{ heading: '1. Filtering Noise on /markets', paragraphs: ['Use the Buy/Sell side filters and company search on /markets to isolate genuine institutional blocks.'] }],
    ctaLinks: [{ label: 'Open Markets & Bulk Deals →', href: '/markets' }],
  },
  {
    slug: 'working-capital-and-cash-conversion-cycle',
    title: 'Working Capital & Cash Conversion Cycle: Why Growth Can Starve Cash',
    category: 'Forensics',
    readTime: '5 min read',
    publishedAt: '2026-12-07',
    summary: 'How Debtor Days + Inventory Days − Payable Days dictates whether 25% revenue growth generates cash or forces borrowing.',
    keyTakeaways: ['Negative or short Cash Conversion Cycles act as interest-free supplier funding.', 'Rising Debtor Days faster than Sales signals channel stuffing or collection stress.'],
    chartData: {
      title: 'Cash Conversion Cycle Benchmarks (Days)',
      unit: 'Days',
      bars: [
        { label: 'Negative CCC (QSR / Cash Retail)', value: 10, tone: 'good' },
        { label: 'Tight Manufacturing (45–65 Days)', value: 55, tone: 'accent' },
        { label: 'Stretched EPC / Working Cap (>140 Days)', value: 150, tone: 'bad' },
      ],
    },
    sections: [{ heading: '1. Watch Balance Sheet Alongside P&L', paragraphs: ['Always inspect Other Assets (receivables/inventory) growth relative to Sales growth in the Balance Sheet table.'] }],
    ctaLinks: [{ label: 'Explore Formula Screener →', href: '/screens' }],
  },
  {
    slug: 'comparing-peers-and-sector-medians',
    title: 'Relative Valuation Done Right: Peer Medians vs. Absolute Multiples',
    category: 'Platform Guides',
    readTime: '4 min read',
    publishedAt: '2026-12-07',
    summary: 'Why a 22x P/E can be expensive in Energy & Power (median 18.4x) yet discounted in Healthcare & Pharma (median 34.0x).',
    keyTakeaways: ['Always compare a stock’s P/E, P/B, and ROE against its canonical sector median first.', 'Use /compare for 2–4 direct peers side-by-side with Best/Worst highlights.'],
    chartData: {
      title: 'Cross-Sector Median P/E Comparison (Live DB)',
      unit: 'x P/E',
      bars: [
        { label: 'Healthcare & Pharma', value: 34.0, tone: 'warn' },
        { label: 'Information Technology', value: 28.0, tone: 'accent' },
        { label: 'Consumer & Retail', value: 21.9, tone: 'accent' },
        { label: 'Energy & Power', value: 18.4, tone: 'good' },
        { label: 'Financial Services', value: 13.8, tone: 'good' },
      ],
    },
    sections: [{ heading: '1. Context Beats Raw Numbers', paragraphs: ['Indiscreener computes outlier-filtered PERCENTILE_CONT(0.5) medians across all 13 canonical sectors so single distressed names never skew your benchmark.'] }],
    ctaLinks: [
      { label: 'Open Sectoral Heatmap →', href: '/sectors' },
      { label: 'Open Side-by-Side Compare →', href: '/compare?symbols=SBIN,HDFCBANK,ICICIBANK' },
    ],
  },
];
