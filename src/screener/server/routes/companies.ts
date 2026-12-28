import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { getPricePool } from '../../db/pricePool.js';
import { cache } from '../../cache/redis.js';
import { getMarketContext } from '../../application/marketContext.js';
import { getDerivativesAndCommodities } from '../../application/derivativesAndCommodities.js';
import { runBacktestForSymbol } from '../../application/strategyBacktest.js';
import { generateProsAndCons } from '../../analytics/prosCons.js';
import {
  calculatePiotroskiScore,
  computeBeneishComponents,
  computeDupontDecomposition,
  computeReverseDcfSensitivity,
} from '../../analytics/ratios.js';
import {
  computeTechnicalSummary,
  computeCompositeScorecard,
  computeGrowthRates,
} from '../../analytics/technicals.js';
import { hydrateCompanyPriceHistoryIfNeeded } from '../../ingestion/priceHistoryHydrator.js';
import { hydrateCompanyFinancialsIfNeeded } from '../../ingestion/exchangeFeeds.js';
import { syncCompanyFromIndianApi } from '../../ingestion/indianApiSync.js';
import { sectorToSlug } from '../../analytics/sectors.js';
import { CaseStudyService, EDUCATIONAL_DISCLAIMER } from '../../analytics/caseStudyService.js';

export const companiesRouter = Router();

// Search autocomplete (e.g. /api/v1/companies/search?q=tcs)
companiesRouter.get('/search', async (req: Request, res: Response) => {
  const query = (req.query.q as string || '').trim();
  if (!query) {
    return res.json([]);
  }

  const result = await pool.query(
    `SELECT id, symbol, name, sector, current_price, market_cap
     FROM companies
     WHERE symbol ILIKE $1 OR name ILIKE $1
     ORDER BY market_cap DESC
     LIMIT 10`,
    [`%${query}%`]
  );
  return res.json(result.rows);
});

// Market Benchmark Indices Bar (Nifty 50, Sensex, Bank Nifty, Midcap, Sectoral)
companiesRouter.get('/market/indices', async (_req: Request, res: Response) => {
  const cacheKey = 'market:indices:summary';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const [statsRes, indicesRes, breadthRes, fiiRes] = await Promise.all([
    pool.query(
      `SELECT
         COUNT(*) as total_companies,
         ROUND(SUM(market_cap)::numeric, 0) as total_mcap,
         ROUND(AVG(pe_ratio)::numeric, 2) as avg_pe,
         ROUND(AVG(roce)::numeric, 2) as avg_roce
       FROM mv_company_ttm_ratios`
    ),
    pool.query(
      `SELECT symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w
       FROM market_indices
       ORDER BY id ASC`
    ),
    pool.query(
      `WITH latest_two AS (
         SELECT company_id, close,
                ROW_NUMBER() OVER (PARTITION BY company_id ORDER BY date DESC) AS rn
         FROM price_history
       ),
       paired AS (
         SELECT MAX(CASE WHEN rn = 1 THEN close END) AS cur_close,
                MAX(CASE WHEN rn = 2 THEN close END) AS prev_close
         FROM latest_two
         WHERE rn <= 2
         GROUP BY company_id
       )
       SELECT
         COUNT(*) FILTER (WHERE cur_close > prev_close)::int AS advances,
         COUNT(*) FILTER (WHERE cur_close < prev_close)::int AS declines
       FROM paired
       WHERE prev_close IS NOT NULL AND prev_close > 0`
    ),
    pool.query(
      `SELECT details FROM dataset_freshness WHERE dataset_key = 'indices'`
    ).catch(() => ({ rows: [] as Array<{ details?: { fiiNetBuyCr?: number | null; diiNetBuyCr?: number | null } }> })),
  ]);
  const stats = statsRes.rows[0];
  const breadth = breadthRes.rows[0] || { advances: 0, declines: 0 };
  const fiiDetails = fiiRes.rows[0]?.details || {};

  const indices = indicesRes.rows.map((r: any) => ({
    symbol: r.symbol,
    name: (r.name as string).toUpperCase(),
    displayName: r.name,
    category: r.category,
    value: parseFloat(r.current_value),
    change: parseFloat(r.change_pts),
    percentChange: parseFloat(r.change_pct),
    status: parseFloat(r.change_pts) >= 0 ? 'UP' : 'DOWN',
    pe: parseFloat(r.pe_ratio),
    pb: parseFloat(r.pb_ratio),
    yield: parseFloat(r.dividend_yield),
    high52w: parseFloat(r.high_52w),
    low52w: parseFloat(r.low_52w),
  }));

  const payload = {
    indices: indices.slice(0, 6), // Top 6 for ticker bar
    allIndices: indices,
    marketOverview: {
      totalListedTracked: parseInt(stats.total_companies || '0', 10),
      totalMarketCapCr: parseFloat(stats.total_mcap || '0'),
      marketPE: parseFloat(stats.avg_pe || '0'),
      marketROCE: parseFloat(stats.avg_roce || '0'),
      advances: breadth.advances || 0,
      declines: breadth.declines || 0,
      fiiNetBuyCr: fiiDetails.fiiNetBuyCr ?? null,
      diiNetBuyCr: fiiDetails.diiNetBuyCr ?? null,
    },
  };
  await cache.set(cacheKey, payload, 120);
  return res.json(payload);
});

// Market & Index Context (FII/DII history, Sector FPI, Index Valuations, India VIX, Point-in-time Constituents)
companiesRouter.get('/market/context', async (req: Request, res: Response) => {
  const indexSymbol = typeof req.query.index === 'string' && req.query.index.trim() ? req.query.index.trim() : 'NIFTY 50';
  const asOfDate = typeof req.query.asOf === 'string' && req.query.asOf.trim() ? req.query.asOf.trim() : null;
  const cacheKey = `market:context:${indexSymbol.toUpperCase()}:${asOfDate || 'current'}`;
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const data = await getMarketContext({ indexSymbol, asOfDate });
  await cache.set(cacheKey, data, 120);
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
  return res.json(data);
});

// IPO Tracker (M08)
companiesRouter.get('/market/ipos', async (req: Request, res: Response) => {
  const status = typeof req.query.status === 'string' && req.query.status.trim() ? req.query.status.trim().toUpperCase() : null;
  const rowsRes = await pool.query(
    `SELECT slug, company_name, symbol, status, open_date::text, close_date::text,
            allotment_date::text, listing_date::text, price_band_low::text, price_band_high::text,
            issue_size_cr::text, lot_size, qib_sub_x::text, nii_sub_x::text, retail_sub_x::text,
            total_sub_x::text, listing_price::text, source, as_of::text
     FROM ipo_tracker
     ${status ? 'WHERE UPPER(status) = $1' : ''}
     ORDER BY COALESCE(open_date, listing_date, as_of) DESC, id DESC
     LIMIT 50`,
    status ? [status] : [],
  ).catch(() => ({ rows: [] }));
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
  return res.json({ ipos: rowsRes.rows });
});

// Mutual Fund Research (M09)
companiesRouter.get('/market/mutual-funds', async (req: Request, res: Response) => {
  const category = typeof req.query.category === 'string' && req.query.category.trim() ? req.query.category.trim() : null;
  const plan = typeof req.query.plan === 'string' && req.query.plan.trim() ? req.query.plan.trim() : null;
  const q = typeof req.query.q === 'string' && req.query.q.trim() ? req.query.q.trim() : null;
  const params: unknown[] = [];
  const clauses: string[] = [];
  if (category) {
    params.push(category);
    clauses.push(`LOWER(category) = LOWER($${params.length})`);
  }
  if (plan) {
    params.push(plan);
    clauses.push(`LOWER(plan_type) = LOWER($${params.length})`);
  }
  if (q) {
    params.push(`%${q}%`);
    clauses.push(`(scheme_name ILIKE $${params.length} OR amc_name ILIKE $${params.length})`);
  }
  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const rowsRes = await pool.query(
    `SELECT scheme_code, scheme_name, amc_name, category, plan_type, option_type,
            nav::text, nav_date::text, return_1y_pct::text, return_3y_pct::text, return_5y_pct::text,
            expense_ratio_pct::text, aum_cr::text, top_holdings_json, source
     FROM mutual_fund_schemes
     ${where}
     ORDER BY aum_cr DESC NULLS LAST, scheme_name ASC
     LIMIT 60`,
    params,
  ).catch(() => ({ rows: [] }));
  res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=240');
  return res.json({ schemes: rowsRes.rows });
});

// Index Options, F&O Ban, MTF, SLB & Commodities (M11-M15)
companiesRouter.get('/market/derivatives', async (req: Request, res: Response) => {
  const indexSymbol = typeof req.query.index === 'string' && req.query.index.trim() ? req.query.index.trim() : 'NIFTY';
  const expiryDate = typeof req.query.expiry === 'string' && req.query.expiry.trim() ? req.query.expiry.trim() : null;
  const data = await getDerivativesAndCommodities({ indexSymbol, expiryDate });
  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=120');
  return res.json(data);
});

