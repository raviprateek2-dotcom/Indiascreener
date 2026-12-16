import { z } from 'zod';
import { pool } from '../db/pool.js';
import { cache } from '../cache/redis.js';
import { runV3CaseStudiesMigration } from '../db/migrate_v3_case_studies.js';

export const ArchetypeSchema = z.enum(['NON_FINANCIAL_OPERATING', 'FINANCIAL_LENDER']);
export type CompanyArchetype = z.infer<typeof ArchetypeSchema>;

export const AccountingBasisSchema = z.enum(['CONSOLIDATED', 'STANDALONE']);
export const FiscalBasisSchema = z.enum(['FY', 'TTM', 'QTR', 'MULTI_YEAR']);

export const CaseStudyMetricSchema = z.object({
  label: z.string().min(1),
  value: z.union([z.number(), z.string(), z.null()]),
  unit: z.string().min(1),
  asOfDate: z.string().nullable(),
  accountingBasis: AccountingBasisSchema,
  fiscalBasis: FiscalBasisSchema,
  source: z.string().min(1),
  tooltip: z.string().nullable().optional(),
});
export type CaseStudyMetric = z.infer<typeof CaseStudyMetricSchema>;

export const CaseStudyBlockSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1).max(6),
  metrics: z.array(CaseStudyMetricSchema).min(1).max(6),
});

export const CaseStudyContentSchema = z.object({
  executiveSnapshot: z.array(CaseStudyMetricSchema).length(3),
  blocks: z.object({
    coreThesis: CaseStudyBlockSchema,
    valueChain: CaseStudyBlockSchema,
    unitEconomics: CaseStudyBlockSchema,
    cashEngine: CaseStudyBlockSchema,
    competitiveMoat: CaseStudyBlockSchema,
    thesisBreakers: CaseStudyBlockSchema,
  }),
  disclaimer: z.string().min(1),
});
export type CaseStudyContent = z.infer<typeof CaseStudyContentSchema>;

export const CompanyCaseStudyRecordSchema = z.object({
  symbol: z.string().min(1),
  companyName: z.string().min(1),
  sector: z.string(),
  industry: z.string(),
  archetype: ArchetypeSchema,
  status: z.enum(['DRAFT', 'PUBLISHED']),
  asOfDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  accountingBasis: AccountingBasisSchema,
  fiscalBasis: FiscalBasisSchema,
  source: z.string().min(1),
  content: CaseStudyContentSchema,
  generatedAt: z.string(),
  updatedAt: z.string(),
});
export type CompanyCaseStudyRecord = z.infer<typeof CompanyCaseStudyRecordSchema>;

export const EDUCATIONAL_DISCLAIMER =
  'Educational MBA-style business & financial case study derived from reported filings. Not investment advice or a buy/sell recommendation.';

export function detectCompanyArchetype(sector: string | null | undefined, industry: string | null | undefined): CompanyArchetype {
  const hay = `${sector ?? ''} ${industry ?? ''}`.toLowerCase();
  if (/\b(bank|banks|banking|nbfc|financial services|lender|housing finance|microfinance|insurance)\b/.test(hay)) {
    return 'FINANCIAL_LENDER';
  }
  return 'NON_FINANCIAL_OPERATING';
}

function caseStudyCacheKey(symbol: string): string {
  return `case-study:v1:${symbol.toUpperCase()}`;
}

function numOrNull(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Number(n.toFixed(2)) : null;
}

function cagrPct(startVal: number | null, endVal: number | null, years: number): number | null {
  if (startVal === null || endVal === null || startVal <= 0 || endVal <= 0 || years <= 0) return null;
  return Number((((Math.pow(endVal / startVal, 1 / years) - 1) * 100)).toFixed(2));
}

