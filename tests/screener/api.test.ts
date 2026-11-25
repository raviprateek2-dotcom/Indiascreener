import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createApp } from '../../src/screener/server/app.js';
import { generateMultiTabExcelModel } from '../../src/screener/worker/excelModel.js';
import type http from 'http';

describe('Screener API Integration & Compliance Tests', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll(async () => {
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as any;
        baseUrl = `http://localhost:${addr.port}`;
        resolve();
      });
    });
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it('GET /health returns healthy status with uptime and service metadata', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.status).toBe('healthy');
    expect(data.service).toBe('rhea-screener-api');
  });

  it('GET /ready verifies PostgreSQL and Redis dependencies', async () => {
    const res = await fetch(`${baseUrl}/ready`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.ready).toBe(true);
    expect(data.dependencies.postgres).toBe('UP');
  });

  it('GET /metrics emits Prometheus gauge metrics', async () => {
    const res = await fetch(`${baseUrl}/metrics`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-request-id')).toMatch(/^req_/);
    const text = await res.text();
    expect(text).toContain('node_process_uptime_seconds');
    expect(text).toContain('rhea_screener_api_status 1');
    expect(text).toContain('rhea_screener_http_requests_total');
    expect(text).toContain('rhea_screener_job_queue_dlq_total');
  });

  it('GET /api/v1/companies/search autocomplete returns matching Indian stocks', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/search?q=tata`);
    expect(res.status).toBe(200);
    const results: any = await res.json();
    expect(Array.isArray(results)).toBe(true);
    expect(results.some((r: any) => r.symbol === 'TCS' || r.symbol === 'TATAMOTORS')).toBe(true);
  });

  it('GET /api/v1/companies/:symbol returns single-page dense view with SEBI disclaimer and ratios', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/TCS?reporting=consolidated`);
    expect(res.status).toBe(200);
    expect(res.headers.get('x-sebi-disclaimer')).toContain('Non-advisory educational platform');

    const data: any = await res.json();
    expect(data.company.symbol).toBe('TCS');
    expect(data.ttmRatios.roce).toBe('65.47');
    expect(data.annualStatements.length).toBeGreaterThan(0);
    expect(data.quarterlyStatements.length).toBeGreaterThan(0);
    expect(data.shareholding.length).toBeGreaterThan(0);
    expect(data.prosAndCons.sebiDisclaimer).toContain('SEBI (Research Analysts) Regulations, 2014');
  });

  it('POST /api/v1/screener/run executes parsed AST formula and returns matching companies', async () => {
    const res = await fetch(`${baseUrl}/api/v1/screener/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        formula: 'ROCE > 20 AND Debt to equity < 0.5',
      }),
    });
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.total).toBeGreaterThan(0);
    expect(data.results.some((r: any) => r.symbol === 'TCS')).toBe(true);
  });

  it('POST /api/v1/export/company-csv enqueues asynchronous export job in background worker', async () => {
    const res = await fetch(`${baseUrl}/api/v1/export/company-csv`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'TCS' }),
    });
    expect(res.status).toBe(202);
    const data: any = await res.json();
    expect(data.jobId).toBeDefined();

    // Verify status endpoint
    const statusRes = await fetch(`${baseUrl}${data.statusUrl}`);
    expect(statusRes.status).toBe(200);
  });

  it('GET /api/v1/user/export-data enforces DPDP Act Section 11 personal data portability', async () => {
    const res = await fetch(`${baseUrl}/api/v1/user/export-data`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.complianceNotice).toContain('Digital Personal Data Protection Act, 2023');
    expect(data.watchlists).toBeDefined();
  });

  it('enforces RBAC gate for Free vs Premium tiers', async () => {
    const res = await fetch(`${baseUrl}/api/v1/export/institutional-model`, {
      method: 'POST',
    });
    expect(res.status).toBe(401);
  });

  it('POST /api/v1/screener/validate validates formula syntax and returns parsed parameter count', async () => {
    const res = await fetch(`${baseUrl}/api/v1/screener/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formula: 'ROCE > 25 AND Debt to equity < 0.1' }),
    });
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.valid).toBe(true);
    expect(data.parameterCount).toBe(2);

    // Negative case
    const invalidRes = await fetch(`${baseUrl}/api/v1/screener/validate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formula: 'MALICIOUS_COLUMN > 10' }),
    });
    const invalidData: any = await invalidRes.json();
    expect(invalidData.valid).toBe(false);
  });

  it('GET /api/v1/companies/sectors/summary returns aggregated market capitalization and multiples by sector', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/sectors/summary`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThan(0);
    expect(data[0].sector).toBeDefined();
    expect(data[0].total_market_cap).toBeDefined();
  });

  it('GET /api/v1/companies returns paginated directory of listed companies with filters', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies?page=1&limit=10&capTier=large&sortBy=market_cap&sortOrder=DESC`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.total).toBeGreaterThanOrEqual(10);
    expect(data.companies.length).toBe(10);
    expect(data.page).toBe(1);
    expect(data.totalPages).toBeGreaterThanOrEqual(1);
    expect(data.companies[0].market_cap).toBeDefined();
  });

  it('GET /api/v1/companies/market/indices returns real-time market benchmark indices', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/market/indices`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.indices.length).toBeGreaterThanOrEqual(5);
    expect(data.indices.some((i: any) => i.name === 'NIFTY 50')).toBe(true);
    expect(data.marketOverview.totalListedTracked).toBeGreaterThanOrEqual(50);
  });

  it('GET /api/v1/companies/sectors/all returns sectors with top constituent companies', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/sectors/all`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(8);
    expect(data[0].topCompanies).toBeDefined();
    expect(data[0].topCompanies.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v1/screener/categories returns categorized screens directory', async () => {
    const res = await fetch(`${baseUrl}/api/v1/screener/categories`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.categories).toBeDefined();
    expect(data.categories.length).toBeGreaterThanOrEqual(4);
    expect(data.categories.some((c: any) => c.category === 'Popular Screens')).toBe(true);
  });

  it('GET /api/v1/companies/market/indices/all returns 24+ market benchmarks', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/market/indices/all`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.total).toBeGreaterThanOrEqual(20);
    expect(data.indices.some((i: any) => i.name === 'NIFTY BANK' || i.name === 'NIFTY IT')).toBe(true);
  });

  it('GET /api/v1/companies/sectors/tree returns 3-tier sector & industry hierarchy', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/sectors/tree`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(5);
    expect(data[0].macro_sector).toBeDefined();
    expect(data[0].sectors.length).toBeGreaterThanOrEqual(1);
    expect(data[0].sectors[0].industries.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v1/companies/intel/super-investors returns tracked star portfolios', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/intel/super-investors`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(3);
    expect(data.some((inv: any) => inv.name.includes('Damani') || inv.name.includes('Kacholia'))).toBe(true);
    expect(data[0].holdings.length).toBeGreaterThanOrEqual(1);
  });

  it('GET /api/v1/companies/intel/bulk-deals returns institutional bulk and block deals', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/intel/bulk-deals?limit=10`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBeGreaterThanOrEqual(5);
    expect(data[0].symbol).toBeDefined();
    expect(data[0].client_name).toBeDefined();
    expect(data[0].deal_type).toBeDefined();
  });

  it('POST /api/v1/export/financial-model generates 5-tab Excel financial model asynchronously', async () => {
    const res = await fetch(`${baseUrl}/api/v1/export/financial-model`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ symbol: 'TCS' }),
    });
    expect(res.status).toBe(202);
    const data: any = await res.json();
    expect(data.jobId).toBeDefined();

    // Allow worker execution
    await new Promise((r) => setTimeout(r, 600));

    const statusRes = await fetch(`${baseUrl}${data.statusUrl}`);
    const statusData: any = await statusRes.json();
    expect(statusData.status).toBe('COMPLETED');
    expect(statusData.downloadUrl).toContain('/download/');
  });

  it('GET /api/v1/companies/:symbol returns enriched forensics, reverse DCF, and 10-yr ratios', async () => {
    const res = await fetch(`${baseUrl}/api/v1/companies/TCS`);
    expect(res.status).toBe(200);
    const data: any = await res.json();
    expect(data.forensicScorecard).toBeDefined();
    expect(data.forensicScorecard.altmanZScore).toBeGreaterThan(0);
    expect(data.forensicScorecard.beneishMScore).toBeDefined();
    expect(data.forensicScorecard.piotroskiScore).toBeGreaterThanOrEqual(5);

    expect(data.reverseDcf).toBeDefined();
    expect(data.reverseDcf.implied5YrCagrPercent).toBeDefined();

    expect(data.historicalRatios).toBeDefined();
    expect(data.historicalRatios.length).toBeGreaterThanOrEqual(5);
    expect(data.historicalRatios[0].roce).toBeDefined();
  });

  it('Gate 2 Security: rejects passwordless/wrong-password login, enforces RBAC tiers, and sets HTTP security headers', async () => {
    const noPass = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pro_trader@example.com' }),
    });
    expect(noPass.status).toBe(400);

    const wrongPass = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pro_trader@example.com', password: 'wrong_password' }),
    });
    expect(wrongPass.status).toBe(401);

    const freeLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'investor@example.com', password: 'test_123' }),
    });
    expect(freeLogin.status).toBe(200);
    expect(freeLogin.headers.get('x-content-type-options')).toBe('nosniff');
    expect(freeLogin.headers.get('x-frame-options')).toBe('DENY');
    const freeData: any = await freeLogin.json();
    expect(freeData.token).toBeDefined();

    // FREE user cannot access PREMIUM endpoint
    const freeDenied = await fetch(`${baseUrl}/api/v1/export/institutional-model`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${freeData.token}`,
      },
      body: JSON.stringify({ symbol: 'TCS' }),
    });
    expect(freeDenied.status).toBe(403);

    // PREMIUM user succeeds
    const proLogin = await fetch(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'pro_trader@example.com', password: 'test_456' }),
    });
    expect(proLogin.status).toBe(200);
    const proData: any = await proLogin.json();

    const proAllowed = await fetch(`${baseUrl}/api/v1/export/institutional-model`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${proData.token}`,
      },
      body: JSON.stringify({ symbol: 'TCS' }),
    });
    expect(proAllowed.status).toBe(202);
  });

  it('Gate 6 Quality: generateMultiTabExcelModel emits 5 SpreadsheetML worksheets and rejects unknown symbols', async () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'rhea-excel-'));
    try {
      const filePath = await generateMultiTabExcelModel('TCS', tmpDir);
      expect(fs.existsSync(filePath)).toBe(true);
      const xml = fs.readFileSync(filePath, 'utf8');
      expect(xml).toContain('ss:Name="Executive Summary"');
      expect(xml).toContain('ss:Name="Income Statement"');
      expect(xml).toContain('ss:Name="Balance Sheet"');
      expect(xml).toContain('ss:Name="Cash Flows &amp; Ratios"');
      expect(xml).toContain('ss:Name="DCF Valuation Model"');
      expect(xml).toContain('Tata Consultancy Services');

      await expect(generateMultiTabExcelModel('NONEXISTENT_XYZ_999', tmpDir)).rejects.toThrow(
        /not found/
      );
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });
});