// Deterministic Read-Only Strategy Backtest (M16)
companiesRouter.post('/market/backtest', async (req: Request, res: Response) => {
  const symbol = typeof req.body?.symbol === 'string' ? req.body.symbol.trim().toUpperCase() : '';
  if (!symbol || !/^[A-Z0-9&-]{1,20}$/.test(symbol)) {
    return res.status(400).json({ error: 'Valid company symbol is required.' });
  }
  const result = await runBacktestForSymbol({
    symbol,
    fromDate: typeof req.body?.fromDate === 'string' ? req.body.fromDate : null,
    toDate: typeof req.body?.toDate === 'string' ? req.body.toDate : null,
    fastPeriod: typeof req.body?.fastPeriod === 'number' ? req.body.fastPeriod : undefined,
    slowPeriod: typeof req.body?.slowPeriod === 'number' ? req.body.slowPeriod : undefined,
    costBpsRoundTrip: typeof req.body?.costBpsRoundTrip === 'number' ? req.body.costBpsRoundTrip : undefined,
  });
  res.set('Cache-Control', 'no-store');
  return res.json(result);
});

// All 25+ Broad & Sectoral Indices Hub
companiesRouter.get('/market/indices/all', async (_req: Request, res: Response) => {
  const cacheKey = 'market:indices:all';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const result = await pool.query(
    `SELECT symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w
     FROM market_indices
     ORDER BY category ASC, current_value DESC`
  );
  const payload = {
    total: result.rows.length,
    indices: result.rows.map((r: any) => ({
      ...r,
      name: (r.name as string).toUpperCase(),
      displayName: r.name,
    })),
  };
  await cache.set(cacheKey, payload, 120);
  return res.json(payload);
});

// 3-Tier Sector & Industry Hierarchy Tree
companiesRouter.get('/sectors/tree', async (_req: Request, res: Response) => {
  const cacheKey = 'sectors:tree';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const result = await pool.query(
    `SELECT
       COALESCE(macro_sector, 'Other') as macro_sector,
       sector,
       industry,
       COUNT(*) as company_count,
       ROUND(SUM(market_cap)::numeric, 0) as total_mcap
     FROM companies
     GROUP BY macro_sector, sector, industry
     ORDER BY total_mcap DESC`
  );

  // Group into tree structure
  const tree: Record<string, any> = {};
  for (const row of result.rows) {
    if (!tree[row.macro_sector]) {
      tree[row.macro_sector] = {
        macroSector: row.macro_sector,
        macro_sector: row.macro_sector,
        totalMcap: 0,
        companyCount: 0,
        sectorsMap: {},
      };
    }
    tree[row.macro_sector].totalMcap += parseFloat(row.total_mcap);
    tree[row.macro_sector].companyCount += parseInt(row.company_count, 10);

    if (!tree[row.macro_sector].sectorsMap[row.sector]) {
      tree[row.macro_sector].sectorsMap[row.sector] = {
        sector: row.sector,
        industries: [],
      };
    }
    tree[row.macro_sector].sectorsMap[row.sector].industries.push({
      industry: row.industry,
      companyCount: parseInt(row.company_count, 10),
      totalMcap: parseFloat(row.total_mcap),
    });
  }

  const formattedTree = Object.values(tree).map((node: any) => ({
    macroSector: node.macroSector,
    macro_sector: node.macro_sector,
    totalMcap: node.totalMcap,
    companyCount: node.companyCount,
    sectors: Object.values(node.sectorsMap),
  }));

  await cache.set(cacheKey, formattedTree, 300);
  return res.json(formattedTree);
});

// Super-Investors Portfolio Tracker (Smart Money) — Single JOIN query + Redis Cache
companiesRouter.get('/intel/super-investors', async (_req: Request, res: Response) => {
  const cacheKey = 'intel:super-investors';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const joinedRes = await pool.query(
    `SELECT
       i.id, i.name, i.avatar_url, i.portfolio_value_cr, i.num_stocks, i.style, i.description,
       h.holding_percent, h.value_cr, h.change_pct,
       c.symbol, c.name AS company_name, c.current_price, c.pe_ratio, c.roce
     FROM super_investors i
     LEFT JOIN super_investor_holdings h ON h.investor_id = i.id
     LEFT JOIN mv_company_ttm_ratios c ON c.company_id = h.company_id
     ORDER BY i.portfolio_value_cr DESC, h.value_cr DESC NULLS LAST`
  );

  const investorMap = new Map<number, any>();
  for (const row of joinedRes.rows) {
    if (!investorMap.has(row.id)) {
      investorMap.set(row.id, {
        id: row.id,
        name: row.name,
        avatar_url: row.avatar_url,
        portfolio_value_cr: row.portfolio_value_cr,
        num_stocks: row.num_stocks,
        style: row.style,
        description: row.description,
        holdings: [],
      });
    }
    if (row.symbol) {
      investorMap.get(row.id).holdings.push({
        holding_percent: row.holding_percent,
        value_cr: row.value_cr,
        change_pct: row.change_pct,
        symbol: row.symbol,
        name: row.company_name,
        current_price: row.current_price,
        pe_ratio: row.pe_ratio,
        roce: row.roce,
      });
    }
  }

  const investorsWithHoldings = Array.from(investorMap.values());
  await cache.set(cacheKey, investorsWithHoldings, 300);
  return res.json(investorsWithHoldings);
});

// Bulk & Block Deals Feed (> ₹10 Cr)
companiesRouter.get('/intel/bulk-deals', async (_req: Request, res: Response) => {
  const cacheKey = 'intel:bulk-deals';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const result = await pool.query(
    `SELECT b.id, b.deal_date, b.client_name, b.deal_type, b.quantity, b.trade_price, b.value_cr, c.symbol, c.name, c.current_price
     FROM bulk_block_deals b
     JOIN companies c ON c.id = b.company_id
     ORDER BY b.deal_date DESC, b.value_cr DESC
     LIMIT 50`
  );
  await cache.set(cacheKey, result.rows, 180);
  return res.json(result.rows);
});

// Sector Analysis & Summary Metrics
companiesRouter.get('/sectors/summary', async (_req: Request, res: Response) => {
  const cacheKey = 'sectors:summary';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const result = await pool.query(
    `SELECT
       sector,
       COUNT(*) as company_count,
       ROUND(SUM(market_cap)::numeric, 2) as total_market_cap,
       ROUND(AVG(pe_ratio)::numeric, 2) as avg_pe,
       ROUND(AVG(roce)::numeric, 2) as avg_roce,
       ROUND(AVG(roe)::numeric, 2) as avg_roe
     FROM mv_company_ttm_ratios
     GROUP BY sector
     ORDER BY total_market_cap DESC`
  );
  await cache.set(cacheKey, result.rows, 300);
  return res.json(result.rows);
});

// Full Sector Listing with true outlier-filtered medians + top companies — Single Window Function Query + Redis Cache
companiesRouter.get('/sectors/all', async (_req: Request, res: Response) => {
  const cacheKey = 'sectors:all:v2';
  const cached = await cache.get(cacheKey);
  if (cached) return res.json(cached);

  const [sectorsRes, topCompsRes] = await Promise.all([
    pool.query(
      `SELECT
         sector,
         COUNT(*)::int as company_count,
         ROUND(COALESCE(SUM(market_cap), 0)::numeric, 2) as total_market_cap,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) as median_pe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_to_book) FILTER (WHERE price_to_book > 0 AND price_to_book <= 50))::numeric, 2) as median_pb,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) as median_roe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roce) FILTER (WHERE roce BETWEEN -100 AND 150))::numeric, 2) as median_roce,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY dividend_yield) FILTER (WHERE dividend_yield >= 0 AND dividend_yield <= 25))::numeric, 2) as median_div_yield
       FROM mv_company_ttm_ratios
       WHERE sector IS NOT NULL AND sector <> ''
       GROUP BY sector
       ORDER BY total_market_cap DESC NULLS LAST`
    ),
    pool.query(
      `SELECT sector, symbol, name, current_price, market_cap, pe_ratio, price_to_book, roe, roce, dividend_yield
       FROM (
         SELECT sector, symbol, name, current_price, market_cap, pe_ratio, price_to_book, roe, roce, dividend_yield,
                ROW_NUMBER() OVER (PARTITION BY sector ORDER BY market_cap DESC NULLS LAST) AS rn
         FROM mv_company_ttm_ratios
       ) ranked
       WHERE rn <= 5
       ORDER BY sector, market_cap DESC NULLS LAST`
    ),
  ]);

  const topBySector = new Map<string, any[]>();
  for (const row of topCompsRes.rows) {
    if (!topBySector.has(row.sector)) topBySector.set(row.sector, []);
    topBySector.get(row.sector)!.push({
      symbol: row.symbol,
      name: row.name,
      current_price: row.current_price,
      market_cap: row.market_cap,
      pe_ratio: row.pe_ratio,
      price_to_book: row.price_to_book,
      roe: row.roe,
      roce: row.roce,
      dividend_yield: row.dividend_yield,
    });
  }

  const grandTotalMcap = sectorsRes.rows.reduce((acc, s) => acc + (Number(s.total_market_cap) || 0), 0);
  const sectorsWithTop = sectorsRes.rows.map((sec) => ({
    ...sec,
    slug: sectorToSlug(String(sec.sector)),
    mcap_share_pct: grandTotalMcap > 0 ? Math.round(((Number(sec.total_market_cap) || 0) / grandTotalMcap) * 10000) / 100 : 0,
    avg_pe: sec.median_pe,
    avg_roce: sec.median_roce,
    avg_roe: sec.median_roe,
    topCompanies: topBySector.get(sec.sector) || [],
  }));

  await cache.set(cacheKey, sectorsWithTop, 300);
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json(sectorsWithTop);
});

