import type { CaseStudyContent, CaseStudyMetric, CompanyArchetype } from './caseStudyService.js';

export interface AnnualCaseStudyStatement {
  period_end: string;
  sales: string | null;
  net_profit: string | null;
  equity_capital: string | null;
  reserves: string | null;
  borrowings: string | null;
  cf_operating: string | null;
  source: string | null;
}

type Financial = number | null;
type Basis = CaseStudyMetric['accountingBasis'];

export const CASE_STUDY_ANALYSIS_VERSION = 2;
const UNKNOWN_SOURCE = 'Source unavailable';
const DISCLAIMER = 'For educational research. Verify figures against the underlying filings before relying on them in an investment decision.';
const ABB_PERIOD = '2025-12-31';
const CROMPTON_PERIOD = '2026-03-31';
const cromptonResults = {
  title: 'Crompton Greaves FY2026 consolidated results',
  url: 'https://reports.crompton.co.in/shopify/public/files/l6SJQ6lnW7_PressRelease13052026.pdf',
};
const abbResults = {
  title: 'ABB India CY2025 results and management commentary',
  url: 'https://new.abb.com/news/detail/133592/order-growth-accelerates-supported-by-broad-based-sector-demand-in-q4',
};
const abbAnnualReport = {
  title: 'ABB India 2025 integrated annual report',
  url: 'https://new.abb.com/indian-subcontinent/investors/abb-india-limited-integrated-annual-report-2025',
};

