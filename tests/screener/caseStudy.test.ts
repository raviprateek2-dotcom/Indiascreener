import { describe, it, expect } from "vitest";
import {
  CaseStudyContentSchema,
  CompanyCaseStudyRecordSchema,
  detectCompanyArchetype,
  EDUCATIONAL_DISCLAIMER,
} from "../../src/screener/analytics/caseStudyService.js";
import {
  buildCaseStudyAnalysis,
  type AnnualCaseStudyStatement,
} from "../../src/screener/analytics/caseStudyAnalysis.js";
import { parseBatchArgs } from "../../src/screener/ingestion/caseStudyBatch.js";

describe("MBA Company Case Study Contracts & Archetypes", () => {
  it("detects FINANCIAL_LENDER vs NON_FINANCIAL_OPERATING accurately", () => {
    expect(
      detectCompanyArchetype("Financial Services", "Private Sector Bank"),
    ).toBe("FINANCIAL_LENDER");
    expect(detectCompanyArchetype("Banking", "Public Sector Bank")).toBe(
      "FINANCIAL_LENDER",
    );
    expect(
      detectCompanyArchetype(
        "Information Technology",
        "Computers - Software & Consulting",
      ),
    ).toBe("NON_FINANCIAL_OPERATING");
  });

  it("validates a 3-card snapshot + 6 MBA blocks payload with explicit provenance", () => {
    const metric = (label: string, value: number | null, unit: string) => ({
      label,
      value,
      unit,
      asOfDate: "2026-03-31",
      accountingBasis: "CONSOLIDATED" as const,
      fiscalBasis: "FY" as const,
      source: "NSE_XBRL",
      tooltip: value === null ? "Inapplicable metric" : null,
    });

    const block = (id: string, title: string) => ({
      id,
      title,
      summary: `${title} summary`,
      bullets: ["Key observation from reported filings"],
      metrics: [metric("Revenue", 240893, "INR_CR")],
    });

    const parsed = CompanyCaseStudyRecordSchema.parse({
      symbol: "TCS",
      companyName: "Tata Consultancy Services Ltd",
      sector: "Information Technology",
      industry: "Computers - Software",
      archetype: "NON_FINANCIAL_OPERATING",
      status: "PUBLISHED",
      asOfDate: "2026-03-31",
      accountingBasis: "CONSOLIDATED",
      fiscalBasis: "MULTI_YEAR",
      source: "NSE_XBRL",
      content: CaseStudyContentSchema.parse({
        executiveSnapshot: [
          metric("10Y Revenue CAGR", 9.8, "%"),
          metric("Operating Margin (OPM)", 24.6, "%"),
          metric("OCF / Net Profit Conversion", 102.3, "%"),
        ],
        blocks: {
          coreThesis: block("coreThesis", "1. Core Thesis & Strategic Tension"),
          valueChain: block("valueChain", "2. What It Does & Value Chain"),
          unitEconomics: block(
            "unitEconomics",
            "3. Operating Model & Unit Economics",
          ),
          cashEngine: block("cashEngine", "4. Revenue, Margins & Cash Engine"),
          competitiveMoat: block(
            "competitiveMoat",
            "5. Competitive Moat & Market Forces",
          ),
          thesisBreakers: block(
            "thesisBreakers",
            "6. Thesis Breakers & Watchpoints",
          ),
        },
        disclaimer: EDUCATIONAL_DISCLAIMER,
      }),
      generatedAt: "2026-12-16T00:00:00Z",
      updatedAt: "2026-12-16T00:00:00Z",
    });

    expect(parsed.content.executiveSnapshot).toHaveLength(3);
    expect(Object.keys(parsed.content.blocks)).toHaveLength(6);
  });

  it("parses batch CLI flags (--symbol, --limit, --stale-only)", () => {
    expect(parseBatchArgs(["--symbol", "tcs"])).toEqual({ symbol: "TCS" });
    expect(parseBatchArgs(["--limit", "25", "--stale-only"])).toEqual({
      limit: 25,
      staleOnly: true,
    });
  });
});

describe("Case-study financial interpretation", () => {
  const annual = (
    period_end: string,
    overrides: Partial<AnnualCaseStudyStatement> = {},
  ): AnnualCaseStudyStatement => ({
    period_end,
    sales: "100",
    net_profit: "20",
    equity_capital: "10",
    reserves: "90",
    borrowings: "30",
    cf_operating: "18",
    source: "ANNUAL_RESULTS",
    ...overrides,
  });
  const build = (
    annuals: readonly AnnualCaseStudyStatement[],
    symbol = "TEST",
    archetype = "NON_FINANCIAL_OPERATING" as
      | "NON_FINANCIAL_OPERATING"
      | "FINANCIAL_LENDER",
  ) =>
    CaseStudyContentSchema.parse(
      buildCaseStudyAnalysis({
        company: { symbol, name: "Test Company", about: null },
        accountingBasis: "CONSOLIDATED",
        archetype,
        annuals,
      }).content,
    );

  it("uses elapsed fiscal years for growth and withholds comparisons across an annual reporting gap", () => {
    const study = build([
      annual("2021-03-31"),
      annual("2024-03-31", { sales: "133.1", equity_capital: null }),
    ]);
    expect(
      study.blocks.cashEngine.metrics.find(
        (metric) => metric.label === "Revenue CAGR",
      ),
    ).toMatchObject({ value: 10 });
    expect(
      study.blocks.coreThesis.metrics.find(
        (metric) => metric.label === "Profit change YoY",
      ),
    ).toMatchObject({ value: null });
    expect(
      study.blocks.unitEconomics.metrics.find(
        (metric) => metric.label === "Return on average equity",
      ),
    ).toMatchObject({ value: null });
  });

  it("uses average equity and leaves non-positive earnings out of cash conversion", () => {
    const study = build([
      annual("2024-03-31"),
      annual("2025-03-31", { net_profit: "-20", reserves: "140" }),
    ]);
    expect(
      study.blocks.unitEconomics.metrics.find(
        (metric) => metric.label === "Return on average equity",
      ),
    ).toMatchObject({ value: -16 });
    expect(
      study.blocks.cashEngine.metrics.find(
        (metric) => metric.label === "Operating cash flow / profit",
      ),
    ).toMatchObject({ value: null });
    const lender = build([annual("2025-03-31")], "BANK", "FINANCIAL_LENDER");
    expect(
      lender.blocks.cashEngine.metrics.map((metric) => metric.label),
    ).not.toContain("Operating cash flow / profit");
  });

  it("ties the ABB analysis and issuer sources to the matching reporting period", () => {
    const abb = build([annual("2025-12-31")], "ABB");
    expect(abb.briefingThrough).toBe("2026-09-30");
    expect(abb.blocks.coreThesis.summary).toContain(
      "Electrification and Motion",
    );
    expect(abb.blocks.coreThesis.metrics).toContainEqual(
      expect.objectContaining({ value: 12927, asOfDate: "2026-09-30" }),
    );
    expect(abb.blocks.coreThesis.sources?.[0]?.url).toMatch(
      /^https:\/\/new\.abb\.com\//,
    );
    const mix = abb.blocks.valueChain.figures?.[0];
    expect(
      mix?.kind === "bars" &&
        mix.entries.reduce((sum, entry) => sum + entry.value, 0),
    ).toBeCloseTo(13202.73);
    expect(abb.blocks.cashEngine.figures?.[0]?.kind).toBe("flow");
    expect(
      build([annual("2026-12-31")], "ABB").blocks.coreThesis.sources,
    ).toBeUndefined();
  });
});