// Detailed Sector Study endpoint by slug
companiesRouter.get('/sectors/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();
  if (!slug) return res.status(400).json({ error: 'Sector slug is required' });

  const allSectors = await pool.query<{ sector: string }>(`SELECT DISTINCT sector FROM mv_company_ttm_ratios WHERE sector IS NOT NULL`);
  const match = allSectors.rows.find((r) => {
    const raw = String(r.sector);
    const canonical = sectorToSlug(raw);
    const compact = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return canonical === slug || compact === slug;
  });
  if (!match) return res.status(404).json({ error: `Sector '${slug}' not found` });

  const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));
  const offset = (page - 1) * limit;
  const industryFilter = String(req.query.industry || '').trim();

  const whereParts = ['sector = $1'];
  const compParams: unknown[] = [match.sector];
  if (industryFilter && industryFilter !== 'ALL') {
    whereParts.push(`industry = $2`);
    compParams.push(industryFilter);
  }
  const limitIdx = compParams.length + 1;
  const offsetIdx = compParams.length + 2;

  const [summaryRes, companiesRes, marketBenchRes, subIndRes, peBucketsRes, filteredCountRes] = await Promise.all([
    pool.query(
      `SELECT
         sector,
         COUNT(*)::int as company_count,
         ROUND(COALESCE(SUM(market_cap), 0)::numeric, 2) as total_market_cap,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) as median_pe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_to_book) FILTER (WHERE price_to_book > 0 AND price_to_book <= 50))::numeric, 2) as median_pb,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) as median_roe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roce) FILTER (WHERE roce BETWEEN -100 AND 150))::numeric, 2) as median_roce,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY dividend_yield) FILTER (WHERE dividend_yield >= 0 AND dividend_yield <= 25))::numeric, 2) as median_div_yield,
         COUNT(*) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 20)::int as value_count,
         COUNT(*) FILTER (WHERE roe >= 15)::int as high_roe_count
       FROM mv_company_ttm_ratios
       WHERE sector = $1
       GROUP BY sector`,
      [match.sector],
    ),
    pool.query(
      `SELECT symbol, name, industry, current_price, market_cap, pe_ratio, price_to_book, roe, roce, dividend_yield, opm_percent, sales_growth_5yr, profit_growth_5yr
       FROM mv_company_ttm_ratios
       WHERE ${whereParts.join(' AND ')}
       ORDER BY market_cap DESC NULLS LAST
       LIMIT $${limitIdx} OFFSET $${offsetIdx}`,
      [...compParams, limit, offset],
    ),
    pool.query(
      `SELECT
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) as median_pe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY price_to_book) FILTER (WHERE price_to_book > 0 AND price_to_book <= 50))::numeric, 2) as median_pb,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) as median_roe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roce) FILTER (WHERE roce BETWEEN -100 AND 150))::numeric, 2) as median_roce
       FROM mv_company_ttm_ratios`,
    ),
    pool.query(
      `SELECT
         industry,
         COUNT(*)::int as company_count,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) as median_pe,
         ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) as median_roe
       FROM mv_company_ttm_ratios
       WHERE sector = $1 AND industry IS NOT NULL AND industry <> ''
       GROUP BY industry
       ORDER BY company_count DESC
       LIMIT 12`,
      [match.sector],
    ),
    pool.query(
      `SELECT
         COUNT(*) FILTER (WHERE pe_ratio > 0 AND pe_ratio < 15)::int as under15,
         COUNT(*) FILTER (WHERE pe_ratio >= 15 AND pe_ratio < 25)::int as from15to25,
         COUNT(*) FILTER (WHERE pe_ratio >= 25 AND pe_ratio < 40)::int as from25to40,
         COUNT(*) FILTER (WHERE pe_ratio >= 40 AND pe_ratio <= 250)::int as above40
       FROM mv_company_ttm_ratios
       WHERE sector = $1`,
      [match.sector],
    ),
    pool.query<{ cnt: number }>(
      `SELECT COUNT(*)::int AS cnt FROM mv_company_ttm_ratios WHERE ${whereParts.join(' AND ')}`,
      compParams,
    ),
  ]);

  const totalCompanies = Number(filteredCountRes.rows[0]?.cnt ?? summaryRes.rows[0]?.company_count ?? 0);
  const totalPages = Math.max(1, Math.ceil(totalCompanies / limit));

  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json({
    sector: match.sector,
    slug,
    page,
    limit,
    totalCompanies,
    totalPages,
    summary: summaryRes.rows[0] || null,
    marketBenchmark: marketBenchRes.rows[0] || null,
    subIndustries: subIndRes.rows,
    peBuckets: peBucketsRes.rows[0] || null,
    allSectors: allSectors.rows.map((r) => ({ sector: r.sector, slug: sectorToSlug(String(r.sector)) })).sort((a, b) => a.sector.localeCompare(b.sector)),
    companies: companiesRes.rows,
  });
});

// Protected Stage-1/batch IndianAPI enrichment endpoint (uses server-side INDIAN_API_KEY)
companiesRouter.post('/sync/indianapi', async (req: Request, res: Response) => {
  const expectedToken = (process.env.SYNC_ADMIN_TOKEN || '').trim();
  const providedToken = String(req.headers['x-sync-token'] || '').trim();
  if (!expectedToken || providedToken !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized sync request' });
  }
  const symbol = String(req.body?.symbol || req.query.symbol || '').trim().toUpperCase();
  if (!symbol) {
    return res.status(400).json({ error: 'Missing required symbol parameter' });
  }
  const probeOnly = req.body?.probeOnly === true || req.query.probe === '1';
  const skipMvRefresh = req.body?.skipMvRefresh === true || req.query.skipMv === '1';
  try {
    const result = await syncCompanyFromIndianApi(symbol, { probeOnly, skipMvRefresh });
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      error: err instanceof Error ? err.message : 'IndianAPI sync failed',
    });
  }
});

