import { randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  resolveEntitiesFromQuestion,
  resolvePeriodAndBasis,
  runConversationalResearch,
  saveResearchThread,
  getResearchThread,
} from "../../src/screener/application/researchChat.js";
import * as dbPool from "../../src/screener/db/pool.js";
import * as researchTools from "../../src/screener/application/researchTools.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function registerConversationalResearchPlannerCases1() {
  it("resolves multi-company aliases, follow-up replace/add, period, and basis", async () => {
    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      _sql: string,
      params?: unknown[],
    ) => {
      const sym = String(params?.[0] ?? "");
      if (sym === "HDFCBANK")
        return {
          rows: [
            {
              symbol: "HDFCBANK",
              name: "HDFC Bank Ltd",
              sector: "Financial Services",
              industry: "Private Sector Bank",
            },
          ],
        };
      if (sym === "ICICIBANK")
        return {
          rows: [
            {
              symbol: "ICICIBANK",
              name: "ICICI Bank Ltd",
              sector: "Financial Services",
              industry: "Private Sector Bank",
            },
          ],
        };
      if (sym === "SBIN")
        return {
          rows: [
            {
              symbol: "SBIN",
              name: "State Bank of India",
              sector: "Financial Services",
              industry: "Public Sector Bank",
            },
          ],
        };
      if (sym === "TCS")
        return {
          rows: [
            {
              symbol: "TCS",
              name: "Tata Consultancy Services Ltd",
              sector: "Information Technology",
              industry: "IT Services",
            },
          ],
        };
      return { rows: [] };
    }) as never);

    const first = await resolveEntitiesFromQuestion(
      "Compare HDFC Bank and ICICI Bank on ROE and valuation",
      [],
    );
    expect(first.entities.map((e) => e.symbol)).toEqual([
      "HDFCBANK",
      "ICICIBANK",
    ]);
    expect(first.entities.every((e) => e.isLender)).toBe(true);

    // Follow-up without restating companies
    const followUp = await resolveEntitiesFromQuestion(
      "Now compare their net interest margins for the same period",
      first.entities,
    );
    expect(followUp.entities.map((e) => e.symbol)).toEqual([
      "HDFCBANK",
      "ICICIBANK",
    ]);

    // Replace company
    const replaced = await resolveEntitiesFromQuestion(
      "Replace ICICI Bank with SBI",
      first.entities,
    );
    expect(replaced.entities.map((e) => e.symbol)).toEqual([
      "HDFCBANK",
      "SBIN",
    ]);

    // Period & basis overrides
    const p1 = resolvePeriodAndBasis("Show 5 year trend on standalone basis");
    expect(p1.period.kind).toBe("MULTI_YEAR");
    expect(p1.period.years).toBe(5);
    expect(p1.basis).toBe("standalone");
  });

  it("scopes threads per userId and refuses cross-user access", async () => {
    const tid = randomUUID();
    await saveResearchThread({
      threadId: tid,
      userId: 101,
      context: {
        entities: [
          {
            symbol: "TCS",
            name: "TCS",
            sector: "IT",
            industry: "IT",
            isLender: false,
          },
        ],
        period: { kind: "TTM", label: "TTM", years: 5 },
        basis: "consolidated",
        metrics: ["overview"],
      },
      turns: [],
      updatedAt: new Date().toISOString(),
    });
    expect(await getResearchThread(101, tid)).not.toBeNull();
    expect(await getResearchThread(202, tid)).toBeNull();
  });
}

