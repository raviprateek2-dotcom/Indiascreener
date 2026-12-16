import { describe, it, expect, vi, beforeEach } from 'vitest';

const queryMock = vi.fn();
const cacheGetMock = vi.fn().mockResolvedValue(null);
const cacheSetMock = vi.fn().mockResolvedValue(undefined);

vi.mock('../../src/screener/db/pool.js', () => ({
  pool: { query: queryMock },
}));
vi.mock('../../src/screener/cache/redis.js', () => ({
  cache: { get: cacheGetMock, set: cacheSetMock },
}));

describe('StatusService freshness, coverage & F&O ban semantics', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('keeps daily freshness CURRENT while 5Y price coverage is PARTIAL, and distinguishes confirmed zero-ban vs failed query', async () => {
    const { getRichSystemStatus } = await import('../../src/screener/analytics/statusService.js');
    const today = new Date().toISOString().slice(0, 10);

    queryMock.mockImplementation(async (sql: string) => {
      if (sql.includes('FROM companies')) return { rows: [{ c: 4972, d: today }] };
      if (sql.includes('MAX(date)::text AS d FROM price_history')) return { rows: [{ c: 1122339, d: today }] };
      if (sql.includes('WITH bounds AS')) return { rows: [{ total_companies: 4972, full_5y: 3800, partial_5y: 450, recent_listings: 722 }] };
      if (sql.includes('FROM financial_statements')) return { rows: [{ c: 100861, cos: 4800, d: today }] };
      if (sql.includes('FROM documents_and_filings')) return { rows: [{ c: 9599, d: today }] };
      if (sql.includes('FROM mcp_filing_chunks')) return { rows: [{ c: 2249, docs: 307, d: today }] };
      if (sql.includes('FROM institutional_flows_daily')) return { rows: [{ c: 62, d: today }] };
      if (sql.includes('FROM india_vix_history')) return { rows: [{ c: 244, d: today }] };
      if (sql.includes('FROM index_option_chains')) return { rows: [{ c: 206, d: today }] };
      if (sql.includes('FROM fno_ban_list')) return { rows: [{ c: 0, d: null }] };
      if (sql.includes('FROM mutual_fund_schemes')) return { rows: [{ c: 3000, d: today }] };
      if (sql.includes('FROM ipo_tracker')) return { rows: [{ c: 95, d: today }] };
      if (sql.includes('FROM commodity_snapshots')) return { rows: [{ c: 98, d: today }] };
      if (sql.includes('FROM scheduler_job_runs')) return { rows: [] };
      if (sql.includes('FROM scheduler_monitor_state')) return { rows: [{ monitoring_started_at: new Date().toISOString() }] };
      return { rows: [] };
    });

    const res = await getRichSystemStatus(true);
    expect(res.dimensions.freshness).toBe('CURRENT');
    expect(res.dimensions.coverage).toBe('PARTIAL');
    expect(res.overall_status).toBe('FRESH');
    expect(res.data_as_of).toBe(today);

    const ban = res.datasetsList.find((d: { key: string }) => d.key === 'fno_ban_list');
    expect(ban.freshness).toBe('CURRENT');
    expect(ban.rowCount).toBe(0);
    expect(ban.queryFailed).toBe(false);
  });

  it('never defaults to FRESH/CURRENT when critical queries fail', async () => {
    const { getRichSystemStatus } = await import('../../src/screener/analytics/statusService.js');
    queryMock.mockRejectedValue(new Error('DB connection lost'));

    const res = await getRichSystemStatus(true);
    expect(res.dimensions.freshness).toBe('UNAVAILABLE');
    expect(res.overall_status).toBe('UNKNOWN');
    expect(res.data_as_of).toBeNull();
    const ban = res.datasetsList.find((d: { key: string }) => d.key === 'fno_ban_list');
    expect(ban.freshness).toBe('UNAVAILABLE');
    expect(ban.rowCount).toBeNull();
    expect(ban.queryFailed).toBe(true);
  });
});