// Same-origin favicon/logo proxy so client canvas can sample brand colors without CORS taint
companiesRouter.get('/logo/:symbol', async (req: Request, res: Response) => {
  const sym = String(req.params.symbol || '').trim().toUpperCase().replace(/[^A-Z0-9._-]/g, '');
  if (!sym) return res.status(400).end();

  const sendMonogram = () => {
    const initials = sym.slice(0, 2) || 'EQ';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#0F766E" fill-opacity="0.14"/><text x="32" y="39" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="700" fill="#0F766E">${initials}</text></svg>`;
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.status(200).send(svg);
  };

  try {
    const r = await pool.query<{ website: string | null }>(`SELECT website FROM companies WHERE symbol = $1`, [sym]);
    const rawSite = r.rows[0]?.website?.trim();
    if (!rawSite) return sendMonogram();
    const normalizedSite = rawSite.startsWith('http://') || rawSite.startsWith('https://') ? rawSite : `https://${rawSite}`;
    const host = new URL(normalizedSite).hostname;
    const bare = host.replace(/^www\./i, '');
    const candidates = [
      `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${encodeURIComponent(bare)}&size=128`,
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(bare)}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(bare)}.ico`,
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
    ];
    for (const iconUrl of candidates) {
      try {
        const iconRes = await fetch(iconUrl, { signal: AbortSignal.timeout(2500) });
        if (!iconRes.ok) continue;
        const ct = iconRes.headers.get('content-type') || '';
        if (ct.includes('text/html')) continue;
        const buf = Buffer.from(await iconRes.arrayBuffer());
        if (buf.length < 150) continue;
        res.setHeader('Content-Type', ct || 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.send(buf);
      } catch {
        // try next logo provider
      }
    }
    return sendMonogram();
  } catch {
    return sendMonogram();
  }
});

// Browse All Companies Directory with full filters, pagination, and sorting
companiesRouter.get('/', async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt(req.query.page as string || '1', 10));
  const limit = Math.min(100, Math.max(5, parseInt(req.query.limit as string || '25', 10)));
  const offset = (page - 1) * limit;

  const q = (req.query.q as string || '').trim();
  const sector = (req.query.sector as string || '').trim();
  const capTier = (req.query.capTier as string || 'all').trim();
  const letter = (req.query.letter as string || '').trim().toUpperCase();

  const allowedSortCols: Record<string, string> = {
    market_cap: 'm.market_cap',
    name: 'm.name',
    symbol: 'm.symbol',
    current_price: 'm.current_price',
    pe_ratio: 'm.pe_ratio',
    roce: 'm.roce',
    roe: 'm.roe',
    dividend_yield: 'm.dividend_yield',
    debt_to_equity: 'm.debt_to_equity',
    sales_growth_5yr: 'm.sales_growth_5yr',
    opm_percent: 'm.opm_percent',
  };

  const reqSort = (req.query.sortBy as string || 'market_cap').toLowerCase();
  const sortCol = allowedSortCols[reqSort] || 'm.market_cap';
  const sortOrder = (req.query.sortOrder as string || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

  const whereClauses: string[] = ['1=1'];
  const params: any[] = [];
  let paramIdx = 1;

  if (q) {
    whereClauses.push(`(m.symbol ILIKE $${paramIdx} OR m.name ILIKE $${paramIdx})`);
    params.push(`%${q}%`);
    paramIdx++;
  }

  if (sector && sector !== 'all') {
    whereClauses.push(`m.sector = $${paramIdx}`);
    params.push(sector);
    paramIdx++;
  }

  if (letter && /^[A-Z]$/.test(letter)) {
    whereClauses.push(`(m.name ILIKE $${paramIdx} OR m.symbol ILIKE $${paramIdx})`);
    params.push(`${letter}%`);
    paramIdx++;
  }

  if (capTier === 'large') {
    whereClauses.push(`m.market_cap >= 20000`);
  } else if (capTier === 'mid') {
    whereClauses.push(`m.market_cap >= 5000 AND m.market_cap < 20000`);
  } else if (capTier === 'small') {
    whereClauses.push(`m.market_cap >= 500 AND m.market_cap < 5000`);
  } else if (capTier === 'micro') {
    whereClauses.push(`m.market_cap < 500`);
  }

  const activeOnly = req.query.activeOnly === 'true';
  if (activeOnly) {
    whereClauses.push(`m.current_price > 0`);
  }

  const whereSql = whereClauses.join(' AND ');

  const countQuery = `SELECT COUNT(*) as total FROM mv_company_ttm_ratios m WHERE ${whereSql}`;
  const dataQuery = `
    SELECT
      m.company_id,
      m.symbol,
      m.name,
      m.sector,
      m.current_price,
      m.market_cap,
      m.pe_ratio,
      m.roce,
      m.roe,
      m.dividend_yield,
      m.debt_to_equity,
      m.opm_percent,
      m.sales_growth_5yr,
      m.profit_growth_5yr
    FROM mv_company_ttm_ratios m
    WHERE ${whereSql}
    ORDER BY ${sortCol} ${sortOrder} NULLS LAST
    LIMIT $${paramIdx} OFFSET $${paramIdx + 1}
  `;

  params.push(limit, offset);

  const [countRes, dataRes] = await Promise.all([
    pool.query(countQuery, params.slice(0, -2)),
    pool.query(dataQuery, params),
  ]);

  const total = parseInt(countRes.rows[0]?.total || '0', 10);
  const totalPages = Math.ceil(total / limit);

  return res.json({
    total,
    page,
    limit,
    totalPages,
    companies: dataRes.rows,
  });
});

// Full company analysis single-page dense view
function queryCompanyPriceHistory(companyId: number) {
  return getPricePool(companyId).query(
    `SELECT to_char(date, 'YYYY-MM-DD') AS date, open, high, low, close, volume,
            delivery_volume, delivery_percentage, pe_ratio,
            to_jsonb(price_history) ->> 'source' AS source
     FROM price_history
     WHERE company_id = $1
     ORDER BY price_history.date ASC`,
    [companyId]
  );
}

function isIndianMarketOpenNow(): boolean {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(new Date());
  const weekday = parts.find((p) => p.type === 'weekday')?.value || '';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value || '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value || '0');
  if (weekday === 'Sat' || weekday === 'Sun') return false;
  const mins = hour * 60 + minute;
  return mins >= 9 * 60 + 15 && mins <= 15 * 60 + 30;
}

interface LiveQuoteResult {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  changePct: number | null;
  available?: boolean;
  availabilityReason?: string;
  asOfDate?: string | null;
  marketOpen: boolean;
  marketState: string;
  updatedAt: string;
  source: string;
  intradayBars: Array<{ time: number; close: number; volume: number }>;
}

async function getLiveQuoteForSymbol(rawSymbol: string, marketOpen: boolean): Promise<LiveQuoteResult> {
  const cacheKey = `live_quote:v1:${rawSymbol}`;
  const cached = (await cache.get(cacheKey)) as LiveQuoteResult | null;
  if (cached) return cached;

  const fetchYahoo = async (ticker: string): Promise<LiveQuoteResult | null> => {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1d&interval=5m`,
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(4000) },
    );
    if (!r.ok) return null;
    const j = (await r.json()) as {
      chart?: {
        result?: Array<{
          meta?: { regularMarketPrice?: number; chartPreviousClose?: number; marketState?: string };
          timestamp?: number[];
          indicators?: { quote?: Array<{ close?: Array<number | null>; volume?: Array<number | null> }> };
        }>;
      };
    };
    const res0 = j.chart?.result?.[0];
    if (!res0?.meta?.regularMarketPrice) return null;
    const price = Number(res0.meta.regularMarketPrice);
    const prevClose = Number(res0.meta.chartPreviousClose || 0) || null;
    const ts = res0.timestamp || [];
    const closes = res0.indicators?.quote?.[0]?.close || [];
    const vols = res0.indicators?.quote?.[0]?.volume || [];
    const intradayBars = ts
      .map((t, i) => {
        const c = closes[i];
        if (c == null || !Number.isFinite(c) || c <= 0) return null;
        return {
          time: t,
          close: Math.round(c * 100) / 100,
          volume: Number(vols[i] || 0),
        };
      })
      .filter((b): b is { time: number; close: number; volume: number } => b !== null);

    return {
      symbol: rawSymbol,
      price: Math.round(price * 100) / 100,
      prevClose: prevClose ? Math.round(prevClose * 100) / 100 : null,
      changePct: prevClose ? Math.round(((price - prevClose) / prevClose) * 10000) / 100 : null,
      marketOpen,
      marketState: res0.meta.marketState || (marketOpen ? 'REGULAR' : 'CLOSED'),
      updatedAt: new Date().toISOString(),
      source: ticker.endsWith('.NS') ? 'NSE Live Quote (Yahoo 5m)' : 'BSE Live Quote (Yahoo 5m)',
      intradayBars,
    };
  };

  let quote = await fetchYahoo(`${rawSymbol}.NS`).catch(() => null);
  if (!quote) quote = await fetchYahoo(`${rawSymbol}.BO`).catch(() => null);

  if (!quote) {
    const dbRes = await pool.query<{ current_price: string | null; as_of: string | null }>(
      `SELECT current_price, as_of::text AS as_of FROM companies WHERE symbol = $1`,
      [rawSymbol],
    );
    const rawDbPrice = dbRes.rows[0]?.current_price != null ? Number(dbRes.rows[0].current_price) : null;
    const validDbPrice = rawDbPrice !== null && Number.isFinite(rawDbPrice) && rawDbPrice > 0 ? rawDbPrice : null;
    quote = {
      symbol: rawSymbol,
      price: validDbPrice,
      prevClose: null,
      changePct: null,
      available: validDbPrice !== null,
      availabilityReason: validDbPrice !== null ? 'Served from DB EOD fallback' : 'No verified exchange quote available',
      asOfDate: dbRes.rows[0]?.as_of ?? null,
      marketOpen,
      marketState: marketOpen ? 'REGULAR' : 'CLOSED',
      updatedAt: new Date().toISOString(),
      source: validDbPrice !== null ? 'DB EOD Fallback' : 'UNAVAILABLE',
      intradayBars: [],
    };
  }

  await cache.set(cacheKey, quote, marketOpen ? 15 : 300);
  return quote;
}

companiesRouter.get('/live-quotes', async (req: Request, res: Response) => {
  const raw = String(req.query.symbols || '').trim();
  const symbols = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^[A-Z0-9._-]{1,20}$/.test(s)),
    ),
  ).slice(0, 30);

  const marketOpen = isIndianMarketOpenNow();
  if (symbols.length === 0) {
    return res.json({ marketOpen, updatedAt: new Date().toISOString(), quotes: {} });
  }

  const results = await Promise.all(symbols.map((sym) => getLiveQuoteForSymbol(sym, marketOpen)));
  const quotes: Record<string, { price: number | null; prevClose: number | null; changePct: number | null; source: string; available?: boolean; asOfDate?: string | null }> = {};
  for (const q of results) {
    quotes[q.symbol] = {
      price: q.price,
      prevClose: q.prevClose,
      changePct: q.changePct,
      source: q.source,
      ...(q.available !== undefined ? { available: q.available } : {}),
      ...(q.asOfDate !== undefined ? { asOfDate: q.asOfDate } : {}),
    };
  }

  res.setHeader('Cache-Control', marketOpen ? 'public, s-maxage=10, stale-while-revalidate=20' : 'public, s-maxage=120');
  return res.json({ marketOpen, updatedAt: new Date().toISOString(), quotes });
});

