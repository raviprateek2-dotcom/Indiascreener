import { z } from 'zod';
import { buildCaseStudyAnalysis, type AnnualCaseStudyStatement } from './caseStudyAnalysis.js';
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

const CaseStudyFigureSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('flow'), title: z.string().min(1), note: z.string().min(1),
    entries: z.array(z.object({ label: z.string().min(1), detail: z.string().min(1) })).min(2).max(8),
  }),
  z.object({
    kind: z.literal('bars'), title: z.string().min(1), note: z.string().min(1),
    unit: z.enum(['INR_CR', '%']),
    entries: z.array(z.object({
      label: z.string().min(1), value: z.number().finite().nonnegative(), detail: z.string().min(1).optional(),
    })).min(2).max(8),
  }),
]);

export type CaseStudyFigure = z.infer<typeof CaseStudyFigureSchema>;

export const CaseStudyBlockSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string().min(1),
  bullets: z.array(z.string().min(1)).min(1).max(6),
  metrics: z.array(CaseStudyMetricSchema).min(1).max(6),
  figures: z.array(CaseStudyFigureSchema).max(4).optional(),
  sources: z.array(z.object({
    title: z.string().min(1),
    url: z.string().url().startsWith('https://'),
  })).max(6).optional(),
});

export const CaseStudyContentSchema = z.object({
  analysisVersion: z.literal(2).optional(),
  briefingThrough: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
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
  return `case-study:v2:${symbol.toUpperCase()}`;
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

  static async buildFromDb(symbol: string) {
    const cleanSymbol = symbol.trim().toUpperCase();
    const compRes = await pool.query<{
      id: number;
      symbol: string;
      name: string;
      sector: string;
      industry: string;
      about: string | null;
    }>(
      `SELECT id, symbol, name, sector, industry, about
       FROM companies WHERE UPPER(symbol) = $1 LIMIT 1`,
      [cleanSymbol],
    );
    const comp = compRes.rows[0];
    if (!comp) throw new Error(`Company ${cleanSymbol} not found in companies table.`);

    const archetype = detectCompanyArchetype(comp.sector, comp.industry);
    const annRes = await pool.query<AnnualCaseStudyStatement & { reporting_type: 'standalone' | 'consolidated' }>(
      `WITH preferred AS (
         SELECT LOWER(reporting_type) AS basis
         FROM financial_statements
         WHERE company_id = $1 AND LOWER(statement_type) = 'annual'
           AND LOWER(reporting_type) IN ('consolidated', 'standalone')
         ORDER BY period_end DESC, (LOWER(reporting_type) = 'consolidated') DESC
         LIMIT 1
       )
       SELECT DISTINCT ON (fs.period_end) fs.period_end::text, sales::text, net_profit::text,
              equity_capital::text, reserves::text, borrowings::text, cf_operating::text, source,
              preferred.basis AS reporting_type
       FROM financial_statements fs JOIN preferred ON LOWER(fs.reporting_type) = preferred.basis
       WHERE company_id = $1 AND LOWER(statement_type) = 'annual'
       ORDER BY fs.period_end ASC, fs.ingested_at DESC NULLS LAST, fs.id DESC`,
      [comp.id],
    );
    const latest = annRes.rows.at(-1);
    if (!latest) throw new Error('No annual financial statements found for ' + comp.symbol + '.');
    const accountingBasis: z.infer<typeof AccountingBasisSchema> = latest.reporting_type === 'standalone' ? 'STANDALONE' : 'CONSOLIDATED';
    const { asOfDate, source, content } = buildCaseStudyAnalysis({
      company: comp,
      accountingBasis,
      archetype,
      annuals: annRes.rows,
    });

    return {
      companyId: comp.id,
      symbol: comp.symbol,
      archetype,
      asOfDate,
      accountingBasis,
      fiscalBasis: 'MULTI_YEAR' as const,
      source,
      content: CaseStudyContentSchema.parse(content),
    };
  }

  static async buildAndPublishFromDb(symbol: string): Promise<CompanyCaseStudyRecord> {
    const generated = await CaseStudyService.buildFromDb(symbol);
    await CaseStudyService.upsertCaseStudy({ ...generated, status: 'PUBLISHED' });
    const saved = await CaseStudyService.getBySymbol(generated.symbol);
    if (!saved.published) throw new Error('Case study failed post-upsert readback.');
    return saved.caseStudy;
  }
}