export class CaseStudyService {
  static async getBySymbol(symbol: string): Promise<
    | { foundCompany: false; published: false; caseStudy: null }
    | { foundCompany: true; published: false; caseStudy: null; symbol: string; companyName: string; archetype: CompanyArchetype; disclaimer: string }
    | { foundCompany: true; published: true; caseStudy: CompanyCaseStudyRecord }
  > {
    const cleanSymbol = symbol.trim().toUpperCase();
    const cached = await cache.get<CompanyCaseStudyRecord>(caseStudyCacheKey(cleanSymbol));
    if (cached) {
      return { foundCompany: true, published: true, caseStudy: cached };
    }

    let res;
    try {
      res = await pool.query<{
        symbol: string;
        company_name: string;
        sector: string;
        industry: string;
        archetype: CompanyArchetype;
        status: 'DRAFT' | 'PUBLISHED';
        as_of_date: string;
        accounting_basis: 'CONSOLIDATED' | 'STANDALONE';
        fiscal_basis: 'FY' | 'TTM' | 'QTR' | 'MULTI_YEAR';
        source: string;
        content: unknown;
        generated_at: string;
        updated_at: string;
      }>(
        `SELECT c.symbol, c.name AS company_name, c.sector, c.industry,
                cs.archetype, cs.status, cs.as_of_date::text, cs.accounting_basis,
                cs.fiscal_basis, cs.source, cs.content, cs.generated_at::text, cs.updated_at::text
         FROM companies c
         LEFT JOIN company_case_studies cs ON cs.company_id = c.id
         WHERE UPPER(c.symbol) = $1
         LIMIT 1`,
        [cleanSymbol],
      );
    } catch (err: unknown) {
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : '';
      if (code === '42P01') {
        await runV3CaseStudiesMigration();
        return CaseStudyService.getBySymbol(cleanSymbol);
      }
      throw err;
    }

    const row = res.rows[0];
    if (!row) {
      return { foundCompany: false, published: false, caseStudy: null };
    }
    if (!row.status || row.status !== 'PUBLISHED' || !row.content) {
      return {
        foundCompany: true,
        published: false,
        caseStudy: null,
        symbol: row.symbol,
        companyName: row.company_name,
        archetype: detectCompanyArchetype(row.sector, row.industry),
        disclaimer: EDUCATIONAL_DISCLAIMER,
      };
    }

    const parsed = CompanyCaseStudyRecordSchema.parse({
      symbol: row.symbol,
      companyName: row.company_name,
      sector: row.sector,
      industry: row.industry,
      archetype: row.archetype,
      status: row.status,
      asOfDate: row.as_of_date,
      accountingBasis: row.accounting_basis,
      fiscalBasis: row.fiscal_basis,
      source: row.source,
      content: row.content,
      generatedAt: row.generated_at,
      updatedAt: row.updated_at,
    });

    await cache.set(caseStudyCacheKey(cleanSymbol), parsed, 3600);
    return { foundCompany: true, published: true, caseStudy: parsed };
  }

  static async upsertCaseStudy(input: {
    companyId: number;
    symbol: string;
    archetype: CompanyArchetype;
    status?: 'DRAFT' | 'PUBLISHED';
    asOfDate: string;
    accountingBasis: 'CONSOLIDATED' | 'STANDALONE';
    fiscalBasis: 'FY' | 'TTM' | 'QTR' | 'MULTI_YEAR';
    source: string;
    content: CaseStudyContent;
  }): Promise<void> {
    const validatedContent = CaseStudyContentSchema.parse(input.content);
    const status = input.status ?? 'PUBLISHED';
    await pool.query(
      `INSERT INTO company_case_studies
        (company_id, symbol, archetype, status, as_of_date, accounting_basis, fiscal_basis, source, content, generated_at, updated_at)
       VALUES ($1, $2, $3, $4, $5::date, $6, $7, $8, $9::jsonb, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (company_id) DO UPDATE SET
        symbol = EXCLUDED.symbol,
        archetype = EXCLUDED.archetype,
        status = EXCLUDED.status,
        as_of_date = EXCLUDED.as_of_date,
        accounting_basis = EXCLUDED.accounting_basis,
        fiscal_basis = EXCLUDED.fiscal_basis,
        source = EXCLUDED.source,
        content = EXCLUDED.content,
        updated_at = CURRENT_TIMESTAMP`,
      [
        input.companyId,
        input.symbol.toUpperCase(),
        input.archetype,
        status,
        input.asOfDate,
        input.accountingBasis,
        input.fiscalBasis,
        input.source,
        JSON.stringify(validatedContent),
      ],
    );
    await cache.invalidateCompany(input.symbol.toUpperCase());
    await cache.set(caseStudyCacheKey(input.symbol), null, 1);
  }