function financial(value: string | null): Financial {
  if (value === null || !value.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function ratio(numerator: Financial, denominator: Financial, scale = 100): Financial {
  return numerator !== null && denominator !== null && denominator > 0 ? numerator / denominator * scale : null;
}

function equity(row: AnnualCaseStudyStatement): Financial {
  const capital = financial(row.equity_capital);
  const reserves = financial(row.reserves);
  return capital !== null && reserves !== null ? capital + reserves : null;
}

function calendarYears(start: string, end: string): number | null {
  const years = Number(end.slice(0, 4)) - Number(start.slice(0, 4));
  const dayGap = (Date.parse(end) - Date.parse(start)) / 86_400_000;
  return years > 0 && Math.abs(dayGap - years * 365.2425) <= 7 ? years : null;
}

const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
function signed(value: number): string {
  return (value > 0 ? '+' : '') + fmt.format(value);
}

function change(current: Financial, previous: Financial): Financial {
  return current === null || previous === null ? null : ratio(current - previous, previous);
}

function difference(current: Financial, previous: Financial): Financial {
  return current !== null && previous !== null ? current - previous : null;
}

type Facts = {
  latest: AnnualCaseStudyStatement;
  prior: AnnualCaseStudyStatement | undefined;
  earliest: AnnualCaseStudyStatement;
};

function readFacts(annuals: readonly AnnualCaseStudyStatement[]): Facts {
  const latest = annuals.at(-1);
  if (!latest) throw new Error('A case study requires at least one annual financial statement.');
  const candidate = annuals.at(-2);
  const prior = candidate && calendarYears(candidate.period_end, latest.period_end) === 1 ? candidate : undefined;
  return { latest, prior, earliest: annuals[0]! };
}

function financialMetrics({ latest, prior, earliest }: Facts, accountingBasis: Basis) {
  const asOfDate = latest.period_end;
  const source = latest.source || UNKNOWN_SOURCE;
  const priorSource = prior?.source || UNKNOWN_SOURCE;
  const comparisonSources = [...new Set([priorSource, source])].join(' / ');
  const metric = (label: string, value: Financial, unit: string,
    evidence?: { tooltip?: string; source?: string; fiscalBasis?: CaseStudyMetric['fiscalBasis'] },
  ): CaseStudyMetric => ({
    label, value: value === null ? null : Number(value.toFixed(2)), unit, asOfDate, accountingBasis,
    fiscalBasis: evidence?.fiscalBasis ?? 'FY', source: evidence?.source ?? source, tooltip: evidence?.tooltip ?? null,
  });
  const revenue = financial(latest.sales);
  const profit = financial(latest.net_profit);
  const cash = financial(latest.cf_operating);
  const margin = ratio(profit, revenue);
  const currentEquity = equity(latest);
  const debt = financial(latest.borrowings);
  const priorRevenue = prior ? financial(prior.sales) : null;
  const priorProfit = prior ? financial(prior.net_profit) : null;
  const priorCash = prior ? financial(prior.cf_operating) : null;
  const priorEquity = prior ? equity(prior) : null;
  const averageEquity = currentEquity !== null && priorEquity !== null && currentEquity > 0 && priorEquity > 0
    ? (currentEquity + priorEquity) / 2 : null;
  const conversion = ratio(cash, profit);
  const years = calendarYears(earliest.period_end, asOfDate);
  const growthRatio = ratio(revenue, financial(earliest.sales), 1);
  const cagr = years !== null && growthRatio !== null && growthRatio > 0 ? 100 * (growthRatio ** (1 / years) - 1) : null;
  return {
    revenue: metric('Revenue', revenue, 'INR_CR'),
    profit: metric('Profit after tax', profit, 'INR_CR'),
    priorProfit,
    margin: metric('Reported net profit margin', margin, '%', {
      tooltip: 'Profit after tax divided by revenue. Includes exceptional items where reported.',
    }),
    revenueYoy: metric('Revenue change YoY', change(revenue, priorRevenue), '%', {
      tooltip: prior ? 'Compared with the year ended ' + prior.period_end + '.' : 'A comparable prior-year period is unavailable.',
      source: comparisonSources,
    }),
    profitYoy: metric('Profit change YoY', change(profit, priorProfit), '%', {
      tooltip: 'Requires a positive prior-year profit.', source: comparisonSources,
    }),
    marginYoy: metric('Net profit margin change', difference(margin, ratio(priorProfit, priorRevenue)), 'pp', {
      tooltip: 'Difference from the comparable prior year.', source: comparisonSources,
    }),
    roe: metric('Return on average equity', ratio(profit, averageEquity), '%', {
      tooltip: 'Profit after tax divided by average opening and closing equity capital plus reserves. Requires both comparable balances.',
      source: comparisonSources,
    }),
    cagr: metric('Revenue CAGR', cagr, '%', {
      tooltip: cagr === null ? 'Comparable year-end dates and positive endpoint revenues are required.'
        : fmt.format(years!) + ' elapsed years from ' + earliest.period_end + ' to ' + asOfDate + '.',
      source: [...new Set([earliest.source || UNKNOWN_SOURCE, source])].join(' / '), fiscalBasis: 'MULTI_YEAR',
    }),
    cash: metric('Operating cash flow', cash, 'INR_CR'),
    conversion: metric('Operating cash flow / profit', conversion, '%', { tooltip: 'Requires positive profit after tax.' }),
    cashDelta: difference(conversion, ratio(priorCash, priorProfit)),
    debt: metric('Borrowings', debt, 'INR_CR'),
    leverage: metric('Borrowings / equity', ratio(debt, currentEquity, 1), 'x'),
  };
}

type Metrics = ReturnType<typeof financialMetrics>;
type CaseStudyInput = {
  company: { name: string; symbol: string; about: string | null };
  accountingBasis: Basis;
  archetype: CompanyArchetype;
  annuals: readonly AnnualCaseStudyStatement[];
};

function describeResults(m: Metrics, isLender: boolean): string {
  const revenue = m.revenueYoy.value;
  const profit = m.profit.value;
  const growth = typeof revenue === 'number' ? 'Revenue changed ' + signed(revenue) + '% from the prior year.'
    : 'A comparable annual revenue growth rate is unavailable.';
  if (m.priorProfit !== null && m.priorProfit > 0 && typeof profit === 'number' && profit < 0) {
    return growth + ' The company moved from an annual profit to a reported loss.';
  }
  const comparison = isLender ? m.profitYoy.value : m.marginYoy.value;
  if (typeof comparison !== 'number') return growth;
  return growth + (isLender ? ' Profit after tax changed ' + signed(comparison) + '%.'
    : ' Reported net profit margin moved ' + signed(comparison) + ' percentage points.');
}

function describeCash(m: Metrics): string {
  const conversion = m.conversion.value;
  if (typeof conversion !== 'number') return 'Cash conversion is unavailable for this period.';
  const movement = m.cashDelta === null ? '.' : ', a change of ' + signed(m.cashDelta) + ' percentage points from the prior year.';
  return 'Operating cash represented ' + fmt.format(conversion) + '% of reported profit' + movement;
}

function describeBusiness(about: string | null): string {
  if (!about?.trim()) return 'A detailed business description is unavailable in the company profile.';
  const words = about.trim().split(/\s+/);
  return words.length > 75 ? words.slice(0, 75).join(' ').replace(/[.,;:]$/, '') + '…' : words.join(' ');
}

function baselineContent(input: CaseStudyInput, m: Metrics, asOfDate: string): CaseStudyContent {
  const lender = input.archetype === 'FINANCIAL_LENDER';
  const results = describeResults(m, lender);
  return {
    analysisVersion: CASE_STUDY_ANALYSIS_VERSION,
    executiveSnapshot: [
      m.revenueYoy.value === null ? m.revenue : m.revenueYoy,
      lender ? m.roe : m.margin,
      lender ? m.profit : m.conversion.value === null ? m.cash : m.conversion,
    ],
    blocks: {
      coreThesis: {
        id: 'coreThesis', title: 'Business and investment question',
        summary: input.company.name + ' through ' + asOfDate + '. ' + results,
        bullets: ['Read growth and profitability together. The figures below compare annual periods on the same reporting basis.'],
        metrics: [m.revenue, m.profit, m.profitYoy],
      },
      valueChain: {
        id: 'valueChain', title: 'What the business sells',
        summary: describeBusiness(input.company.about),
        bullets: ['Use segment disclosures in the annual report to check which products and customer groups contribute most to sales.'],
        metrics: [m.revenue],
      },
      unitEconomics: {
        id: 'unitEconomics', title: 'Profitability and capital', summary: results,
        bullets: [lender
          ? 'Read return on equity alongside credit costs and regulatory capital disclosures before deciding what drove the result.'
          : 'Check filings for exceptional items, pricing, product mix and changes in costs before attributing the change.'],
        metrics: lender ? [m.roe, m.profitYoy] : [m.margin, m.marginYoy, m.roe],
      },
      cashEngine: {
        id: 'cashEngine', title: lender ? 'Earnings and funding' : 'Cash conversion',
        summary: lender ? 'Profitability and funding need to be read alongside lending and deposit flows.' : describeCash(m),
        bullets: [lender
          ? 'Use deposit, funding-cost and asset-quality disclosures to interpret funding changes.'
          : 'A decline in conversion can reflect working capital, tax timing or other items. Check the cash-flow reconciliation before attributing a cause.'],
        metrics: lender ? [m.profit, m.debt] : [m.cash, m.conversion, m.cagr],
      },
      competitiveMoat: {
        id: 'competitiveMoat', title: 'Competitive position',
        summary: 'Durable competitive advantage requires evidence about customers, suppliers and peers beyond the income statement.',
        bullets: ['Use segment and peer disclosures to test whether customer retention, pricing, market share or switching costs support the reported returns.'],
        metrics: [m.roe, m.cagr],
      },
      thesisBreakers: {
        id: 'thesisBreakers', title: 'What would change the view',
        summary: lender ? 'The next credit cycle tests whether current earnings and returns are repeatable.'
          : 'The next filing can show whether sales growth is reaching profits and translating into operating cash.',
        bullets: [lender ? 'Watch for weaker asset quality or rising funding costs alongside falling returns.'
          : 'Watch for margin and cash conversion falling together, especially when revenue is still growing.',
        'Compare the next annual filing with the year ended ' + asOfDate + ' on the same reporting basis.'],
        metrics: lender ? [m.roe, m.profitYoy, m.debt] : [m.marginYoy, m.conversion, m.leverage],
      },
    },
    disclaimer: DISCLAIMER,
  };
}

function addAbbResearch(content: CaseStudyContent, m: Metrics) {
  const block = content.blocks;
  const backlog: CaseStudyMetric = {
    ...m.revenue, label: 'Year-end order backlog', value: 10471, source: 'ABB India CY2025 results',
  };
  const ebitda: CaseStudyMetric = {
    ...m.margin, label: 'Operational EBITA margin', value: 14.2, source: 'ABB India CY2025 results',
    tooltip: 'Issuer-defined measure, 18.4% in CY2024.',
  };
  block.coreThesis = { ...block.coreThesis,
    summary: 'ABB India grew revenue by 8% in 2025 while profit fell by 11%. Can the order backlog translate into stronger margins and cash flow?',
    bullets: ['The issuer reported ₹14,115 crore in 2025 orders and ₹10,471 crore in year-end backlog. Revenue and cash depend on delivery, timing and collection.'],
    metrics: [m.revenue, m.profit, backlog], sources: [abbResults] };
  block.valueChain = { ...block.valueChain, summary: 'ABB India sells equipment and systems that power, control and automate industrial operations.',
    bullets: ['Electrification supplies equipment such as switchgear. Motion supplies motors and drives. Process Automation integrates control systems for industrial plants.',
      'The CY2025 filing also covers Robotics and Discrete Automation. Check subsequent filings for changes to continuing operations.'],
    sources: [abbAnnualReport] };
  block.unitEconomics = { ...block.unitEconomics, summary: 'Reported operational EBITA margin fell from 18.4% to 14.2% in 2025.',
    bullets: ['Management cited higher material costs, foreign exchange, imported inputs and the labour code impact. Hedging and efficiency gains partly absorbed the pressure.'],
    metrics: [...block.unitEconomics.metrics, ebitda], sources: [abbResults] };
  block.cashEngine = { ...block.cashEngine,
    bullets: ['Management linked the working-capital increase mainly to inventories built to deliver the backlog. Check whether inventory releases cash as orders are delivered.'],
    sources: [abbResults, abbAnnualReport] };
  block.competitiveMoat = { ...block.competitiveMoat,
    summary: 'Backlog rose 12% to ₹10,471 crore in 2025. That gives ABB India future work to deliver and raises the question of how profitably it can deliver it.',
    bullets: ['ABB reported large orders in data centres, rail and other industrial markets. Track repeat base orders and service demand separately from the timing of large projects.'],
    metrics: [backlog], sources: [abbResults] };
  block.thesisBreakers = { ...block.thesisBreakers,
    summary: 'The recovery case weakens if deliveries grow while EBITA margin and cash conversion stay under pressure.',
    bullets: ['Compare continuing-operations orders and margins across periods. Watch inventory and operating cash as the backlog is delivered.'],
    sources: [abbResults, abbAnnualReport] };
}

function addCromptonResearch(content: CaseStudyContent) {
  const block = content.blocks;
  block.coreThesis = { ...block.coreThesis,
    summary: 'Crompton Greaves grew revenue by 2.9% in FY2026, but reported a loss after impairing its investment in Butterfly Gandhimathi. EBITDA margin also fell, from 11.5% to 10.2%.',
    bullets: ['Measure the underlying operating trend with the reported EBITDA comparison. Use the annual results to reconcile that trend to the statutory loss and exceptional items.'],
    sources: [cromptonResults] };
  block.thesisBreakers = { ...block.thesisBreakers,
    summary: 'Watch whether EBITDA margin recovers and whether Butterfly’s operating performance supports the remaining investment value.',
    sources: [cromptonResults] };
}

export function buildCaseStudyAnalysis(input: CaseStudyInput): { asOfDate: string; source: string; content: CaseStudyContent } {
  const facts = readFacts(input.annuals);
  const asOfDate = facts.latest.period_end;
  const metrics = financialMetrics(facts, input.accountingBasis);
  const content = baselineContent(input, metrics, asOfDate);
  if (input.company.symbol === 'ABB' && asOfDate === ABB_PERIOD) addAbbResearch(content, metrics);
  if (input.company.symbol === 'CROMPTON' && asOfDate === CROMPTON_PERIOD && input.accountingBasis === 'CONSOLIDATED') {
    addCromptonResearch(content);
  }
  return { asOfDate, source: facts.latest.source || UNKNOWN_SOURCE, content };
}
