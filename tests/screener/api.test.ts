import { describe, it, expect, beforeAll, afterAll } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";
import type http from "http";
import { createApp } from "../../src/screener/server/app.js";
import { generateMultiTabExcelModel } from "../../src/screener/worker/excelModel.js";
import {
  upsertFundamentalsWithProvenance,
  upsertCorporateAction,
} from "../../src/screener/ingestion/marketAdapter.js";
import { pool } from "../../src/screener/db/pool.js";
import { randomBytes } from "node:crypto";

let server: http.Server;
let baseUrl = "";

async function ensureTestServer() {
  if (server && baseUrl) return;
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://localhost:${addr.port}`;
      resolve();
    });
  });
}

beforeAll(async () => {
  await ensureTestServer();
});

afterAll(async () => {
  if (server) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

function registerSystemMarketDirectoryCases1() {
  it("GET /health, /ready, and /metrics report live status and Prometheus counters", async () => {
    const healthRes = await fetch(`${baseUrl}/health`);
    expect(healthRes.status).toBe(200);
    const health = (await healthRes.json()) as {
      status: string;
      service: string;
    };
    expect(health.status).toBe("healthy");
    expect(health.service).toBe("rhea-screener-api");

    const readyRes = await fetch(`${baseUrl}/ready`);
    expect(readyRes.status).toBe(200);
    const ready = (await readyRes.json()) as {
      ready: boolean;
      dependencies: { postgres: string };
    };
    expect(ready.ready).toBe(true);
    expect(ready.dependencies.postgres).toBe("UP");

    const metricsUnauth = await fetch(`${baseUrl}/metrics`);
    expect([401, 503]).toContain(metricsUnauth.status);

    process.env.METRICS_AUTH_TOKEN = "test-metrics-secret-token";
    try {
      const metricsBad = await fetch(`${baseUrl}/metrics`, {
        headers: { Authorization: "Bearer wrong-token" },
      });
      expect(metricsBad.status).toBe(401);

      const metricsRes = await fetch(`${baseUrl}/metrics`, {
        headers: { Authorization: "Bearer test-metrics-secret-token" },
      });
      expect(metricsRes.status).toBe(200);
      expect(metricsRes.headers.get("cache-control")).toBe("no-store");
      expect(metricsRes.headers.get("x-request-id")).toMatch(/^req_/);
      const text = await metricsRes.text();
      expect(text).toContain("node_process_uptime_seconds");
      expect(text).toContain("rhea_screener_api_status 1");
      expect(text).toContain("rhea_screener_http_requests_total");
      expect(text).toContain("rhea_screener_job_queue_dlq_total");
    } finally {
      delete process.env.METRICS_AUTH_TOKEN;
    }
  });

  it("GET /api/v1/companies/search & directory support filtering and pagination", async () => {
    const searchRes = await fetch(`${baseUrl}/api/v1/companies/search?q=tata`);
    expect(searchRes.status).toBe(200);
    const results = (await searchRes.json()) as Array<{ symbol: string }>;
    expect(Array.isArray(results)).toBe(true);
    expect(
      results.some((r) => r.symbol === "TCS" || r.symbol === "TATAMOTORS"),
    ).toBe(true);

    const dirRes = await fetch(
      `${baseUrl}/api/v1/companies?page=1&limit=10&capTier=large&sortBy=market_cap&sortOrder=DESC`,
    );
    expect(dirRes.status).toBe(200);
    const dir = (await dirRes.json()) as {
      total: number;
      page: number;
      totalPages: number;
      companies: Array<{ market_cap: string }>;
    };
    expect(dir.total).toBeGreaterThanOrEqual(10);
    expect(dir.companies.length).toBe(10);
    expect(dir.page).toBe(1);
    expect(dir.companies[0]?.market_cap).toBeDefined();
  });

  it("GET /api/v1/companies/:symbol returns dense ratios, forensics, reverse DCF, and SEBI disclaimer", async () => {
    const res = await fetch(
      `${baseUrl}/api/v1/companies/TCS?reporting=consolidated`,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-sebi-disclaimer")).toContain(
      "Non-advisory educational platform",
    );

    const data = (await res.json()) as {
      company: { symbol: string; as_of: string };
      ttmRatios: { roce: string };
      annualStatements: unknown[];
      quarterlyStatements: unknown[];
      shareholding: unknown[];
      priceHistory: Array<{ date: string }>;
      prosAndCons: { sebiDisclaimer: string };
      forensicScorecard: {
        altmanZScore: number;
        beneishMScore: number;
        piotroskiScore: number;
      };
      reverseDcf: { implied5YrCagrPercent: number };
      historicalRatios: Array<{ roce: number }>;
    };
    expect(data.company.symbol).toBe("TCS");
    const latestPrice = data.priceHistory.at(-1);
    expect(latestPrice?.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(data.company.as_of).toBe(latestPrice?.date);
    expect(data.ttmRatios.roce).toBe("65.47");
    expect(data.annualStatements.length).toBeGreaterThan(0);
    expect(data.quarterlyStatements.length).toBeGreaterThan(0);
    expect(data.shareholding.length).toBeGreaterThan(0);
    for (const row of data.shareholding) {
      expect(row).toMatchObject({
        quarter_end: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        public_holding: null,
        public_total_holding: null,
        public_non_institutional_holding: null,
        ownership_evidence: {},
        legacy_reported: { basis: "UNVERIFIED_LEGACY" },
      });
    }
    expect(data.prosAndCons.sebiDisclaimer).toContain(
      "SEBI (Research Analysts) Regulations, 2014",
    );
    expect(data.forensicScorecard.altmanZScore).toBeGreaterThan(0);
    expect(data.forensicScorecard.piotroskiScore).toBeGreaterThanOrEqual(0);
    expect(data.forensicScorecard.piotroskiScore).toBeLessThanOrEqual(9);
    expect(data.reverseDcf.implied5YrCagrPercent).toBeDefined();
    expect(data.historicalRatios.length).toBeGreaterThanOrEqual(5);
    expect(data.annualStatements.length).toBeGreaterThanOrEqual(10);

    const standaloneRes = await fetch(
      `${baseUrl}/api/v1/companies/TCS?reporting=standalone`,
    );
    expect(standaloneRes.status).toBe(200);
    const standalone = (await standaloneRes.json()) as {
      annualStatements: unknown[];
    };
    expect(standalone.annualStatements.length).toBeGreaterThanOrEqual(10);
  });
}

function registerSystemMarketDirectoryCases2() {
  it("Market indices, 3-tier sector tree, super-investors, and bulk deals endpoints return valid data", async () => {
    const idxRes = await fetch(`${baseUrl}/api/v1/companies/market/indices`);
    expect(idxRes.status).toBe(200);
    const idx = (await idxRes.json()) as {
      indices: Array<{ name: string }>;
      marketOverview: { totalListedTracked: number };
    };
    expect(idx.indices.some((i) => i.name === "NIFTY 50")).toBe(true);
    expect(idx.marketOverview.totalListedTracked).toBeGreaterThanOrEqual(50);

    const allIdxRes = await fetch(
      `${baseUrl}/api/v1/companies/market/indices/all`,
    );
    expect(allIdxRes.status).toBe(200);
    const allIdx = (await allIdxRes.json()) as {
      total: number;
      indices: Array<{ name: string }>;
    };
    expect(allIdx.total).toBeGreaterThanOrEqual(20);
    expect(
      allIdx.indices.some(
        (i) => i.name === "NIFTY BANK" || i.name === "NIFTY IT",
      ),
    ).toBe(true);

    const treeRes = await fetch(`${baseUrl}/api/v1/companies/sectors/tree`);
    expect(treeRes.status).toBe(200);
    const tree = (await treeRes.json()) as Array<{
      macro_sector: string;
      sectors: Array<{ industries: unknown[] }>;
    }>;
    expect(tree.length).toBeGreaterThanOrEqual(5);
    expect(tree[0]?.macro_sector).toBeDefined();
    expect(tree[0]?.sectors[0]?.industries.length).toBeGreaterThanOrEqual(1);

    const secSummary = await fetch(
      `${baseUrl}/api/v1/companies/sectors/summary`,
    );
    expect(secSummary.status).toBe(200);
    const secAll = await fetch(`${baseUrl}/api/v1/companies/sectors/all`);
    expect(secAll.status).toBe(200);
    const secAllData = (await secAll.json()) as Array<{
      topCompanies: unknown[];
    }>;
    expect(secAllData.length).toBeGreaterThanOrEqual(8);
    expect(secAllData[0]?.topCompanies.length).toBeGreaterThanOrEqual(1);

    const invRes = await fetch(
      `${baseUrl}/api/v1/companies/intel/super-investors`,
    );
    expect(invRes.status).toBe(200);
    const inv = (await invRes.json()) as Array<{
      name: string;
      holdings: unknown[];
    }>;
    expect(
      inv.some((x) => x.name.includes("Damani") || x.name.includes("Kacholia")),
    ).toBe(true);

    const dealsRes = await fetch(
      `${baseUrl}/api/v1/companies/intel/bulk-deals?limit=10`,
    );
    expect(dealsRes.status).toBe(200);
    const deals = (await dealsRes.json()) as Array<{ symbol: string }>;
    expect(deals.length).toBeGreaterThanOrEqual(5);
  });
}

describe("System, Market Directory & Company Analysis APIs", () => {
  registerSystemMarketDirectoryCases1();
  registerSystemMarketDirectoryCases2();
});

describe("Auth, RBAC, Watchlists & DPDP Security", () => {
  it("enforces 401 on unauthenticated DPDP export, watchlists, and saved screens; allows access with JWT", async () => {
    const dpdpUnauth = await fetch(`${baseUrl}/api/v1/user/export-data`);
    expect(dpdpUnauth.status).toBe(401);

    const wlUnauth = await fetch(`${baseUrl}/api/v1/watchlists`);
    expect(wlUnauth.status).toBe(401);

    const savedUnauth = await fetch(`${baseUrl}/api/v1/screener/saved`);
    expect(savedUnauth.status).toBe(401);

    const loginRes = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "investor@example.com",
        password: "test_123",
      }),
    });
    expect(loginRes.status).toBe(200);
    const login = (await loginRes.json()) as { token: string };

    const dpdpAuth = await fetch(`${baseUrl}/api/v1/user/export-data`, {
      headers: { Authorization: `Bearer ${login.token}` },
    });
    expect(dpdpAuth.status).toBe(200);
    const dpdpData = (await dpdpAuth.json()) as {
      complianceNotice: string;
      watchlists: unknown[];
    };
    expect(dpdpData.complianceNotice).toContain(
      "Digital Personal Data Protection Act, 2023",
    );
    expect(dpdpData.watchlists).toBeDefined();

    const wlAuth = await fetch(`${baseUrl}/api/v1/watchlists`, {
      headers: { Authorization: `Bearer ${login.token}` },
    });
    expect(wlAuth.status).toBe(200);

    const wlDelUnauth = await fetch(`${baseUrl}/api/v1/watchlists/items/1`, {
      method: "DELETE",
    });
    expect(wlDelUnauth.status).toBe(401);

    const wlAdd = await fetch(`${baseUrl}/api/v1/watchlists/items`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${login.token}`,
      },
      body: JSON.stringify({ companySymbol: "INFY", notes: "Stage 0 test" }),
    });
    expect(wlAdd.status).toBe(201);
    const added = (await wlAdd.json()) as { itemId: number };

    const wlDel = await fetch(
      `${baseUrl}/api/v1/watchlists/items/${added.itemId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${login.token}` },
      },
    );
    expect(wlDel.status).toBe(200);
  });

  it("rejects passwordless/wrong-password login, enforces RBAC tiers, and sets HTTP security headers", async () => {
    const noPass = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "pro_trader@example.com" }),
    });
    expect(noPass.status).toBe(400);

    const wrongPass = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "pro_trader@example.com",
        password: "wrong_password",
      }),
    });
    expect(wrongPass.status).toBe(401);

    const freeLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "investor@example.com",
        password: "test_123",
      }),
    });
    expect(freeLogin.status).toBe(200);
    expect(freeLogin.headers.get("x-content-type-options")).toBe("nosniff");
    expect(freeLogin.headers.get("x-frame-options")).toBe("DENY");
    const freeData = (await freeLogin.json()) as { token: string };

    const freeDenied = await fetch(
      `${baseUrl}/api/v1/export/institutional-model`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${freeData.token}`,
        },
        body: JSON.stringify({ symbol: "TCS" }),
      },
    );
    expect(freeDenied.status).toBe(403);

    const disposable = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "bot@mailinator.com",
        password: "password123",
      }),
    });
    expect(disposable.status).toBe(400);

    const otpReq = await fetch(`${baseUrl}/api/v1/auth/otp/request`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination: "ws3test@example.com" }),
    });
    expect(otpReq.status).toBe(401);
    expect(await otpReq.json()).not.toHaveProperty("testOtp");

    const proLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "pro_trader@example.com",
        password: "test_456",
      }),
    });
    const proData = (await proLogin.json()) as { token: string };

    const proAllowed = await fetch(
      `${baseUrl}/api/v1/export/institutional-model`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${proData.token}`,
        },
        body: JSON.stringify({ symbol: "TCS" }),
      },
    );
    expect(proAllowed.status).toBe(202);
  });
});

describe("AST Screener & Async Export Workers", () => {
  it("executes and validates AST formula queries and rejects unwhitelisted fields", async () => {
    const runRes = await fetch(`${baseUrl}/api/v1/screener/run`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula: "ROCE > 20 AND Debt to equity < 0.5" }),
    });
    expect(runRes.status).toBe(200);
    const runData = (await runRes.json()) as {
      total: number;
      results: Array<{ symbol: string }>;
    };
    expect(runData.total).toBeGreaterThan(0);
    expect(runData.results.some((r) => r.symbol === "TCS")).toBe(true);

    const valRes = await fetch(`${baseUrl}/api/v1/screener/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula: "ROCE > 25 AND Debt to equity < 0.1" }),
    });
    const valData = (await valRes.json()) as {
      valid: boolean;
      parameterCount: number;
    };
    expect(valData.valid).toBe(true);
    expect(valData.parameterCount).toBe(2);

    const badRes = await fetch(`${baseUrl}/api/v1/screener/validate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ formula: "MALICIOUS_COLUMN > 10" }),
    });
    const badData = (await badRes.json()) as { valid: boolean };
    expect(badData.valid).toBe(false);

    const catRes = await fetch(`${baseUrl}/api/v1/screener/categories`);
    expect(catRes.status).toBe(200);
    const catData = (await catRes.json()) as {
      categories: Array<{ category: string }>;
    };
    expect(
      catData.categories.some((c) => c.category === "Popular Screens"),
    ).toBe(true);
  });

  it("enqueues CSV and 5-tab Excel financial model exports asynchronously", async () => {
    const csvRes = await fetch(`${baseUrl}/api/v1/export/company-csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: "TCS" }),
    });
    expect(csvRes.status).toBe(202);
    const csvData = (await csvRes.json()) as {
      jobId: string;
      statusUrl: string;
    };
    expect(csvData.jobId).toBeDefined();

    const xlRes = await fetch(`${baseUrl}/api/v1/export/financial-model`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ symbol: "TCS" }),
    });
    expect(xlRes.status).toBe(202);
    const xlData = (await xlRes.json()) as { statusUrl: string };

    // Poll up to 5 s for the export job to reach COMPLETED (CI and local can differ significantly)
    let statusData: { status: string; downloadUrl?: string } = {
      status: "PENDING",
    };
    for (let attempt = 0; attempt < 10; attempt++) {
      await new Promise((r) => setTimeout(r, 500));
      const statusRes = await fetch(`${baseUrl}${xlData.statusUrl}`);
      statusData = (await statusRes.json()) as {
        status: string;
        downloadUrl?: string;
      };
      if (statusData.status === "COMPLETED") break;
    }
    expect(statusData.status).toBe("COMPLETED");
    expect(statusData.downloadUrl).toContain("/download/");
  });

  it("generateMultiTabExcelModel emits 5 SpreadsheetML worksheets and rejects unknown symbols", async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rhea-excel-"));
    try {
      const filePath = await generateMultiTabExcelModel("TCS", tmpDir);
      expect(fs.existsSync(filePath)).toBe(true);
      const xml = fs.readFileSync(filePath, "utf8");
      expect(xml).toContain('ss:Name="Executive Summary"');
      expect(xml).toContain('ss:Name="Income Statement"');
      expect(xml).toContain('ss:Name="Balance Sheet"');
      expect(xml).toContain('ss:Name="Cash Flows &amp; Ratios"');
      expect(xml).toContain('ss:Name="DCF Valuation Model"');
      expect(xml).toContain("Tata Consultancy Services");

      await expect(
        generateMultiTabExcelModel("NONEXISTENT_XYZ_999", tmpDir),
      ).rejects.toThrow(/not found/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});

describe("Idempotent Market Ingestion & Provenance", () => {
  it("idempotently upserts fundamentals with provenance metadata and restatement flag", async () => {
    const res1 = await upsertFundamentalsWithProvenance({
      symbol: "TCS",
      statementType: "annual",
      reportingType: "standalone",
      fiscalYear: 2013,
      periodEnd: "2013-03-31",
      periodName: "Mar 2013",
      sales: "62989.00",
      expenses: "44900.00",
      operatingProfit: "18089.00",
      opmPercent: "28.72",
      profitBeforeTax: "17500.00",
      netProfit: "13917.00",
      eps: "38.45",
      source: "BSE_XBRL_TEST",
      isRestated: false,
    });
    expect(res1.isRestated).toBe(false);

    const res2 = await upsertFundamentalsWithProvenance({
      symbol: "TCS",
      statementType: "annual",
      reportingType: "standalone",
      fiscalYear: 2013,
      periodEnd: "2013-03-31",
      periodName: "Mar 2013",
      sales: "63010.00",
      expenses: "44900.00",
      operatingProfit: "18110.00",
      opmPercent: "28.74",
      profitBeforeTax: "17520.00",
      netProfit: "13940.00",
      eps: "38.51",
      source: "NSE_RESTATED_TEST",
      isRestated: true,
    });
    expect(res2.isRestated).toBe(true);
    expect(res2.companyId).toBe(res1.companyId);
  });
});

// This documented legacy adapter is retained for operator integrations rather
// than silently deleting it as dead code. Test serial replay on a disposable DB.
it("replays a corporate action serially without creating a duplicate", async () => {
  const database = new URL(process.env.DATABASE_URL ?? "");
  if (
    !["127.0.0.1", "localhost", "[::1]"].includes(database.hostname) ||
    database.pathname !== "/rhea_screener"
  )
    throw new Error("Disposable local database required");
  const nonce = randomBytes(6).toString("hex").toUpperCase();
  const symbol = `TESTCA${nonce}`;
  const created = await pool.query<{ id: number }>(
    `INSERT INTO companies(symbol,name,isin,sector,industry,current_price,high_52w,low_52w,market_cap,shares_outstanding) VALUES($1,'Corporate action fixture',$2,'TEST','TEST',1,1,1,1,1) RETURNING id`,
    [symbol, `TEST${nonce}`],
  );
  const id = created.rows[0]!.id;
  try {
    const input = {
      symbol,
      actionType: "SPLIT" as const,
      exDate: "2026-10-01",
      adjustmentFactor: "0.5",
      description: "fixture initial",
    };
    await upsertCorporateAction(input);
    await upsertCorporateAction({
      ...input,
      adjustmentFactor: "0.25",
      description: "fixture corrected",
    });
    expect(
      (
        await pool.query(
          `SELECT adjustment_factor::text, description FROM corporate_actions WHERE company_id=$1`,
          [id],
        )
      ).rows,
    ).toEqual([
      { adjustment_factor: "0.250000", description: "fixture corrected" },
    ]);
  } finally {
    await pool.query("DELETE FROM companies WHERE id=$1", [id]);
  }
});