function registerConversationalResearchPlannerCases2() {
  it("produces cited comparison table, lender NIM note, and filters invalid model evidence IDs", async () => {
    vi.stubEnv("INDISCREENER_AI_PROVIDER", "groq");
    vi.stubEnv(
      "INDISCREENER_AI_MODELS",
      "openai/gpt-oss-120b,qwen/qwen3.8-27b",
    );
    vi.stubEnv("GROQ_API_KEY", "groq-test-only");

    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      _sql: string,
      params?: unknown[],
    ) => {
      const sym = String(params?.[0] ?? "");
      if (sym === "HDFCBANK")
        return {
          rows: [
            {
              symbol: "HDFCBANK",
              name: "HDFC Bank Ltd",
              sector: "Financial Services",
              industry: "Private Sector Bank",
            },
          ],
        };
      if (sym === "ICICIBANK")
        return {
          rows: [
            {
              symbol: "ICICIBANK",
              name: "ICICI Bank Ltd",
              sector: "Financial Services",
              industry: "Private Sector Bank",
            },
          ],
        };
      return { rows: [] };
    }) as never);

    vi.spyOn(researchTools, "executeMcpTool").mockImplementation(
      async (tool, args) => {
        const sym = String(
          (args as Record<string, unknown>).symbol ?? "HDFCBANK",
        );
        if (tool === "get_company_snapshot") {
          return {
            ok: true,
            tool,
            data: {
              symbol: sym,
              current_price: sym === "HDFCBANK" ? 1720 : 1290,
              market_cap: sym === "HDFCBANK" ? 1310000 : 910000,
              roe: sym === "HDFCBANK" ? 16.5 : 18.2,
              pe_ratio: sym === "HDFCBANK" ? 18.4 : 19.1,
              price_to_book: sym === "HDFCBANK" ? 2.6 : 3.1,
            },
            provenance: {
              as_of_date: "2026-12-11",
              fiscal_basis: "TTM",
              accounting_basis: "CONSOLIDATED",
              unit: "INR",
              exchange: "BOTH",
              source: "NSE_BHAVCOPY",
              is_provisional: false,
            },
          } as never;
        }
        return {
          ok: true,
          tool,
          data: {
            statements: [
              {
                fiscal_year: 2026,
                period_end: "2026-03-31",
                sales: 348615,
                operating_profit: 110000,
                interest: 140000,
                source: "BSE_XBRL",
              },
            ],
          },
          provenance: {
            as_of_date: "2026-03-31",
            fiscal_basis: "FY",
            accounting_basis: "CONSOLIDATED",
            unit: "INR_CR",
            exchange: "BOTH",
            source: "BSE_XBRL",
            is_provisional: false,
          },
        } as never;
      },
    );

    const fetcher = vi.fn(async () =>
      Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                answer:
                  "ICICI Bank has higher ROE at 18.2% [E6] vs HDFC Bank at 16.5% [E5].",
                citedEvidenceIds: ["E5", "E6", "E999"],
                followUpSuggestions: [
                  "Now compare their net interest margins for the same period",
                ],
              }),
            },
          },
        ],
      }),
    );

    const res = await runConversationalResearch(
      7,
      {
        question: "Compare HDFC Bank and ICICI Bank on ROE and valuation",
        model: "openai/gpt-oss-120b",
        requestId: randomUUID(),
      },
      undefined,
      fetcher as unknown as typeof fetch,
    );

    expect(res.needsClarification).toBe(false);
    expect(res.model).toBe("openai/gpt-oss-120b");
    expect(res.table?.columns).toEqual(["Metric", "HDFCBANK", "ICICIBANK"]);
    expect(res.citations.some((c) => c.id === "E999")).toBe(false);
    expect(res.citations.length).toBeGreaterThan(0);
  });
}

describe("Conversational Research Planner & Evidence Engine", () => {
  registerConversationalResearchPlannerCases1();
  registerConversationalResearchPlannerCases2();
});

function registerConversationalResearchClarificationCases1() {
  it("asks for clarification when an ambiguous company name matches multiple listings", async () => {
    vi.stubEnv("INDISCREENER_AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-key");
    vi.stubEnv("INDISCREENER_AI_MODELS", "openai/gpt-oss-120b");

    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      sql: string,
    ) => {
      if (sql.includes("LIKE")) {
        return {
          rows: [
            { symbol: "TCS", name: "Tata Consultancy Services Ltd" },
            { symbol: "TATAMOTORS", name: "Tata Motors Ltd" },
          ],
        };
      }
      return { rows: [] };
    }) as never);

    const res = await runConversationalResearch(7, {
      question: "Analyze Tata",
      model: "openai/gpt-oss-120b",
      requestId: randomUUID(),
    });

    expect(res.needsClarification).toBe(true);
    expect(res.clarificationPrompt).toContain("TATA");
    expect(res.suggestedQueries.length).toBeGreaterThanOrEqual(2);
  });
}

