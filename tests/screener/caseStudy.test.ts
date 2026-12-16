import { describe, it, expect } from 'vitest';
import {
  CaseStudyContentSchema,
  CompanyCaseStudyRecordSchema,
  detectCompanyArchetype,
  EDUCATIONAL_DISCLAIMER,
} from '../../src/screener/analytics/caseStudyService.js';
import { parseBatchArgs } from '../../src/screener/ingestion/caseStudyBatch.js';

describe('MBA Company Case Study Contracts & Archetypes', () => {
  it('detects FINANCIAL_LENDER vs NON_FINANCIAL_OPERATING accurately', () => {
    expect(detectCompanyArchetype('Financial Services', 'Private Sector Bank')).toBe('FINANCIAL_LENDER');
    expect(detectCompanyArchetype('Banking', 'Public Sector Bank')).toBe('FINANCIAL_LENDER');
    expect(detectCompanyArchetype('Information Technology', 'Computers - Software & Consulting')).toBe('NON_FINANCIAL_OPERATING');
  });

  it('validates a 3-card snapshot + 6 MBA blocks payload with explicit provenance', () => {
    const metric = (label: string, value: number | null, unit: string) => ({
      label,
      value,
      unit,
      asOfDate: '2026-03-31',
      accountingBasis: 'CONSOLIDATED' as const,
      fiscalBasis: 'FY' as const,
      source: 'NSE_XBRL',
      tooltip: value === null ? 'Inapplicable metric' : null,
    });

    const block = (id: string, title: string) => ({
      id,
      title,
      summary: `${title} summary`,
      bullets: ['Key observation from reported filings'],
      metrics: [metric('Revenue', 240893, 'INR_CR')],
    });

    const parsed = CompanyCaseStudyRecordSchema.parse({
      symbol: 'TCS',
      companyName: 'Tata Consultancy Services Ltd',
      sector: 'Information Technology',
      industry: 'Computers - Software',
      archetype: 'NON_FINANCIAL_OPERATING',
      status: 'PUBLISHED',
      asOfDate: '2026-03-31',
      accountingBasis: 'CONSOLIDATED',
      fiscalBasis: 'MULTI_YEAR',
      source: 'NSE_XBRL',
      content: CaseStudyContentSchema.parse({
        executiveSnapshot: [
          metric('10Y Revenue CAGR', 9.8, '%'),
          metric('Operating Margin (OPM)', 24.6, '%'),
          metric('OCF / Net Profit Conversion', 102.3, '%'),
        ],
        blocks: {
          coreThesis: block('coreThesis', '1. Core Thesis & Strategic Tension'),
          valueChain: block('valueChain', '2. What It Does & Value Chain'),
          unitEconomics: block('unitEconomics', '3. Operating Model & Unit Economics'),
          cashEngine: block('cashEngine', '4. Revenue, Margins & Cash Engine'),
          competitiveMoat: block('competitiveMoat', '5. Competitive Moat & Market Forces'),
          thesisBreakers: block('thesisBreakers', '6. Thesis Breakers & Watchpoints'),
        },
        disclaimer: EDUCATIONAL_DISCLAIMER,
      }),
      generatedAt: '2026-12-16T00:00:00Z',
      updatedAt: '2026-12-16T00:00:00Z',
    });

    expect(parsed.content.executiveSnapshot).toHaveLength(3);
    expect(Object.keys(parsed.content.blocks)).toHaveLength(6);
  });

  it('parses batch CLI flags (--symbol, --limit, --stale-only)', () => {
    expect(parseBatchArgs(['--symbol', 'tcs'])).toEqual({ symbol: 'TCS' });
    expect(parseBatchArgs(['--limit', '25', '--stale-only'])).toEqual({ limit: 25, staleOnly: true });
  });
});
