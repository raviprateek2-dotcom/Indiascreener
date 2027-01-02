import { beforeEach, describe, expect, it, vi } from "vitest";

const fixtures = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("../../src/screener/db/pool.js", () => ({
  pool: { query: fixtures.query },
}));
vi.mock("../../src/screener/cache/redis.js", () => ({
  cache: { set: vi.fn() },
}));

function dispatch() {
  return new Request("http://localhost/scheduled", {
    method: "POST",
    headers: {
      "ce-specversion": "1.0",
      "ce-type": "com.vercel.schedule.v1beta",
      "ce-source": "/fixture",
      "ce-id": "article-occurrence",
      "ce-vssscheduleid": "fixture-schedule",
      "ce-vssschedulename": "daily-market-article",
      "ce-vssnamespace": "fixture",
      "ce-vssscheduledat": "2026-12-30T14:00:00Z",
      "ce-vssschedulesource": "static",
      "ce-vssexpression": "30 19 * * 1-5",
    },
  });
}

const stats = {
  total_cos: 10,
  positive_pe_cos: 4,
  value_pe_cos: 2,
  high_roe_cos: 3,
  low_debt_cos: 2,
  latest_date: "2026-12-29",
};

describe("daily article schedule publication evidence", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.resetAllMocks();
    fixtures.query.mockResolvedValue({ rows: [], rowCount: 1 });
    fixtures.query.mockResolvedValueOnce({
      rows: [{ started_at: "2026-12-30T14:00:00.000001Z" }],
      rowCount: 1,
    });
  });

  it("publishes one observed, dated article and records the terminal success", async () => {
    fixtures.query.mockResolvedValueOnce({ rows: [stats], rowCount: 1 });
    fixtures.query.mockResolvedValueOnce({
      rows: [
        {
          sector: "Known sector",
          company_count: 5,
          median_pe: "19",
          median_roe: "-3",
        },
        {
          sector: "Unknown sector",
          company_count: 5,
          median_pe: null,
          median_roe: null,
        },
      ],
      rowCount: 2,
    });
    const { POST } = await import("../../api/schedules/daily-article.js");
    expect((await POST(dispatch())).status).toBe(200);
    const [sql, params] = fixtures.query.mock.calls[3]!;
    expect(sql).toContain("ON CONFLICT (slug) DO UPDATE");
    expect(params[0]).toBe("market-mood-2026-12-29");
    expect(params[4]).toContain("2 of 4 positive P/E observations");
    expect(params[4]).toContain(
      "not a common price or filing observation date",
    );
    expect(params[4]).toContain(
      "Known sector has the highest observed median ROE",
    );
    expect(JSON.parse(params[7]).bars).toEqual([
      { label: "Known sector", value: -3, tone: "accent" },
    ]);
    expect(fixtures.query.mock.calls[4]?.[1]?.[3]).toBe("SUCCEEDED");
  });

  it.each([
    { ...stats, total_cos: 0 },
    { ...stats, positive_pe_cos: 0 },
    { ...stats, latest_date: null },
  ])(
    "fails closed on unavailable valuation or snapshot evidence: %j",
    async (unavailable) => {
      fixtures.query.mockResolvedValueOnce({
        rows: [unavailable],
        rowCount: 1,
      });
      fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
      const { POST } = await import("../../api/schedules/daily-article.js");
      await expect(POST(dispatch())).rejects.toThrow(
        "requires a nonempty dated ratio snapshot",
      );
      expect(
        fixtures.query.mock.calls.some(([sql]) =>
          sql.includes("INSERT INTO research_articles"),
        ),
      ).toBe(false);
      expect(fixtures.query.mock.calls[3]?.[1]?.[3]).toBe("FAILED");
    },
  );

  it("never claims a sector leader or a zero median when sector data is unavailable", async () => {
    fixtures.query.mockResolvedValueOnce({ rows: [stats], rowCount: 1 });
    fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    const { POST } = await import("../../api/schedules/daily-article.js");
    expect((await POST(dispatch())).status).toBe(200);
    const params = fixtures.query.mock.calls[3]?.[1];
    expect(params[4]).toContain("No major-sector median ROE is available");
    expect(params[4]).not.toContain("Information Technology");
    expect(JSON.parse(params[7]).bars).toEqual([]);
  });

  it("records FAILED instead of acknowledging a missing article write", async () => {
    fixtures.query.mockResolvedValueOnce({ rows: [stats], rowCount: 1 });
    fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    fixtures.query.mockResolvedValueOnce({ rows: [], rowCount: 0 });
    const { POST } = await import("../../api/schedules/daily-article.js");
    await expect(POST(dispatch())).rejects.toThrow(
      "publication did not persist exactly one article",
    );
    expect(fixtures.query.mock.calls[4]?.[1]?.[3]).toBe("FAILED");
  });
});