function registerConversationalResearchClarificationCases2() {
  it("extracts filing-backed text and title-only citations from search_filings_and_concalls", async () => {
    vi.stubEnv("INDISCREENER_AI_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "test-key");
    vi.stubEnv("INDISCREENER_AI_MODELS", "openai/gpt-oss-120b");

    // Entity resolution can perform more than one lookup; an offline fixture
    // must never fall through to an actual database for an unrelated token.
    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      _sql: string,
      params: unknown[] = [],
    ) => ({
      rows:
        params[0] === "TCS"
          ? [
              {
                symbol: "TCS",
                name: "Tata Consultancy Services Ltd",
                sector: "Information Technology",
                industry: "IT",
              },
            ]
          : [],
    })) as never);

    vi.spyOn(researchTools, "executeMcpTool").mockImplementation(
      async (tool) => {
        if (tool === "get_company_snapshot") {
          return {
            ok: true,
            tool,
            data: { symbol: "TCS", pe_ratio: 18.5, roe: 48.3 },
            provenance: {
              as_of_date: "2026-12-11",
              fiscal_basis: "TTM",
              accounting_basis: "CONSOLIDATED",
              unit: "INR",
              exchange: "BOTH",
              source: "NSE_BHAVCOPY",
              is_provisional: false,
            },
          } as never;
        }
        if (tool === "search_filings_and_concalls") {
          return {
            ok: true,
            tool,
            data: {
              symbol: "TCS",
              query: "margins",
              filings: [
                {
                  category: "CONCALL_TRANSCRIPT",
                  title: "TCS Q2 FY2027 earnings call transcript",
                  date: "2026-10-08",
                  url: "https://www.tcs.com/ir/q2.pdf",
                  match_kind: "text",
                  excerpt: "Operating margins expanded 40 bps sequentially.",
                  citation: {
                    url: "https://www.tcs.com/ir/q2.pdf",
                    chunk: 2,
                    source: "ISSUER",
                    as_of_date: "2026-10-08",
                  },
                },
                {
                  category: "ANNOUNCEMENT",
                  title: "TCS Board Meeting Notice",
                  date: "2026-10-01",
                  url: "https://www.bseindia.com/notice.pdf",
                  match_kind: "title",
                  excerpt: null,
                  citation: {
                    url: "https://www.bseindia.com/notice.pdf",
                    chunk: null,
                    source: "BSE",
                    as_of_date: "2026-10-01",
                  },
                },
              ],
            },
            provenance: {
              as_of_date: "2026-10-08",
              fiscal_basis: "QTR",
              accounting_basis: "CONSOLIDATED",
              unit: "COUNT",
              exchange: "BOTH",
              source: "FILINGS",
              is_provisional: false,
            },
          } as never;
        }
        return {
          ok: true,
          tool,
          data: {},
          provenance: {
            as_of_date: "2026-12-11",
            fiscal_basis: "TTM",
            accounting_basis: "CONSOLIDATED",
            unit: "INR",
            exchange: "BOTH",
            source: "TEST",
            is_provisional: false,
          },
        } as never;
      },
    );

    const fetcher = vi.fn(async () =>
      Response.json({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                answer:
                  "TCS Q2 FY2027 transcript notes operating margin expansion [E1].",
                citedEvidenceIds: ["E1", "E2"],
                followUpSuggestions: ["Show TCS 5-year ROE trend"],
              }),
            },
          },
        ],
      }),
    );

    const res = await runConversationalResearch(
      7,
      {
        question: "What did TCS concall filings say about margins?",
        model: "openai/gpt-oss-120b",
        requestId: randomUUID(),
      },
      undefined,
      fetcher as unknown as typeof fetch,
    );

    const textFiling = res.citations.find(
      (c) => c.metric === "filing" && !c.isTitleOnly,
    );
    const titleFiling = res.citations.find(
      (c) => c.metric === "filing" && c.isTitleOnly,
    );
    expect(textFiling?.chunkOrdinal).toBe(2);
    expect(textFiling?.sourceUrl).toBe("https://www.tcs.com/ir/q2.pdf");
    expect(titleFiling?.chunkOrdinal).toBeNull();
    expect(titleFiling?.isTitleOnly).toBe(true);
  });
}

describe("Conversational Research Clarification & Filing Citations", () => {
  registerConversationalResearchClarificationCases1();
  registerConversationalResearchClarificationCases2();
});
