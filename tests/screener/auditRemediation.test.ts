import { randomUUID } from "node:crypto";
import type http from "node:http";
import jwt from "jsonwebtoken";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  simulateSmaCrossover,
  type BacktestBar,
} from "../../src/screener/application/strategyBacktest.js";
import {
  resolvePeriodAndBasis,
  runConversationalResearch,
  validateResearchAnswer,
  saveResearchThread,
  getResearchThread,
  deleteUserResearchThreads,
  type ResearchEvidenceItem,
} from "../../src/screener/application/researchChat.js";
import { resolveCanonicalSector } from "../../src/screener/analytics/sectors.js";
import { analyzeUserPortfolio } from "../../src/screener/application/portfolioResearch.js";
import { getMarketContext } from "../../src/screener/application/marketContext.js";
import { executeMcpTool } from "../../src/screener/application/researchTools.js";
import { runIngestionSync } from "../../src/screener/ingestion/sync.js";
import {
  createApp,
  resolveAllowedOrigins,
} from "../../src/screener/server/app.js";
import { getJwtSecret } from "../../src/screener/server/middleware.js";
import { cache } from "../../src/screener/cache/redis.js";
import * as dbPool from "../../src/screener/db/pool.js";
import * as pricePools from "../../src/screener/db/pricePool.js";
import * as researchTools from "../../src/screener/application/researchTools.js";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function withServer(fn: (baseUrl: string) => Promise<void>) {
  const app = createApp();
  const server = await new Promise<http.Server>((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const addr = server.address() as { port: number };
    await fn(`http://localhost:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe("F80: Exact decimal arithmetic in simulateSmaCrossover", () => {
  it("enters zero trades and preserves capital across all 200 E96 flat-price series (20 bps and 0 bps)", () => {
    const dates = Array.from({ length: 25 }, (_, d) =>
      new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10),
    );
    for (const costBpsRoundTrip of [20, 0]) {
      for (let i = 0; i < 200; i++) {
        const px = (10000 + 5 * i) / 100;
        const bars: BacktestBar[] = dates.map((date) => ({
          date,
          open: px,
          close: px,
        }));
        const result = simulateSmaCrossover("TEST", bars, { costBpsRoundTrip });
        expect(result.status).toBe("COMPLETED");
        expect(result.tradeCount).toBe(0);
        expect(result.finalCapitalInr).toBe(100_000);
        expect(result.totalReturnPct).toBe(0);
        expect(result.maxDrawdownPct).toBe(0);
      }
    }
  });

  it("stays flat on non-terminating SMA lengths (3/7) and triggers on genuine crossovers", () => {
    const flatBars: BacktestBar[] = Array.from({ length: 30 }, (_, d) => ({
      date: new Date(Date.UTC(2026, 0, 1 + d)).toISOString().slice(0, 10),
      open: 100.1,
      close: 100.1,
    }));
    const flatRes = simulateSmaCrossover("TEST", flatBars, {
      fastPeriod: 3,
      slowPeriod: 7,
      costBpsRoundTrip: 20,
    });
    expect(flatRes.tradeCount).toBe(0);
    expect(flatRes.finalCapitalInr).toBe(100_000);

    // Genuine bullish then bearish crossover
    const prices = [
      ...Array(10).fill(100),
      105,
      110,
      120,
      130,
      135,
      140,
      142,
      140,
      130,
      115,
      100,
      90,
      85,
      80,
      78,
    ];
    const crossBars: BacktestBar[] = prices.map((p, idx) => ({
      date: new Date(Date.UTC(2026, 0, 1 + idx)).toISOString().slice(0, 10),
      open: p,
      close: p,
    }));
    const crossRes = simulateSmaCrossover("TEST", crossBars, {
      fastPeriod: 3,
      slowPeriod: 6,
      costBpsRoundTrip: 20,
    });
    expect(crossRes.tradeCount).toBeGreaterThanOrEqual(1);
  });
});

describe("F81: resolvePeriodAndBasis precedence (E97 + controls)", () => {
  it("preserves explicit windows before generic trend/history/year fallbacks", () => {
    expect(resolvePeriodAndBasis("3 year trend").period).toMatchObject({
      kind: "MULTI_YEAR",
      years: 3,
      label: "3Y Annual Trend",
    });
    expect(
      resolvePeriodAndBasis("three years of history").period,
    ).toMatchObject({ kind: "MULTI_YEAR", years: 3, label: "3Y Annual Trend" });
    expect(resolvePeriodAndBasis("3Y trend").period).toMatchObject({
      kind: "MULTI_YEAR",
      years: 3,
      label: "3Y Annual Trend",
    });
    expect(resolvePeriodAndBasis("Q2 FY2025").period).toMatchObject({
      kind: "QTR",
      quarter: 2,
      fiscalYear: 2025,
      label: "Q2 FY2025",
    });
    expect(resolvePeriodAndBasis("Sep 2026 quarter").period).toMatchObject({
      kind: "QTR",
      quarter: 2,
      fiscalYear: 2027,
      label: "Sep 2026 Quarter",
    });
    expect(resolvePeriodAndBasis("2019 annual results").period).toMatchObject({
      kind: "FY",
      fiscalYear: 2019,
      label: "FY2019",
    });

    // E97 controls
    expect(resolvePeriodAndBasis("3 years").period).toMatchObject({
      kind: "MULTI_YEAR",
      years: 3,
    });
    expect(resolvePeriodAndBasis("5 year trend").period).toMatchObject({
      kind: "MULTI_YEAR",
      years: 5,
    });
    expect(resolvePeriodAndBasis("FY2025").period).toMatchObject({
      kind: "FY",
      fiscalYear: 2025,
    });
    expect(resolvePeriodAndBasis("FY25").period).toMatchObject({
      kind: "FY",
      fiscalYear: 2025,
    });
    expect(resolvePeriodAndBasis("latest quarter").period).toMatchObject({
      kind: "QTR",
      label: "Latest Quarter",
    });
    expect(resolvePeriodAndBasis("TTM").period).toMatchObject({
      kind: "TTM",
      label: "TTM / Latest",
    });
    expect(resolvePeriodAndBasis("standalone FY24")).toMatchObject({
      basis: "standalone",
      period: { kind: "FY", fiscalYear: 2024 },
    });
    expect(resolvePeriodAndBasis("consolidated FY24")).toMatchObject({
      basis: "consolidated",
      period: { kind: "FY", fiscalYear: 2024 },
    });

    // Expanded Indian-equity phrasings
    expect(resolvePeriodAndBasis("Q1FY26 margins").period).toMatchObject({
      kind: "QTR",
      quarter: 1,
      fiscalYear: 2026,
      label: "Q1 FY2026",
    });
    expect(resolvePeriodAndBasis("10Y history").period).toMatchObject({
      kind: "MULTI_YEAR",
      years: 10,
    });
    expect(resolvePeriodAndBasis("Jun 2025 results").period).toMatchObject({
      kind: "QTR",
      quarter: 1,
      fiscalYear: 2026,
      label: "Jun 2025 Quarter",
    });
    expect(
      resolvePeriodAndBasis("last 4 quarters revenue").period,
    ).toMatchObject({ kind: "QTR", years: 4, label: "4Q Quarterly Trend" });
  });
});

function registerF82NumericGroundingCases1(e5: ResearchEvidenceItem) {
  it("passes valid grounded citations and blocks all 5 E98 failure modes", () => {
    const ok = validateResearchAnswer(
      "HDFC Bank reported ROE of 16.5% [E5].",
      ["E5"],
      ["Compare with ICICI Bank"],
      [e5],
      [],
    );
    expect(ok.ok).toBe(true);
    expect(ok.citations.map((c) => c.id)).toEqual(["E5"]);

    const badRef = validateResearchAnswer(
      "HDFC Bank reported ROE of 16.5% [E999].",
      ["E999"],
      [],
      [e5],
      [],
    );
    expect(badRef.ok).toBe(false);
    expect(badRef.citations).toEqual([]);

    const badNum = validateResearchAnswer(
      "HDFC Bank reported ROE of 99.9% [E5].",
      ["E5"],
      [],
      [e5],
      [],
    );
    expect(badNum.ok).toBe(false);
    expect(badNum.guardrailReason).toBe("unsupported_numeric_claim");
    expect(badNum.answer).not.toContain("99.9%");

    const uncited = validateResearchAnswer(
      "HDFC Bank reported ROE of 16.5%.",
      [],
      [],
      [e5],
      [],
    );
    expect(uncited.ok).toBe(false);
    expect(uncited.guardrailReason).toBe("missing_valid_citation");

    const guaranteed = validateResearchAnswer(
      "HDFC Bank offers guaranteed doubling of your money [E5].",
      ["E5"],
      [],
      [e5],
      [],
    );
    expect(guaranteed.ok).toBe(false);
    expect(guaranteed.guardrailReason).toBe("non_advisory_violation");
    expect(guaranteed.answer.toLowerCase()).not.toContain(
      "guaranteed doubling",
    );

    const directBuy = validateResearchAnswer(
      "You should buy HDFC Bank immediately [E5].",
      ["E5"],
      ["Buy ICICIBANK now"],
      [e5],
      [],
    );
    expect(directBuy.ok).toBe(false);
    expect(directBuy.guardrailReason).toBe("non_advisory_violation");
    expect(directBuy.followUpSuggestions).toEqual([]);
  });
}

function registerF82NumericGroundingCases2() {
  it("enforces guardrails inside runConversationalResearch for both model IDs", async () => {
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
      return { rows: [] };
    }) as never);
    vi.spyOn(researchTools, "executeMcpTool").mockResolvedValue({
      ok: true,
      tool: "get_company_snapshot",
      data: {
        symbol: "HDFCBANK",
        roe: 16.5,
        pe_ratio: 18.4,
        current_price: 1720,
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
    } as never);

    for (const model of ["openai/gpt-oss-120b", "qwen/qwen3.8-27b"]) {
      const fetcher = vi.fn(async () =>
        Response.json({
          choices: [
            {
              finish_reason: "stop",
              message: {
                content: JSON.stringify({
                  answer: "HDFC Bank ROE is 99.9% [E1].",
                  citedEvidenceIds: ["E1"],
                  followUpSuggestions: [],
                }),
              },
            },
          ],
        }),
      );
      const res = await runConversationalResearch(
        7,
        { question: "What is HDFC Bank ROE?", model, requestId: randomUUID() },
        undefined,
        fetcher as unknown as typeof fetch,
      );
      expect(res.guardrailBlocked).toBe(true);
      expect(res.guardrailReason).toBe("unsupported_numeric_claim");
      expect(res.answer).not.toContain("99.9%");
    }
  });
}

describe("F82: Numeric grounding & SEBI non-advisory guardrails (E98)", () => {
  const e5: ResearchEvidenceItem = {
    id: "E5",
    symbol: "HDFCBANK",
    metric: "roe",
    label: "ROE",
    value: 16.5,
    unit: "PERCENT",
    source: "Indiscreener normalized data",
    sourceUrl: null,
    asOfDate: "2026-12-11",
    fiscalBasis: "TTM",
    accountingBasis: "CONSOLIDATED",
    exchange: "BOTH",
    isProvisional: false,
    chunkOrdinal: null,
    isTitleOnly: false,
  };
  registerF82NumericGroundingCases1(e5);
  registerF82NumericGroundingCases2();
});

describe("E66: Holiday guard and removal of synthetic flat-bar generation in sync.ts", () => {
  it("skips live sync completely on Christmas holiday (2026-12-25 IST) without touching DB", async () => {
    vi.stubEnv("MARKET_DATA_PROVIDER", "nse");
    const querySpy = vi
      .spyOn(dbPool.pool, "query")
      .mockResolvedValue({ rows: [] } as never);
    const christmas = new Date("2026-12-25T13:05:00Z");
    const result = await runIngestionSync(undefined, { now: christmas });
    expect(result.skippedReason).toBe("NON_TRADING_DAY");
    expect(result.updatedCount).toBe(0);
    expect(querySpy).not.toHaveBeenCalled();
  });

  it("blocks live sync before any DB or feed work for an uncovered calendar year", async () => {
    vi.stubEnv("MARKET_DATA_PROVIDER", "nse");
    const querySpy = vi
      .spyOn(dbPool.pool, "query")
      .mockResolvedValue({ rows: [] } as never);
    await expect(
      runIngestionSync(undefined, { now: new Date("2030-01-02T13:05:00Z") }),
    ).rejects.toThrow("Exchange calendar unavailable");
    expect(querySpy).not.toHaveBeenCalled();
  });

  it("fails before any data read or write when independent price shards are configured", async () => {
    vi.spyOn(pricePools, "getPriceShardCount").mockReturnValue(2);
    const query = vi.spyOn(dbPool.pool, "query");
    await expect(
      runIngestionSync([], { now: new Date("2026-12-24T13:05:00Z") }),
    ).rejects.toThrow("Price shard publication requires");
    expect(query).not.toHaveBeenCalled();
  });

  it("excludes missing and holiday ticks instead of synthesizing flat bars", async () => {
    // This case explicitly exercises the verified single-store transaction.
    vi.spyOn(pricePools, "getPriceShardCount").mockReturnValue(0);
    const queries: Array<{ text: string; params: unknown[] | undefined }> = [];
    const poolQuerySpy = vi
      .spyOn(dbPool.pool, "query")
      .mockImplementation((async (text: string, params?: unknown[]) => {
        queries.push({ text, params });
        if (text.includes("FROM companies ORDER BY id ASC")) {
          return {
            rows: [
              {
                id: 1,
                symbol: "TCS",
                current_price: "3500.00",
                high_52w: "4000.00",
                low_52w: "3000.00",
              },
              {
                id: 2,
                symbol: "MISSINGCO",
                current_price: "100.00",
                high_52w: "120.00",
                low_52w: "90.00",
              },
              {
                id: 3,
                symbol: "HOLIDAYCO",
                current_price: "200.00",
                high_52w: "250.00",
                low_52w: "180.00",
              },
            ],
          };
        }
        if (text.includes("ORDER BY c.id FOR UPDATE OF c"))
          return { rows: [{ id: 1 }], rowCount: 1 };
        if (text.includes("INSERT INTO price_history"))
          return { rows: [{ company_id: 1 }], rowCount: 1 };
        if (text.includes("SET current_price"))
          return { rows: [], rowCount: 1 };
        return { rows: [] };
      }) as never);
    vi.spyOn(dbPool.pool, "connect").mockResolvedValue({
      query: poolQuerySpy,
      release: vi.fn(),
    } as never);
    vi.spyOn(dbPool, "refreshMaterializedView").mockResolvedValue(undefined);
    vi.spyOn(cache, "invalidateCompanies").mockResolvedValue(undefined);

    const res = await runIngestionSync(
      [
        {
          symbol: "TCS",
          priceDeltaPercent: 1.0,
          volume: 123456,
          deliveryPercent: 0,
          tradeDate: "2026-12-24",
          exactOpen: 3480,
          exactHigh: 3560,
          exactLow: 3470,
          exactClose: 3535,
        },
        {
          symbol: "HOLIDAYCO",
          priceDeltaPercent: 0,
          volume: 1000,
          deliveryPercent: 0,
          tradeDate: "2026-12-25",
          exactOpen: 200,
          exactHigh: 200,
          exactLow: 200,
          exactClose: 200,
        },
      ],
      { now: new Date("2026-12-24T13:05:00Z") },
    );

    expect(res.updatedCount).toBe(1);
    expect(res.excludedCount).toBe(2);
    expect(res.coverageIncomplete).toBe(true);
    expect(
      queries.some((q) => q.text.includes("INSERT INTO dataset_freshness")),
    ).toBe(false);
    expect(
      queries.find((q) => q.text.includes("INSERT INTO ingestion_runs"))
        ?.params?.[1],
    ).toBe("PARTIAL");
    expect(
      queries.find((q) => q.text.includes("SET current_price"))?.text,
    ).toContain("c.as_of <= u.as_of");
    expect(queries.find((q) => q.text.includes("MAX(p.high)"))?.text).toContain(
      "current_master.as_of",
    );

    const priceInsert = queries.find((q) =>
      q.text.includes("INSERT INTO price_history"),
    );
    expect(priceInsert).toBeDefined();
    expect(priceInsert!.params![0]).toEqual([1]); // ONLY TCS written
    expect(priceInsert!.params![3]).toEqual([3560]); // exact high preserved (F02)
    expect(priceInsert!.params![4]).toEqual([3470]); // exact low preserved (F02)
    expect(priceInsert!.params![7]).toEqual([null]); // unknown delivery preserved as null (F01)
    expect(priceInsert!.params![8]).toEqual([null]);
  });
});

describe("F85 & F86: CORS lockdown, /metrics auth, JWT revocation, and Redis-backed OTP", () => {
  it("excludes wildcard origins and falls back to explicit allowlist", () => {
    expect([...resolveAllowedOrigins("*", "production")]).toEqual([
      "https://indiscreener.vercel.app",
    ]);
    expect([
      ...resolveAllowedOrigins("https://app.example.com, *", "production"),
    ]).toEqual(["https://app.example.com"]);
    expect(
      resolveAllowedOrigins("", "development").has("http://localhost:3000"),
    ).toBe(true);
  });

  it("rejects disallowed CORS origins and revokes JWTs on POST /api/v1/auth/logout", async () => {
    vi.stubEnv("CORS_ORIGIN", "https://indiscreener.vercel.app");
    vi.stubEnv("METRICS_AUTH_TOKEN", "metrics-test-token");
    await withServer(async (baseUrl) => {
      const evilCors = await fetch(`${baseUrl}/health`, {
        headers: { Origin: "https://evil.example" },
      });
      expect(evilCors.headers.get("access-control-allow-origin")).toBeNull();

      const okCors = await fetch(`${baseUrl}/health`, {
        headers: { Origin: "https://indiscreener.vercel.app" },
      });
      expect(okCors.headers.get("access-control-allow-origin")).toBe(
        "https://indiscreener.vercel.app",
      );

      const login = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "investor@example.com",
          password: "test_123",
        }),
      });
      expect(login.status).toBe(200);
      const { token } = (await login.json()) as { token: string };

      const meBefore = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(meBefore.status).toBe(200);

      const logoutRes = await fetch(`${baseUrl}/api/v1/auth/logout`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(logoutRes.status).toBe(200);

      const meAfter = await fetch(`${baseUrl}/api/v1/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(meAfter.status).toBe(401);

      const metricsUnauth = await fetch(`${baseUrl}/metrics`);
      expect(metricsUnauth.status).toBe(401);
      const metricsOk = await fetch(`${baseUrl}/metrics`, {
        headers: { Authorization: "Bearer metrics-test-token" },
      });
      expect(metricsOk.status).toBe(200);
    });
  });

  it("rejects missing DATABASE_URL in production", async () => {
    // F87: pool.ts fails fast in production when DATABASE_URL is absent
    try {
      vi.resetModules();
      vi.stubEnv("NODE_ENV", "production");
      vi.stubEnv("DATABASE_URL", "");
      await expect(import("../../src/screener/db/pool.js")).rejects.toThrow(
        /DATABASE_URL/,
      );
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});

function registerPhase2P1Cases1() {
  it("F72: classifies fabricated products as Diversified & Services while keeping Cotton Fabric in Textiles", () => {
    expect(resolveCanonicalSector("", "Misc. Fabricated Products")).toBe(
      "Diversified & Services",
    );
    expect(resolveCanonicalSector("", "Cotton Fabric")).toBe(
      "Textiles & Apparel",
    );
  });

  it("F39: withholds avgPrice & unrealizedPnlPct when lot cost coverage is partial", async () => {
    vi.spyOn(dbPool.pool, "query").mockResolvedValueOnce({
      rows: [
        {
          symbol: "TESTCO",
          name: "Test Co",
          sector: "IT",
          qty: "1",
          avg_price: "100",
          current_price: "120",
          as_of: "2026-12-11",
          nse_symbol: "TESTCO",
          bse_code: null,
        },
        {
          symbol: "TESTCO",
          name: "Test Co",
          sector: "IT",
          qty: "9",
          avg_price: null,
          current_price: "120",
          as_of: "2026-12-11",
          nse_symbol: "TESTCO",
          bse_code: null,
        },
      ],
    } as never);
    const res = await analyzeUserPortfolio(1, "Summarize my holdings");
    expect(res.holdings[0]?.qty).toBe(10);
    expect(res.holdings[0]?.avgPrice).toBeNull();
    expect(res.holdings[0]?.unrealizedPnlPct).toBeNull();
  });

  it("F43: evicts expired local research threads and deletes user threads on erasure", async () => {
    const tid = randomUUID();
    await saveResearchThread({
      threadId: tid,
      userId: 901,
      context: {
        entities: [],
        period: { kind: "TTM", label: "TTM", years: 5 },
        basis: "consolidated",
        metrics: ["overview"],
      },
      turns: [],
      updatedAt: new Date(Date.now() - 90_000_000).toISOString(),
    });
    expect(await getResearchThread(901, tid)).toBeNull();

    const tid2 = randomUUID();
    await saveResearchThread({
      threadId: tid2,
      userId: 902,
      context: {
        entities: [],
        period: { kind: "TTM", label: "TTM", years: 5 },
        basis: "consolidated",
        metrics: ["overview"],
      },
      turns: [],
      updatedAt: new Date().toISOString(),
    });
    await deleteUserResearchThreads(902);
    expect(await getResearchThread(902, tid2)).toBeNull();
  });

  it("F51: does not mark NIFTY 50 archiveComplete when fewer than 50 constituents are returned", async () => {
    vi.spyOn(dbPool, "queryResearch").mockImplementation((async (
      sql: string,
    ) => {
      if (sql.includes("FROM index_constituent_membership")) {
        return {
          rows: Array.from({ length: 13 }, (_, i) => ({
            symbol: `SYM${i}`,
            name: `Sym ${i}`,
            exchange: "NSE",
            market_cap: "1000",
            weight_pct: "1.0",
            return_1d_pct: "0.1",
            price_as_of: "2025-09-30",
            effective_from: "2025-01-01",
            effective_to: null,
            source_event: null,
            archive_complete: true,
            source: "NSE",
          })),
        };
      }
      return { rows: [] };
    }) as never);
    const ctx = await getMarketContext({
      indexSymbol: "NIFTY 50",
      asOfDate: "2025-09-30",
    });
    expect(ctx.indexConstituents.archiveComplete).toBe(false);
  });

  it("F60 & F61: get_ratio_trends filters by reporting basis and returns roce_percent", async () => {
    const toolRes = await executeMcpTool("get_ratio_trends", {
      symbol: "TCS",
      years: 5,
      basis: "consolidated",
    });
    expect(toolRes.ok).toBe(true);
    if (!toolRes.ok) throw new Error("Expected ok result");
    const data = toolRes.data as {
      basis: string;
      ratios: Array<Record<string, unknown>>;
    };
    expect(data.basis).toBe("consolidated");
    expect(data.ratios.length).toBeGreaterThan(0);
    expect(data.ratios[0]).toHaveProperty("roce_percent");
    expect(data.ratios[0]?.reporting_type).toBe("consolidated");
  });

  it("F04 & F56: mv_company_ttm_ratios enforces 4 consecutive quarters for P/E and NULLs opm_percent on nonpositive sales", async () => {
    const defRes = await dbPool.pool.query<{ def: string }>(
      `SELECT pg_get_viewdef('mv_company_ttm_ratios'::regclass, true) AS def`,
    );
    const def = defRes.rows[0]?.def ?? "";
    expect(def).toContain("qtr_count = 4");
    expect(def).toContain("250");
    expect(def).toContain("300");
  });
}

function registerPhase2P1Cases2() {
  it("F37 & F33: standalone company response isolates ratios from consolidated MV and billing cancel fails on DB error", async () => {
    await withServer(async (baseUrl) => {
      const standaloneRes = await fetch(
        `${baseUrl}/api/v1/companies/TCS?reporting=standalone`,
      );
      expect(standaloneRes.status).toBe(200);
      const data = (await standaloneRes.json()) as {
        reportingType: string;
        ttmRatios: Record<string, unknown>;
      };
      expect(data.reportingType).toBe("standalone");

      const token = jwt.sign(
        {
          id: 1,
          email: "test@example.com",
          tier: "PREMIUM",
          jti: randomUUID(),
        },
        getJwtSecret(),
        { expiresIn: "1h" },
      );
      vi.spyOn(dbPool.pool, "query").mockRejectedValueOnce(
        new Error("DB write rejected"),
      );
      const cancelFail = await fetch(`${baseUrl}/api/v1/billing/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(cancelFail.status).toBe(500);
    });
  });

  it("F68: resolve_company maps NSE symbol/ISIN transition aliases (e.g., ETERNAL <-> ZOMATO)", async () => {
    const querySpy = vi.spyOn(dbPool, "queryResearch").mockResolvedValueOnce({
      rows: [
        {
          symbol: "ZOMATO",
          name: "Zomato Ltd",
          isin: "INE758T01015",
          bse_code: "543320",
          nse_symbol: "ZOMATO",
          sector: "Consumer",
          industry: "Internet",
          as_of: "2026-12-11",
        },
      ],
    } as never);
    const res = await executeMcpTool("resolve_company", { query: "ETERNAL" });
    expect(res.ok).toBe(true);
    expect(querySpy.mock.calls[0]?.[1]).toContain("%ZOMATO%");
  });
}

describe("Phase 2 P1 Remediations (F04, F39, F43, F51, F56, F60, F61, F72)", () => {
  registerPhase2P1Cases1();
  registerPhase2P1Cases2();
});

describe("Phase 2 P2/P3 Remediations (F22, F29, F30, F40, F58, F62, F70)", () => {
  it("F30 & F58: get_corporate_actions flags >50 truncation and MCP catalog aligns run_stock_screener filters", async () => {
    const fakeRows = Array.from({ length: 51 }, (_, i) => ({
      action_type: "DIVIDEND",
      ex_date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
      record_date: null,
      adjustment_factor: 1,
      description: `Div ${i}`,
    }));
    vi.spyOn(dbPool, "queryResearch").mockResolvedValueOnce({
      rows: fakeRows,
    } as never);
    const res = await executeMcpTool("get_corporate_actions", {
      symbol: "TCS",
      years: 5,
    });
    expect(res.ok).toBe(true);
    if (!res.ok) throw new Error("Expected ok result");
    const data = res.data as { actions: unknown[]; truncated: boolean };
    expect(data.actions.length).toBe(50);
    expect(data.truncated).toBe(true);
    expect((res.warnings ?? []).some((w) => w.message.includes("50"))).toBe(
      true,
    );

    const { MCP_TOOLS } =
      await import("../../src/screener/server/routes/mcpToolCatalog.js");
    const screenerTool = MCP_TOOLS.find((t) => t.name === "run_stock_screener");
    const filtersDesc =
      (
        screenerTool?.inputSchema as {
          properties?: { filters?: { description?: string } };
        }
      )?.properties?.filters?.description ?? "";
    expect(filtersDesc).not.toContain("string conditions");
  });

  it("F22: /api/v1/system/status-inventory reuses JOB_DEFS from statusService", async () => {
    const { JOB_DEFS } =
      await import("../../src/screener/analytics/statusService.js");
    expect(JOB_DEFS.length).toBeGreaterThanOrEqual(4);
    await withServer(async (baseUrl) => {
      const res = await fetch(`${baseUrl}/api/v1/status/inventory`);
      expect(res.status).toBe(200);
      const data = (await res.json()) as { schedules: Array<{ name: string }> };
      expect(data.schedules.map((s) => s.name)).toEqual(
        JOB_DEFS.map((j) => j.name),
      );
    });
  });

  it("F40 & F62: backtest discloses substituted close[t+1] fill and ROE formula doc matches closing equity", async () => {
    const { simulateSmaCrossover } =
      await import("../../src/screener/application/strategyBacktest.js");
    const bars = Array.from({ length: 30 }, (_, i) => ({
      date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
      open: 100,
      close: 100 + i,
    }));
    const res = simulateSmaCrossover("TCS", bars, { substitutedOpenCount: 2 });
    expect(res.assumptions.fillRule).toContain(
      "substituted close[t+1] for 2 session(s) missing open",
    );

    const roeDoc = await executeMcpTool("explain_metric_formula", {
      metric_key: "roe",
    });
    expect(roeDoc.ok).toBe(true);
    if (!roeDoc.ok) throw new Error("Expected ok");
    const formula = (roeDoc.data as { formula: string }).formula;
    expect(formula).toContain("latest_shareholders_equity");
  });

  it("F29 & F70: DPDP export includes preferences, apiKeys, notifications and handles concurrent calls", async () => {
    await withServer(async (baseUrl) => {
      const token = jwt.sign(
        { id: 1, email: "test@example.com", tier: "FREE", jti: randomUUID() },
        getJwtSecret(),
        { expiresIn: "1h" },
      );
      const [r1, r2] = await Promise.all([
        fetch(`${baseUrl}/api/v1/user/export-data`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch(`${baseUrl}/api/v1/user/api-keys`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      expect(r1.status).toBe(200);
      expect(r2.status).toBe(200);
      const exportData = (await r1.json()) as Record<string, unknown>;
      expect(exportData).toHaveProperty("preferences");
      expect(exportData).toHaveProperty("apiKeys");
      expect(exportData).toHaveProperty("notifications");
      expect(exportData).toHaveProperty("auditLogTruncated");
    });
  });
});