  static async buildAndPublishFromDb(symbol: string): Promise<CompanyCaseStudyRecord> {
    const cleanSymbol = symbol.trim().toUpperCase();
    const compRes = await pool.query<{
      id: number;
      symbol: string;
      name: string;
      sector: string;
      industry: string;
      about: string | null;
      current_price: string;
      market_cap: string;
    }>(
      `SELECT id, symbol, name, sector, industry, about, current_price::text, market_cap::text
       FROM companies WHERE UPPER(symbol) = $1 LIMIT 1`,
      [cleanSymbol],
    );
    const comp = compRes.rows[0];
    if (!comp) throw new Error(`Company ${cleanSymbol} not found in companies table.`);

    const archetype = detectCompanyArchetype(comp.sector, comp.industry);
    const basisPrefRes = await pool.query<{ reporting_type: string; cnt: string }>(
      `SELECT LOWER(reporting_type) AS reporting_type, COUNT(*)::text AS cnt
       FROM financial_statements
       WHERE company_id = $1 AND LOWER(statement_type) = 'annual'
       GROUP BY LOWER(reporting_type)
       ORDER BY COUNT(*) DESC`,
      [comp.id],
    );
    const preferredBasisLower = basisPrefRes.rows[0]?.reporting_type === 'standalone' ? 'standalone' : 'consolidated';
    const accountingBasis = preferredBasisLower === 'standalone' ? 'STANDALONE' : 'CONSOLIDATED';

    const annRes = await pool.query<{
      fiscal_year: number;
      period_end: string;
      period_name: string;
      sales: string;
      operating_profit: string;
      opm_percent: string;
      net_profit: string;
      equity_capital: string;
      reserves: string;
      borrowings: string;
      cf_operating: string;
      cf_investing: string;
      source: string;
    }>(
      `SELECT fiscal_year, period_end::text, period_name, sales::text, operating_profit::text,
              opm_percent::text, net_profit::text, equity_capital::text, reserves::text,
              borrowings::text, cf_operating::text, cf_investing::text, source
       FROM financial_statements
       WHERE company_id = $1 AND LOWER(statement_type) = 'annual' AND LOWER(reporting_type) = $2
       ORDER BY period_end ASC`,
      [comp.id, preferredBasisLower],
    );
    if (annRes.rows.length === 0) {
      throw new Error(`No annual financial_statements found for ${comp.symbol}.`);
    }

    const shRes = await pool.query<{
      quarter_end: string;
      promoter_holding: string;
      fii_holding: string;
      dii_holding: string;
    }>(
      `SELECT quarter_end::text, promoter_holding::text, fii_holding::text, dii_holding::text
       FROM shareholding_patterns
       WHERE company_id = $1
       ORDER BY quarter_end DESC
       LIMIT 1`,
      [comp.id],
    );

    const kpiRes = await pool.query<{
      metric_name: string;
      metric_value: string;
      unit: string;
      period_end: string;
    }>(
      `SELECT metric_name, metric_value, unit, period_end
       FROM operational_kpis
       WHERE company_id = $1
       ORDER BY period_end DESC
       LIMIT 6`,
      [comp.id],
    ).catch(() => ({ rows: [] as Array<{ metric_name: string; metric_value: string; unit: string; period_end: string }> }));

    const annuals = annRes.rows;
    const latest = annuals[annuals.length - 1]!;
    const earliest = annuals[0]!;
    const yearsSpan = Math.max(1, annuals.length - 1);

    const latestSales = numOrNull(latest.sales);
    const earliestSales = numOrNull(earliest.sales);
    const salesCagr = annuals.length >= 2 ? cagrPct(earliestSales, latestSales, yearsSpan) : null;

    const latestPat = numOrNull(latest.net_profit);
    const earliestPat = numOrNull(earliest.net_profit);
    const patCagr = annuals.length >= 2 ? cagrPct(earliestPat, latestPat, yearsSpan) : null;

    const latestOpm = numOrNull(latest.opm_percent);
    const latestEquity = (numOrNull(latest.equity_capital) ?? 0) + (numOrNull(latest.reserves) ?? 0);
    const latestDebt = numOrNull(latest.borrowings);
    const roe = latestPat !== null && latestEquity > 0 ? Number(((latestPat / latestEquity) * 100).toFixed(2)) : null;
    const debtToEquity = latestDebt !== null && latestEquity > 0 ? Number((latestDebt / latestEquity).toFixed(2)) : null;

    const latestOcf = numOrNull(latest.cf_operating);
    const ocfToPat = latestOcf !== null && latestPat !== null && latestPat > 0
      ? Number(((latestOcf / latestPat) * 100).toFixed(1))
      : null;

    const mcap = numOrNull(comp.market_cap);
    const pe = mcap !== null && latestPat !== null && latestPat > 0 ? Number((mcap / latestPat).toFixed(2)) : null;

    const asOfDate = latest.period_end.slice(0, 10);
    const src = latest.source || 'BSE_XBRL';
    const sh = shRes.rows[0];

    const metric = (
      label: string,
      value: number | string | null,
      unit: string,
      fiscalBasis: 'FY' | 'TTM' | 'QTR' | 'MULTI_YEAR',
      tooltip: string | null = null,
      metricSource = src,
      metricDate: string | null = asOfDate,
    ): CaseStudyMetric => ({
      label,
      value,
      unit,
      asOfDate: metricDate,
      accountingBasis,
      fiscalBasis,
      source: metricSource,
      tooltip,
    });

    const isLender = archetype === 'FINANCIAL_LENDER';
    const historyWindow = `${earliest.period_name}–${latest.period_name} (${annuals.length} FYs)`;

    const content: CaseStudyContent = {
      executiveSnapshot: [
        metric(
          `${annuals.length}Y Revenue CAGR`,
          salesCagr,
          '%',
          'MULTI_YEAR',
          salesCagr === null ? 'Insufficient positive multi-year revenue history to compute CAGR.' : `Computed from ${historyWindow}.`,
        ),
        metric(
          isLender ? 'Return on Equity (ROE)' : 'Operating Margin (OPM)',
          isLender ? roe : latestOpm,
          '%',
          'FY',
          isLender ? 'Net Profit / (Equity Capital + Reserves).' : 'Operating Profit / Sales for latest reported FY.',
        ),
        metric(
          isLender ? 'Trailing P/E (FY PAT)' : 'OCF / Net Profit Conversion',
          isLender ? pe : ocfToPat,
          isLender ? 'x' : '%',
          'FY',
          isLender ? 'Market Cap / Latest FY Net Profit.' : 'Operating Cash Flow divided by Net Profit in latest FY.',
        ),
      ],
      blocks: {
        coreThesis: {
          id: 'coreThesis',
          title: '1. Core Thesis & Strategic Tension',
          summary: `${comp.name} (${comp.symbol}) operates in ${comp.sector} (${comp.industry}) under ${accountingBasis.toLowerCase()} reporting through ${latest.period_name}.`,
          bullets: [
            comp.about?.trim() || `${comp.name} is a listed Indian issuer tracked in ${comp.sector} / ${comp.industry}.`,
            `Scale & valuation tension: Market capitalization stands at ₹${mcap ?? '—'} Cr vs. latest FY sales of ₹${latestSales ?? '—'} Cr and net profit of ₹${latestPat ?? '—'} Cr.`,
            `Multi-year compounding check (${historyWindow}): Revenue CAGR ${salesCagr ?? '—'}% vs. PAT CAGR ${patCagr ?? '—'}%.`,
          ],
          metrics: [
            metric('Market Capitalization', mcap, 'INR_CR', 'TTM', 'Current exchange market capitalization.', 'NSE/BSE'),
            metric('Latest FY Revenue', latestSales, 'INR_CR', 'FY'),
            metric('Latest FY Net Profit', latestPat, 'INR_CR', 'FY'),
          ],
        },
        valueChain: {
          id: 'valueChain',
          title: '2. What It Does & Value Chain',
          summary: `Industry positioning within ${comp.industry} (${comp.sector}) and primary operational footprint.`,
          bullets: [
            `Sector classification: ${comp.sector} → ${comp.industry} (${isLender ? 'Financial Lender archetype' : 'Non-Financial Operating archetype'}).`,
            kpiRes.rows.length > 0
              ? `Tracked operational KPIs (${kpiRes.rows[0]!.period_end}): ${kpiRes.rows.slice(0, 3).map(k => `${k.metric_name}: ${k.metric_value} ${k.unit}`).join('; ')}.`
              : `Operational KPI breakdown is currently unavailable in operational_kpis for ${comp.symbol}; financials rely on audited statements.`,
          ],
          metrics: [
            metric('Sector', comp.sector || '—', 'TEXT', 'TTM', null, 'Company Master'),
            metric('Industry', comp.industry || '—', 'TEXT', 'TTM', null, 'Company Master'),
          ],
        },
        unitEconomics: {
          id: 'unitEconomics',
          title: '3. Operating Model & Unit Economics',
          summary: isLender
            ? 'Capital adequacy, leverage, and return on equity profile for a financial lender.'
            : 'Margin structure, capital efficiency (ROE), and balance-sheet leverage.',
          bullets: [
            isLender
              ? `Operating margin (OPM) is marked inapplicable (—) for Financial Lender archetypes; evaluation centers on ROE (${roe ?? '—'}%) and equity base (₹${latestEquity.toFixed(2)} Cr).`
              : `Latest FY operating margin (OPM) is ${latestOpm ?? '—'}% with ROE of ${roe ?? '—'}%.`,
            `Borrowings stand at ₹${latestDebt ?? '—'} Cr against shareholder equity of ₹${latestEquity.toFixed(2)} Cr (Debt/Equity: ${debtToEquity ?? '—'}x).`,
          ],
          metrics: [
            metric(
              'Operating Margin (OPM)',
              isLender ? null : latestOpm,
              '%',
              'FY',
              isLender ? 'Inapplicable for Financial Lender archetype.' : null,
            ),
            metric('Return on Equity (ROE)', roe, '%', 'FY', 'Net Profit / Total Equity.'),
            metric('Debt / Equity', debtToEquity, 'x', 'FY', 'Borrowings / Total Equity.'),
          ],
        },
        cashEngine: {
          id: 'cashEngine',
          title: '4. Revenue, Margins & Cash Engine',
          summary: `Historical compounding across ${annuals.length} annual periods (${historyWindow}) and cash conversion quality.`,
          bullets: [
            `Revenue grew from ₹${earliestSales ?? '—'} Cr (${earliest.period_name}) to ₹${latestSales ?? '—'} Cr (${latest.period_name}), a ${salesCagr ?? '—'}% CAGR.`,
            `Operating cash flow in ${latest.period_name} was ₹${latestOcf ?? '—'} Cr (OCF/PAT conversion: ${ocfToPat ?? '—'}%).`,
          ],
          metrics: [
            metric(`${annuals.length}Y Revenue CAGR`, salesCagr, '%', 'MULTI_YEAR'),
            metric(`${annuals.length}Y PAT CAGR`, patCagr, '%', 'MULTI_YEAR'),
            metric('Operating Cash Flow', latestOcf, 'INR_CR', 'FY'),
          ],
        },
        competitiveMoat: {
          id: 'competitiveMoat',
          title: '5. Competitive Moat & Market Forces',
          summary: 'Profitability durability, institutional ownership signal, and valuation multiple.',
          bullets: [
            sh
              ? `Latest shareholding (${sh.quarter_end}): Promoter ${sh.promoter_holding}%, FII ${sh.fii_holding}%, DII ${sh.dii_holding}%.`
              : 'Shareholding pattern data is not yet recorded for this issuer.',
            `Market prices ${comp.symbol} at ${pe ?? '—'}x latest FY earnings with ROE of ${roe ?? '—'}%.`,
          ],
          metrics: [
            metric('Promoter Holding', sh ? numOrNull(sh.promoter_holding) : null, '%', 'QTR', sh ? null : 'Shareholding pattern unavailable.', 'NSE_SHP', sh?.quarter_end ?? null),
            metric('FII + DII Holding', sh ? Number(((numOrNull(sh.fii_holding) ?? 0) + (numOrNull(sh.dii_holding) ?? 0)).toFixed(2)) : null, '%', 'QTR', sh ? null : 'Shareholding pattern unavailable.', 'NSE_SHP', sh?.quarter_end ?? null),
            metric('P/E (FY PAT)', pe, 'x', 'FY', 'Market Cap / Latest FY Net Profit.'),
          ],
        },
        thesisBreakers: {
          id: 'thesisBreakers',
          title: '6. Thesis Breakers & Watchpoints',
          summary: 'Key verifiable fundamental watchpoints and data-completeness boundaries.',
          bullets: [
            isLender
              ? `Return & spread watchpoint: Monitor ROE (${roe ?? '—'}%) and net profit resilience across credit cycles.`
              : `Margin watchpoint: Monitor any sustained compression below ${latestOpm ?? 'reported'}% OPM or ROE contraction below ${roe ?? 'reported'}%.`,
            `Cash & leverage watchpoint: Track ${latestPat !== null && latestPat <= 0 ? 'operating cash flow trajectory (PAT was non-positive)' : `OCF/PAT conversion (${ocfToPat ?? '—'}%)`} and borrowings (₹${latestDebt ?? '—'} Cr) on future ${accountingBasis.toLowerCase()} filings.`,
            annuals.length < 5
              ? `Data coverage watchpoint: Only ${annuals.length} annual periods are currently stored; multi-year averages may shift as history expands.`
              : `Coverage note: Analysis spans ${annuals.length} reported annual periods through ${asOfDate}.`,
          ],
          metrics: [
            metric('Total Borrowings', latestDebt, 'INR_CR', 'FY'),
            metric('OCF / PAT', ocfToPat, '%', 'FY'),
            metric('Reported Annual Periods', annuals.length, 'FYs', 'MULTI_YEAR'),
          ],
        },
      },
      disclaimer: EDUCATIONAL_DISCLAIMER,
    };

    await CaseStudyService.upsertCaseStudy({
      companyId: comp.id,
      symbol: comp.symbol,
      archetype,
      status: 'PUBLISHED',
      asOfDate,
      accountingBasis,
      fiscalBasis: 'MULTI_YEAR',
      source: src,
      content,
    });

    const saved = await CaseStudyService.getBySymbol(comp.symbol);
    if (!saved.published) throw new Error('Case study failed post-upsert readback.');
    return saved.caseStudy;
  }
}