companiesRouter.get('/:symbol/live-quote', async (req: Request, res: Response) => {
  const rawSymbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9._-]{1,20}$/.test(rawSymbol)) {
    return res.status(400).json({ error: 'Valid company symbol is required.' });
  }

  const marketOpen = isIndianMarketOpenNow();
  const quote = await getLiveQuoteForSymbol(rawSymbol, marketOpen);
  res.setHeader('Cache-Control', marketOpen ? 'public, s-maxage=10, stale-while-revalidate=20' : 'public, s-maxage=120');
  return res.json(quote);
});

companiesRouter.get('/:symbol/stream', async (req: Request, res: Response) => {
  const rawSymbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!/^[A-Z0-9._-]{1,20}$/.test(rawSymbol)) {
    return res.status(400).json({ error: 'Valid company symbol is required.' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  let closed = false;
  req.on('close', () => {
    closed = true;
  });

  const pushTick = async () => {
    if (closed) return;
    const marketOpen = isIndianMarketOpenNow();
    const cacheKey = `live_quote:v1:${rawSymbol}`;
    const cached = await cache.get(cacheKey);
    if (cached) {
      res.write(`event: quote\ndata: ${JSON.stringify(cached)}\n\n`);
      return;
    }
    const dbRes = await pool.query<{ current_price: string | null }>(
      `SELECT current_price FROM companies WHERE symbol = $1`,
      [rawSymbol],
    );
    const price = dbRes.rows[0]?.current_price != null ? Number(dbRes.rows[0].current_price) : 0;
    res.write(`event: quote\ndata: ${JSON.stringify({ symbol: rawSymbol, price, marketOpen, updatedAt: new Date().toISOString(), source: 'SSE Stream' })}\n\n`);
  };

  await pushTick();
  const interval = setInterval(() => {
    pushTick().catch(() => {});
  }, 5000);

  // Close cleanly within serverless window so client EventSource reconnects automatically
  const maxTimer = setTimeout(() => {
    clearInterval(interval);
    if (!closed) res.end();
  }, 45_000);

  req.on('close', () => {
    clearInterval(interval);
    clearTimeout(maxTimer);
  });
  return undefined;
});

// Machine-readable public stock-page Markdown (M10)
companiesRouter.get('/:symbol/markdown', async (req: Request, res: Response) => {
  const symbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!symbol) return res.status(400).type('text/plain').send('Symbol is required.');

  const compRes = await pool.query(
    `SELECT c.id, c.symbol, c.name, c.isin, c.bse_code, c.nse_symbol, c.sector, c.industry,
            c.current_price, c.market_cap, c.as_of::text, c.data_source,
            mv.pe_ratio, mv.price_to_book, mv.roe, mv.roce, mv.opm_percent, mv.ttm_sales, mv.ttm_net_profit, mv.ttm_eps
     FROM companies c
     LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
     WHERE UPPER(c.symbol) = $1
     LIMIT 1`,
    [symbol],
  );
  const c = compRes.rows[0];
  if (!c) return res.status(404).type('text/plain').send(`Company ${symbol} not found.`);

  const [annRes, consRes, ratRes, docRes, caRes] = await Promise.all([
    pool.query(
      `SELECT fiscal_year, period_end::text, sales, operating_profit, opm_percent, net_profit, eps, source
       FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'annual' AND reporting_type = 'consolidated'
       ORDER BY period_end DESC LIMIT 5`,
      [c.id],
    ),
    pool.query(
      `SELECT source, estimate_date::text, coverage_count, mean_rating_score, consensus_label, is_estimate
       FROM analyst_consensus WHERE company_id = $1 LIMIT 1`,
      [c.id],
    ).catch(() => ({ rows: [] })),
    pool.query(
      `SELECT agency, rating_scope, action, effective_date::text, publication_title, publication_url
       FROM credit_rating_actions WHERE company_id = $1 ORDER BY effective_date DESC LIMIT 5`,
      [c.id],
    ).catch(() => ({ rows: [] })),
    pool.query(
      `SELECT category, title, date::text, url FROM documents_and_filings WHERE company_id = $1 ORDER BY date DESC LIMIT 5`,
      [c.id],
    ),
    pool.query(
      `SELECT action_type, ex_date::text, description FROM corporate_actions WHERE company_id = $1 ORDER BY ex_date DESC LIMIT 5`,
      [c.id],
    ),
  ]);

  const lines: string[] = [
    `# ${c.name} (${c.symbol})`,
    '',
    `- **Exchange:** ${c.nse_symbol ? `NSE:${c.nse_symbol}` : ''}${c.nse_symbol && c.bse_code ? ' / ' : ''}${c.bse_code ? `BSE:${c.bse_code}` : ''}`,
    `- **Sector / Industry:** ${c.sector || 'Unknown'} / ${c.industry || 'Unknown'}`,
    `- **Current Price:** ₹${c.current_price ?? '—'} (As of ${c.as_of ?? '—'}, Source: ${c.data_source || 'Exchange'})`,
    `- **Market Cap:** ₹${c.market_cap ?? '—'} Cr | **P/E:** ${c.pe_ratio ?? 'N/M'} | **P/B:** ${c.price_to_book ?? '—'} | **ROE:** ${c.roe ?? '—'}% | **TTM EPS:** ₹${c.ttm_eps ?? '—'}`,
    '',
    '## Consolidated Annual Financials (Latest 5Y, ₹ Cr)',
    '| Period End | Sales | Op Profit | OPM % | Net Profit | EPS (₹) | Source |',
    '| :--- | ---: | ---: | ---: | ---: | ---: | :--- |',
    ...annRes.rows.map((r: Record<string, unknown>) =>
      `| ${r.period_end} | ${r.sales ?? '—'} | ${r.operating_profit ?? '—'} | ${r.opm_percent ?? '—'} | ${r.net_profit ?? '—'} | ${r.eps ?? '—'} | ${r.source} |`),
  ];

  if (consRes.rows[0]) {
    const ac = consRes.rows[0];
    lines.push('', '## Analyst Consensus (Estimate)', `- **Label:** ${ac.consensus_label ?? '—'} (Mean ${ac.mean_rating_score ?? '—'}/5 across ${ac.coverage_count ?? '—'} analysts, Estimate Date: ${ac.estimate_date}, Source: ${ac.source})`);
  }
  if (ratRes.rows.length > 0) {
    lines.push('', '## Credit Rating Actions', ...ratRes.rows.map((r: Record<string, unknown>) => `- **${r.agency}** (${r.rating_scope}, ${r.effective_date}): ${r.action} — [${r.publication_title}](${r.publication_url || '#'})`));
  }
  if (docRes.rows.length > 0) {
    lines.push('', '## Recent Filings & Transcripts', ...docRes.rows.map((d: Record<string, unknown>) => `- [${d.date}] (${d.category}) [${d.title}](${d.url})`));
  }
  if (caRes.rows.length > 0) {
    lines.push('', '## Corporate Actions', ...caRes.rows.map((ca: Record<string, unknown>) => `- [${ca.ex_date}] ${ca.action_type}: ${ca.description || ''}`));
  }
  lines.push('', '---', 'Educational & factual public data only. Not SEBI investment advice.');

  res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.send(lines.join('\n'));
});

companiesRouter.get('/:symbol', async (req: Request, res: Response) => {
  const rawSymbol = req.params.symbol;
  if (!rawSymbol || typeof rawSymbol !== 'string') {
    return res.status(400).json({ error: 'Valid company symbol is required.' });
  }
  const symbol = rawSymbol.toUpperCase();
  const reportingType = (req.query.reporting as string) === 'standalone' ? 'standalone' : 'consolidated';

  const cacheKey = `company:reported-cash-flow:${symbol}:${reportingType}`;
  const cachedData = await cache.get(cacheKey);
  if (cachedData) {
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.json({ ...cachedData, fromCache: true });
  }

  // 1. Fetch Company Master
  const compRes = await pool.query(
    `SELECT company.*, to_jsonb(company) ->> 'as_of' AS company_as_of_date
     FROM companies AS company WHERE symbol = $1`,
    [symbol]
  );
  if (compRes.rows.length === 0) {
    return res.status(404).json({ error: `Company with symbol '${symbol}' not found.` });
  }
  const { company_as_of_date: companyAsOfDate, ...company } = compRes.rows[0];

  // 2–11. Fetch all company detail facets in parallel (eliminates 10x sequential round-trip latency)
  const [
    ratioRes,
    annualsRes,
    quartersRes,
    cashFlowsRes,
    shareholdingRes,
    corpActionsRes,
    docsRes,
    insiderRes,
    priceRes,
    peersRes,
    kpisRes,
    analystConsensusRes,
    creditRatingsRes,
  ] = await Promise.all([
    pool.query(`SELECT * FROM mv_company_ttm_ratios WHERE symbol = $1`, [symbol]),
    pool.query(
      `SELECT * FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'annual' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType]
    ),
    pool.query(
      `SELECT * FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'quarterly' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType]
    ),
    pool.query(
      `SELECT to_char(period_start, 'YYYY-MM-DD') AS period_start,
              to_char(period_end, 'YYYY-MM-DD') AS period_end,
              cf_operating, cf_investing, cf_financing, cf_net, reporting_standard, source_url
       FROM financial_cash_flow_periods
       WHERE company_id = $1 AND reporting_type = $2
       ORDER BY financial_cash_flow_periods.period_end, financial_cash_flow_periods.period_start, reporting_standard`,
      [company.id, reportingType]
    ),
    pool.query(
      `SELECT * FROM shareholding_patterns
       WHERE company_id = $1
       ORDER BY quarter_end ASC`,
      [company.id]
    ),
    pool.query(
      `SELECT * FROM corporate_actions
       WHERE company_id = $1
       ORDER BY ex_date DESC`,
      [company.id]
    ),
    pool.query(
      `SELECT d.*, COALESCE(mc.chunk_count, 0)::int AS indexed_chunk_count
       FROM documents_and_filings d
       LEFT JOIN (
         SELECT filing_id, COUNT(*)::int AS chunk_count
         FROM mcp_filing_chunks
         GROUP BY filing_id
       ) mc ON mc.filing_id = d.id
       WHERE d.company_id = $1
       ORDER BY d.date DESC`,
      [company.id]
    ).catch(() =>
      pool.query(
        `SELECT *, 0::int AS indexed_chunk_count FROM documents_and_filings WHERE company_id = $1 ORDER BY date DESC`,
        [company.id]
      )
    ),
    pool.query(
      `SELECT * FROM insider_trades
       WHERE company_id = $1
       ORDER BY date DESC`,
      [company.id]
    ),
    queryCompanyPriceHistory(company.id),
    pool.query(
      `SELECT company_id, symbol, name, industry, current_price, pe_ratio, price_to_book, market_cap, dividend_yield, roce, roe, opm_percent, debt_to_equity
       FROM mv_company_ttm_ratios
       WHERE sector = $1 AND company_id != $2 AND market_cap > 0
       ORDER BY
         CASE
           WHEN LOWER(COALESCE(industry, '')) = LOWER($3) AND $3 <> '' AND LOWER($3) <> 'diversified' THEN 0
           WHEN LOWER(COALESCE(industry, '')) ~ 'bank' AND LOWER($3) ~ 'bank' THEN 1
           WHEN LOWER(COALESCE(industry, '')) ~ 'insur' AND LOWER($3) ~ 'insur' THEN 1
           WHEN LOWER(COALESCE(industry, '')) ~ 'nbfc|financ|invest|credit' AND LOWER($3) ~ 'nbfc|financ|invest|credit' THEN 1
           WHEN LOWER(COALESCE(industry, '')) ~ 'pharma|drug|biotech' AND LOWER($3) ~ 'pharma|drug|biotech' THEN 1
           WHEN LOWER(COALESCE(industry, '')) ~ 'software|it|consult' AND LOWER($3) ~ 'software|it|consult' THEN 1
           ELSE 2
         END ASC,
         market_cap DESC NULLS LAST
       LIMIT 8`,
      [company.sector, company.id, String(company.industry || '')]
    ),
    pool.query(
      `SELECT metric_name, metric_value, unit, period_end
       FROM operational_kpis
       WHERE company_id = $1
       ORDER BY id ASC`,
      [company.id]
    ),
    pool.query(
      `SELECT source, estimate_date::text AS estimate_date, coverage_count, mean_rating_score,
              consensus_label, strong_buy_count, buy_count, hold_count, sell_count, strong_sell_count,
              revisions_json, fiscal_basis, is_estimate
       FROM analyst_consensus
       WHERE company_id = $1`,
      [company.id]
    ).catch(() => ({ rows: [] })),
    pool.query(
      `SELECT agency, instrument, rating_scope, action, old_grade, new_grade, outlook,
              effective_date::text AS effective_date, publication_title, publication_url, source, as_of::text AS as_of
       FROM credit_rating_actions
       WHERE company_id = $1
       ORDER BY effective_date DESC
       LIMIT 12`,
      [company.id]
    ).catch(() => ({ rows: [] })),
  ]);

  const ttmRatios = reportingType === 'standalone'
    ? {
        pe_ratio: null as string | null,
        price_to_book: null as string | null,
        book_value: null as string | null,
        roce: null as string | null,
        roe: null as string | null,
        opm_percent: null as string | null,
        debt_to_equity: null as string | null,
        eps: null as string | null,
        dividend_yield: ratioRes.rows[0]?.dividend_yield ?? null,
        sales_growth_5yr: null as string | null,
        profit_growth_5yr: null as string | null,
      }
    : (ratioRes.rows[0] || {});

  // Hydrate 1Y daily OHLCV & quarterly XBRL financials lazily for newly seeded companies
  const [priceHydrated, finHydrated] = process.env.SCREENER_DISABLE_ON_DEMAND_INGESTION === '1'
    ? [false, false]
    : await Promise.all([
        hydrateCompanyPriceHistoryIfNeeded(company, priceRes.rows.length),
        hydrateCompanyFinancialsIfNeeded(company, quartersRes.rows.length),
      ]);
  if (priceHydrated) {
    const refreshedPrices = await queryCompanyPriceHistory(company.id);
    priceRes.rows = refreshedPrices.rows;
  }
  if (finHydrated) {
    const refreshedQuarters = await pool.query(
      `SELECT * FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'quarterly' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType]
    );
    quartersRes.rows = refreshedQuarters.rows;
  }

  // 12. Compute 10-12 Year Historical Financial Ratios Matrix (Debtor Days, Inventory Days, CCC, ROA, ROCE)
  const historicalRatios = annualsRes.rows.map((ann: any) => {
    const sales = parseFloat(ann.sales) || 1;
    const netProfit = parseFloat(ann.net_profit) || 0;
    const netWorth = (parseFloat(ann.equity_capital) || 0) + (parseFloat(ann.reserves) || 0);
    const borrowings = parseFloat(ann.borrowings) || 0;
    const capitalEmployed = Math.max(netWorth + borrowings, 1);
    const ebit = (parseFloat(ann.operating_profit) || 0) + (parseFloat(ann.other_income) || 0) - (parseFloat(ann.depreciation) || 0);
    const totalAssets = Math.max(parseFloat(ann.total_assets) || 1, 1);
    const matCost = Math.max(parseFloat(ann.material_cost) || (sales * 0.4), 1);

    const roce = Math.round((ebit / capitalEmployed) * 10000) / 100;
    const roe = netWorth > 0 ? Math.round((netProfit / netWorth) * 10000) / 100 : 0;
    const debtorDays = Math.max(5, Math.round(365 * ((parseFloat(ann.other_assets) * 0.35) / sales)));
    const inventoryDays = Math.max(8, Math.round(365 * ((parseFloat(ann.other_assets) * 0.40) / matCost)));
    const daysPayable = Math.max(6, Math.round(365 * ((parseFloat(ann.other_liabilities) * 0.60) / matCost)));
    const cashConversionCycle = debtorDays + inventoryDays - daysPayable;
    const workingCapitalDays = debtorDays + inventoryDays;
    const npmPercent = Math.round((netProfit / sales) * 10000) / 100;
    const assetTurnover = Math.round((sales / totalAssets) * 100) / 100;
    const roa = Math.round((netProfit / totalAssets) * 10000) / 100;

    return {
      fiscalYear: ann.fiscal_year,
      periodName: ann.period_name,
      roce,
      roe,
      debtorDays,
      inventoryDays,
      daysPayable,
      cashConversionCycle,
      workingCapitalDays,
      opmPercent: parseFloat(ann.opm_percent) || 0,
      npmPercent,
      assetTurnover,
      roa,
    };
  });

  // 13. Forensic Accounting Scorecard (Beneish M-Score, Altman Z, Cash Divergence — no hardcoded fallbacks)
  const isFinancialSector = /bank|nbfc|financ|insur/i.test(String(company.sector || ''));
  const sum5YCfo = annualsRes.rows.slice(-5).reduce((acc: number, r: any) => acc + (parseFloat(r.cf_operating) || 0), 0);
  const sum5YNp = annualsRes.rows.slice(-5).reduce((acc: number, r: any) => acc + (parseFloat(r.net_profit) || 0), 0);
  const hasCfoHistory = annualsRes.rows.length > 0 && sum5YNp > 0;
  const cfoToNpRatio = hasCfoHistory ? Math.round((sum5YCfo / sum5YNp) * 100) / 100 : null;

  const latestAnnual = annualsRes.rows[annualsRes.rows.length - 1];
  const prevAnnual = annualsRes.rows[annualsRes.rows.length - 2];
  const beneishComp = computeBeneishComponents(latestAnnual, prevAnnual);

  let computedAltman: number | null = null;
  if (!isFinancialSector && latestAnnual && parseFloat(latestAnnual.total_assets) > 0) {
    const ta = parseFloat(latestAnnual.total_assets);
    const tl = Math.max(parseFloat(latestAnnual.total_liabilities) || 0, 1);
    const wc = (parseFloat(latestAnnual.other_assets) || 0) - (parseFloat(latestAnnual.other_liabilities) || 0);
    const re = parseFloat(latestAnnual.reserves) || 0;
    const ebit = parseFloat(latestAnnual.operating_profit) || 0;
    const sales = parseFloat(latestAnnual.sales) || 0;
    const mcap = parseFloat(company.market_cap) || 0;
    const z = 1.2 * (wc / ta) + 1.4 * (re / ta) + 3.3 * (ebit / ta) + 0.6 * (mcap / tl) + 1.0 * (sales / ta);
    if (Number.isFinite(z)) computedAltman = Math.round(z * 100) / 100;
  }

  const altmanVal = !isFinancialSector
    ? (company.altman_z_score != null ? parseFloat(company.altman_z_score) : computedAltman)
    : null;
  const beneishVal = company.beneish_m_score != null
    ? parseFloat(company.beneish_m_score)
    : (beneishComp?.mScore != null && Number.isFinite(beneishComp.mScore) ? beneishComp.mScore : null);
  const piotroskiVal = company.piotroski_score != null
    ? Number(company.piotroski_score)
    : (latestAnnual ? calculatePiotroskiScore(latestAnnual, prevAnnual) : null);

  const forensicScorecard = {
    altmanZScore: altmanVal,
    altmanZStatus: isFinancialSector
      ? 'NOT_APPLICABLE_FINANCIAL_SECTOR'
      : altmanVal === null
        ? 'NOT_AVAILABLE'
        : altmanVal > 2.6
          ? 'SAFE_ZONE'
          : altmanVal >= 1.1
            ? 'GREY_ZONE'
            : 'DISTRESS_ZONE',
    beneishMScore: beneishVal,
    beneishStatus:
      beneishVal === null ? 'NOT_AVAILABLE' : beneishVal < -2.22 ? 'LOW_MANIPULATION_RISK' : 'HIGH_MANIPULATION_RISK',
    piotroskiScore: piotroskiVal,
    cfoToNpRatio,
    cfoDivergenceStatus:
      cfoToNpRatio === null ? 'NOT_AVAILABLE' : cfoToNpRatio >= 0.8 ? 'HEALTHY_CASH_CONVERSION' : 'ACCRUAL_WARNING',
    beneishComponents: beneishComp,
    dupontDecomposition: computeDupontDecomposition(latestAnnual),
  };

  // 14. Shareholding Summary derived strictly from latest NSE Shareholding Pattern row (no hardcoded institutions)
  const latestSh = shareholdingRes.rows[shareholdingRes.rows.length - 1];
  const prevSh = shareholdingRes.rows[shareholdingRes.rows.length - 2];
  const shChange = latestSh && prevSh ? parseFloat(latestSh.promoter_holding) - parseFloat(prevSh.promoter_holding) : 0;

  const granularShareholders = latestSh
    ? [
        { entityName: 'Promoter & Promoter Group', category: 'PROMOTER', holdingPercent: parseFloat(latestSh.promoter_holding) || 0, isPledged: parseFloat(latestSh.promoter_pledged || '0') > 0 },
        { entityName: 'Foreign Institutional Investors (FII)', category: 'FII', holdingPercent: parseFloat(latestSh.fii_holding || '0'), isPledged: false },
        { entityName: 'Domestic Institutional Investors (DII)', category: 'DII', holdingPercent: parseFloat(latestSh.dii_holding || '0'), isPledged: false },
        { entityName: 'Government Holding', category: 'GOVT', holdingPercent: parseFloat(latestSh.government_holding || '0'), isPledged: false },
        { entityName: 'Public & Retail Shareholders', category: 'PUBLIC', holdingPercent: parseFloat(latestSh.public_holding || '0'), isPledged: false },
      ].filter((row) => row.holdingPercent > 0)
    : [];

  // 15. Reverse DCF Expectations Model (requires positive price & positive TTM EPS; never estimates fake EPS)
  const latestBar = priceRes.rows[priceRes.rows.length - 1];
  const authoritativePrice = latestBar && parseFloat(latestBar.close) > 0 ? parseFloat(latestBar.close) : parseFloat(company.current_price) || 0;
  const ttmEps = ttmRatios.ttm_eps != null ? parseFloat(ttmRatios.ttm_eps) : 0;
  const terminalMultiple = 18.0;
  const hasRdcfInputs = authoritativePrice > 0 && ttmEps > 0;
  const implied5YrGrowth = hasRdcfInputs
    ? Math.max(0, Math.round((Math.pow(authoritativePrice / (ttmEps * terminalMultiple), 0.2) - 1) * 1000) / 10)
    : null;

  const reverseDcf = {
    available: hasRdcfInputs,
    currentPrice: authoritativePrice > 0 ? authoritativePrice : null,
    baseEps: ttmEps > 0 ? ttmEps : null,
    discountRatePercent: 12.0,
    terminalMultiple,
    implied5YrCagrPercent: implied5YrGrowth,
    sensitivityMatrix: hasRdcfInputs ? computeReverseDcfSensitivity(ttmEps, terminalMultiple) : [],
    interpretation: hasRdcfInputs
      ? `At CMP ₹${authoritativePrice}, the market prices in an annualized earnings/FCF growth rate of ${implied5YrGrowth}% over 5 years.`
      : 'Not available: requires positive EOD price and positive TTM EPS from exchange filings.',
  };

  // Authoritative EOD price, 52-week bounds, market cap & Coverage Policy status
  const normalizedAsOf = latestBar?.date ?? companyAsOfDate;
  const refMs = normalizedAsOf ? Date.parse(String(normalizedAsOf)) : Date.now();
  const oneYearAgo = new Date((Number.isFinite(refMs) ? refMs : Date.now()) - 366 * 86_400_000).toISOString().slice(0, 10);
  const trailingBars = priceRes.rows.filter((b: any) => {
    const dStr = b.date instanceof Date ? b.date.toISOString().slice(0, 10) : String(b.date).slice(0, 10);
    return dStr >= oneYearAgo && b.source !== 'SEED_FIXTURE';
  });
  let computedHigh52 = parseFloat(company.high_52w) || 0;
  let computedLow52 = parseFloat(company.low_52w) || 0;
  if (trailingBars.length > 0) {
    const barHighs = trailingBars.map((b: any) => parseFloat(b.high) || parseFloat(b.close) || 0).filter((n: number) => n > 0);
    const barLows = trailingBars.map((b: any) => parseFloat(b.low) || parseFloat(b.close) || 0).filter((n: number) => n > 0);
    if (barHighs.length > 0) computedHigh52 = Math.max(...barHighs, authoritativePrice);
    if (barLows.length > 0) computedLow52 = Math.min(...barLows, authoritativePrice > 0 ? authoritativePrice : Infinity);
  }
  if (authoritativePrice > 0) {
    if (computedHigh52 <= 0 || authoritativePrice > computedHigh52) computedHigh52 = authoritativePrice;
    if (computedLow52 <= 0 || authoritativePrice < computedLow52) computedLow52 = authoritativePrice;
  }
  const sharesOut = parseFloat(company.shares_outstanding) || 0;
  const computedMarketCap = authoritativePrice > 0 && sharesOut > 0
    ? (authoritativePrice * sharesOut).toFixed(2)
    : company.market_cap;

  const normalizedCompany = {
    ...company,
    current_price: authoritativePrice > 0 ? authoritativePrice.toFixed(2) : company.current_price,
    high_52w: computedHigh52 > 0 ? computedHigh52.toFixed(2) : company.high_52w,
    low_52w: computedLow52 > 0 ? computedLow52.toFixed(2) : company.low_52w,
    market_cap: computedMarketCap,
    as_of: normalizedAsOf,
  };
  const coverageReasons: string[] = [];
  if (authoritativePrice <= 0) coverageReasons.push('Missing EOD price');
  if (annualsRes.rows.length === 0 && quartersRes.rows.length === 0) coverageReasons.push('No XBRL financial statements');
  if (shareholdingRes.rows.length === 0) coverageReasons.push('No NSE shareholding filing');
  const coverageStatus = coverageReasons.length === 0 ? 'Verified' : 'Limited data';
  const coverageReason = coverageReasons.length === 0 ? 'Backed by EOD Bhavcopy, XBRL & NSE SHP' : coverageReasons.join(' · ');

  const hasAnnualHistory = annualsRes.rows.length >= 2;

  const growth = computeGrowthRates({
    annualStatements: annualsRes.rows,
    quarterlyStatements: quartersRes.rows,
    isFinancialSector,
  });

  // Keep ttmRatios strictly aligned with the requested reportingType (F05 / F37)
  if (reportingType === 'standalone') {
    const standaloneQtrs = quartersRes.rows.slice(-4);
    if (standaloneQtrs.length === 4) {
      const minD = Date.parse(String(standaloneQtrs[0]?.period_end ?? ''));
      const maxD = Date.parse(String(standaloneQtrs[3]?.period_end ?? ''));
      const spanDays = Number.isFinite(minD) && Number.isFinite(maxD) ? (maxD - minD) / 86_400_000 : 0;
      if (spanDays >= 250 && spanDays <= 300) {
        const standaloneEps = standaloneQtrs.reduce((acc: number, q: any) => acc + (parseFloat(q.eps) || 0), 0);
        if (standaloneEps > 0) {
          ttmRatios.eps = standaloneEps.toFixed(2);
          if (authoritativePrice > 0) ttmRatios.pe_ratio = (authoritativePrice / standaloneEps).toFixed(2);
        }
      }
    }
    if (latestAnnual) {
      if (latestAnnual.opm_percent != null) ttmRatios.opm_percent = String(latestAnnual.opm_percent);
      const shares = parseFloat(company.shares_outstanding) || 0;
      const eq = (parseFloat(latestAnnual.equity_capital) || 0) + (parseFloat(latestAnnual.reserves) || 0);
      const borrowings = parseFloat(latestAnnual.borrowings) || 0;
      const capEmp = eq + borrowings;
      const op = parseFloat(latestAnnual.operating_profit) || 0;
      const dep = parseFloat(latestAnnual.depreciation) || 0;
      const oi = parseFloat(latestAnnual.other_income) || 0;
      if (capEmp > 0) ttmRatios.roce = (((op - dep + oi) / capEmp) * 100).toFixed(2);
      if (eq > 0) {
        ttmRatios.debt_to_equity = (borrowings / eq).toFixed(2);
        const np = parseFloat(latestAnnual.net_profit) || 0;
        ttmRatios.roe = ((np / eq) * 100).toFixed(2);
        if (shares > 0) {
          const bv = eq / shares;
          ttmRatios.book_value = bv.toFixed(2);
          if (authoritativePrice > 0) ttmRatios.price_to_book = (authoritativePrice / bv).toFixed(2);
        }
      }
    }
  } else {
    if (growth.revenue.cagr5Y !== null) {
      ttmRatios.sales_growth_5yr = growth.revenue.cagr5Y.toFixed(2);
    }
    if (growth.netProfit.cagr5Y !== null) {
      ttmRatios.profit_growth_5yr = growth.netProfit.cagr5Y.toFixed(2);
    }
    if (latestAnnual) {
      if (ttmRatios.opm_percent == null && latestAnnual.opm_percent != null) {
        ttmRatios.opm_percent = String(latestAnnual.opm_percent);
      }
      const shares = parseFloat(company.shares_outstanding) || 0;
      const eq = (parseFloat(latestAnnual.equity_capital) || 0) + (parseFloat(latestAnnual.reserves) || 0);
      if (shares > 0 && eq > 0) {
        const bv = eq / shares;
        ttmRatios.book_value = bv.toFixed(2);
        if (authoritativePrice > 0) ttmRatios.price_to_book = (authoritativePrice / bv).toFixed(2);
        if (ttmRatios.roe == null) {
          const np = parseFloat(latestAnnual.net_profit) || 0;
          if (np !== 0) ttmRatios.roe = ((np / eq) * 100).toFixed(2);
        }
      }
    }
  }
  if ((ttmRatios.eps === null || ttmRatios.eps === undefined) && authoritativePrice > 0 && parseFloat(ttmRatios.pe_ratio) > 0) {
    ttmRatios.eps = (authoritativePrice / parseFloat(ttmRatios.pe_ratio)).toFixed(2);
  }
  if (
    (ttmRatios.dividend_yield === null || ttmRatios.dividend_yield === undefined || parseFloat(ttmRatios.dividend_yield) <= 0) &&
    latestAnnual &&
    latestAnnual.dividend_payout_percent != null &&
    authoritativePrice > 0
  ) {
    const annEps = parseFloat(latestAnnual.eps) || parseFloat(ttmRatios.eps) || 0;
    const payoutPct = parseFloat(latestAnnual.dividend_payout_percent) || 0;
    if (annEps > 0 && payoutPct > 0) {
      const dps = (annEps * payoutPct) / 100;
      ttmRatios.dividend_yield = ((dps / authoritativePrice) * 100).toFixed(2);
    } else if (payoutPct === 0) {
      ttmRatios.dividend_yield = '0.00';
    }
  }
  if (!hasAnnualHistory && forensicScorecard) {
    forensicScorecard.beneishMScore = null;
  }

  // 16. Generate Automated Pros & Cons (X-Ray Checklist) with SEBI disclaimer
  const prosAndCons = generateProsAndCons({
    debtToEquity: !isFinancialSector && ttmRatios.debt_to_equity ? parseFloat(ttmRatios.debt_to_equity) : null,
    profitGrowth5Yr: hasAnnualHistory && ttmRatios.profit_growth_5yr ? parseFloat(ttmRatios.profit_growth_5yr) : null,
    salesGrowth5Yr: hasAnnualHistory && ttmRatios.sales_growth_5yr ? parseFloat(ttmRatios.sales_growth_5yr) : null,
    roe: ttmRatios.roe ? parseFloat(ttmRatios.roe) : null,
    roce: !isFinancialSector && ttmRatios.roce ? parseFloat(ttmRatios.roce) : null,
    priceToBook: ttmRatios.price_to_book ? parseFloat(ttmRatios.price_to_book) : null,
    opmPercent: ttmRatios.opm_percent ? parseFloat(ttmRatios.opm_percent) : null,
    promoterHolding: latestSh ? parseFloat(latestSh.promoter_holding) : null,
    promoterPledged: latestSh ? parseFloat(latestSh.promoter_pledged) : null,
    promoterHoldingChange: shChange,
  });

  const technicals = computeTechnicalSummary(priceRes.rows);
  const scorecard = computeCompositeScorecard({
    ttmRatios,
    shareholding: shareholdingRes.rows,
    forensicScorecard,
    technicals,
    isFinancialSector,
    hasAnnualHistory,
    asOf: normalizedAsOf || null,
  });
  const sectorProfile = {
    isFinancialSector,
    lenderNote: isFinancialSector ? 'n/m (lender)' : null,
  };

  const responsePayload = {
    company: normalizedCompany,
    coverageStatus,
    coverageReason,
    sectorProfile,
    ttmRatios,
    annualStatements: annualsRes.rows,
    quarterlyStatements: quartersRes.rows,
    cashFlowPeriods: cashFlowsRes.rows,
    shareholding: shareholdingRes.rows,
    corporateActions: corpActionsRes.rows,
    documents: docsRes.rows,
    insiderTrades: insiderRes.rows,
    priceHistory: priceRes.rows,
    peers: peersRes.rows,
    prosAndCons,
    operationalKpis: kpisRes.rows,
    historicalRatios,
    forensicScorecard,
    granularShareholders,
    reverseDcf,
    technicals,
    scorecard,
    growth,
    reportingType,
    analystConsensus: analystConsensusRes.rows[0] || null,
    creditRatings: creditRatingsRes.rows || [],
  };

  // Cache in Redis for 5 minutes
  await cache.set(cacheKey, responsePayload, 300);

  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  return res.json(responsePayload);
});

// MBA Company Case Study endpoint (GET /api/screener/companies/:symbol/case-study and /api/v1/companies/:symbol/case-study)
companiesRouter.get('/:symbol/case-study', async (req: Request, res: Response) => {
  const symbol = String(req.params.symbol || '').trim().toUpperCase();
  if (!symbol || !/^[A-Z0-9&._-]{1,30}$/.test(symbol)) {
    return res.status(400).json({ error: 'Invalid company symbol.' });
  }
  const result = await CaseStudyService.getBySymbol(symbol);
  res.set('X-Data-Disclaimer', EDUCATIONAL_DISCLAIMER);
  if (!result.foundCompany) {
    return res.status(404).json({ error: `Company "${symbol}" not found.` });
  }
  if (!result.published) {
    return res.json({
      published: false,
      symbol: result.symbol,
      companyName: result.companyName,
      archetype: result.archetype,
      disclaimer: result.disclaimer,
      caseStudy: null,
    });
  }
  return res.json({
    published: true,
    caseStudy: result.caseStudy,
  });
});
