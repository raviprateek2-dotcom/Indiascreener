import { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../../db/pool.js";
import { cache } from "../../cache/redis.js";
import { getMarketContext } from "../../application/marketContext.js";
import { getDerivativesAndCommodities } from "../../application/derivativesAndCommodities.js";
import { runBacktestForSymbol } from "../../application/strategyBacktest.js";
import { syncCompanyFromIndianApi } from "../../ingestion/indianApiSync.js";
import { sectorToSlug } from "../../analytics/sectors.js";

export const marketAndSectorsRouter = Router();

// Market Benchmark Indices Bar (Nifty 50, Sensex, Bank Nifty, Midcap, Sectoral)
marketAndSectorsRouter.get(
  "/market/indices",
  async (_req: Request, res: Response) => {
    const cacheKey = "market:indices:summary";
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    const [statsRes, indicesRes, breadthRes, fiiRes] = await Promise.all([
      pool.query(
        `SELECT
         COUNT(*) as total_companies,
         ROUND(SUM(market_cap)::numeric, 0) as total_mcap,
         ROUND(AVG(pe_ratio)::numeric, 2) as avg_pe,
         ROUND(AVG(roce)::numeric, 2) as avg_roce
       FROM mv_company_ttm_ratios`,
      ),
      pool.query(
        `SELECT symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w
       FROM market_indices
       ORDER BY id ASC`,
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
       WHERE prev_close IS NOT NULL AND prev_close > 0`,
      ),
      pool
        .query(
          `SELECT details FROM dataset_freshness WHERE dataset_key = 'indices'`,
        )
        .catch(() => ({
          rows: [] as Array<{
            details?: {
              fiiNetBuyCr?: number | null;
              diiNetBuyCr?: number | null;
            };
          }>,
        })),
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
      status: parseFloat(r.change_pts) >= 0 ? "UP" : "DOWN",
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
        totalListedTracked: parseInt(stats.total_companies || "0", 10),
        totalMarketCapCr: parseFloat(stats.total_mcap || "0"),
        marketPE: parseFloat(stats.avg_pe || "0"),
        marketROCE: parseFloat(stats.avg_roce || "0"),
        advances: breadth.advances || 0,
        declines: breadth.declines || 0,
        fiiNetBuyCr: fiiDetails.fiiNetBuyCr ?? null,
        diiNetBuyCr: fiiDetails.diiNetBuyCr ?? null,
      },
    };
    await cache.set(cacheKey, payload, 120);
    return res.json(payload);
  },
);

// Market & Index Context (FII/DII history, Sector FPI, Index Valuations, India VIX, Point-in-time Constituents)
marketAndSectorsRouter.get(
  "/market/context",
  async (req: Request, res: Response) => {
    const indexSymbol =
      typeof req.query.index === "string" && req.query.index.trim()
        ? req.query.index.trim()
        : "NIFTY 50";
    const asOfDate =
      typeof req.query.asOf === "string" && req.query.asOf.trim()
        ? req.query.asOf.trim()
        : null;
    const cacheKey = `market:context:${indexSymbol.toUpperCase()}:${asOfDate || "current"}`;
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    const data = await getMarketContext({ indexSymbol, asOfDate });
    await cache.set(cacheKey, data, 120);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=120, stale-while-revalidate=240",
    );
    return res.json(data);
  },
);

// IPO Tracker (M08)
marketAndSectorsRouter.get(
  "/market/ipos",
  async (req: Request, res: Response) => {
    const status =
      typeof req.query.status === "string" && req.query.status.trim()
        ? req.query.status.trim().toUpperCase()
        : null;
    const rowsRes = await pool
      .query(
        `SELECT slug, company_name, symbol, status, open_date::text, close_date::text,
            allotment_date::text, listing_date::text, price_band_low::text, price_band_high::text,
            issue_size_cr::text, lot_size, qib_sub_x::text, nii_sub_x::text, retail_sub_x::text,
            total_sub_x::text, listing_price::text, source, as_of::text
     FROM ipo_tracker
     ${status ? "WHERE UPPER(status) = $1" : ""}
     ORDER BY COALESCE(open_date, listing_date, as_of) DESC, id DESC
     LIMIT 50`,
        status ? [status] : [],
      )
      .catch(() => ({ rows: [] }));
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=120, stale-while-revalidate=240",
    );
    return res.json({ ipos: rowsRes.rows });
  },
);

// Mutual Fund Research (M09)
marketAndSectorsRouter.get(
  "/market/mutual-funds",
  async (req: Request, res: Response) => {
    const category =
      typeof req.query.category === "string" && req.query.category.trim()
        ? req.query.category.trim()
        : null;
    const plan =
      typeof req.query.plan === "string" && req.query.plan.trim()
        ? req.query.plan.trim()
        : null;
    const q =
      typeof req.query.q === "string" && req.query.q.trim()
        ? req.query.q.trim()
        : null;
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
      clauses.push(
        `(scheme_name ILIKE $${params.length} OR amc_name ILIKE $${params.length})`,
      );
    }
    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const rowsRes = await pool
      .query(
        `SELECT scheme_code, scheme_name, amc_name, category, plan_type, option_type,
            nav::text, nav_date::text, return_1y_pct::text, return_3y_pct::text, return_5y_pct::text,
            expense_ratio_pct::text, aum_cr::text, top_holdings_json, source
     FROM mutual_fund_schemes
     ${where}
     ORDER BY aum_cr DESC NULLS LAST, scheme_name ASC
     LIMIT 60`,
        params,
      )
      .catch(() => ({ rows: [] }));
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=120, stale-while-revalidate=240",
    );
    return res.json({ schemes: rowsRes.rows });
  },
);

// Index Options, F&O Ban, MTF, SLB & Commodities (M11-M15)
marketAndSectorsRouter.get(
  "/market/derivatives",
  async (req: Request, res: Response) => {
    const indexSymbol =
      typeof req.query.index === "string" && req.query.index.trim()
        ? req.query.index.trim()
        : "NIFTY";
    const expiryDate =
      typeof req.query.expiry === "string" && req.query.expiry.trim()
        ? req.query.expiry.trim()
        : null;
    const data = await getDerivativesAndCommodities({
      indexSymbol,
      expiryDate,
    });
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=120",
    );
    return res.json(data);
  },
);

// Deterministic Read-Only Strategy Backtest (M16)
marketAndSectorsRouter.post(
  "/market/backtest",
  async (req: Request, res: Response) => {
    const symbol =
      typeof req.body?.symbol === "string"
        ? req.body.symbol.trim().toUpperCase()
        : "";
    if (!symbol || !/^[A-Z0-9&-]{1,20}$/.test(symbol)) {
      return res
        .status(400)
        .json({ error: "Valid company symbol is required." });
    }
    const result = await runBacktestForSymbol({
      symbol,
      fromDate:
        typeof req.body?.fromDate === "string" ? req.body.fromDate : null,
      toDate: typeof req.body?.toDate === "string" ? req.body.toDate : null,
      fastPeriod:
        typeof req.body?.fastPeriod === "number"
          ? req.body.fastPeriod
          : undefined,
      slowPeriod:
        typeof req.body?.slowPeriod === "number"
          ? req.body.slowPeriod
          : undefined,
      costBpsRoundTrip:
        typeof req.body?.costBpsRoundTrip === "number"
          ? req.body.costBpsRoundTrip
          : undefined,
    });
    res.set("Cache-Control", "no-store");
    return res.json(result);
  },
);

// All 25+ Broad & Sectoral Indices Hub
marketAndSectorsRouter.get(
  "/market/indices/all",
  async (_req: Request, res: Response) => {
    const cacheKey = "market:indices:all";
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    const result = await pool.query(
      `SELECT symbol, name, category, current_value, change_pts, change_pct, pe_ratio, pb_ratio, dividend_yield, high_52w, low_52w
     FROM market_indices
     ORDER BY category ASC, current_value DESC`,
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
  },
);

// 3-Tier Sector & Industry Hierarchy Tree
marketAndSectorsRouter.get(
  "/sectors/tree",
  async (_req: Request, res: Response) => {
    const cacheKey = "sectors:tree";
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
     ORDER BY total_mcap DESC`,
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
  },
);

// Super-Investors Portfolio Tracker (Smart Money) — Single JOIN query + Redis Cache
marketAndSectorsRouter.get(
  "/intel/super-investors",
  async (_req: Request, res: Response) => {
    const cacheKey = "intel:super-investors";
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
     ORDER BY i.portfolio_value_cr DESC, h.value_cr DESC NULLS LAST`,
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
  },
);

// Bulk & Block Deals Feed (> ₹10 Cr)
marketAndSectorsRouter.get(
  "/intel/bulk-deals",
  async (_req: Request, res: Response) => {
    const cacheKey = "intel:bulk-deals";
    const cached = await cache.get(cacheKey);
    if (cached) return res.json(cached);

    const result = await pool.query(
      `SELECT b.id, b.deal_date, b.client_name, b.deal_type, b.quantity, b.trade_price, b.value_cr, c.symbol, c.name, c.current_price
     FROM bulk_block_deals b
     JOIN companies c ON c.id = b.company_id
     ORDER BY b.deal_date DESC, b.value_cr DESC
     LIMIT 50`,
    );
    await cache.set(cacheKey, result.rows, 180);
    return res.json(result.rows);
  },
);

// Sector Analysis & Summary Metrics
marketAndSectorsRouter.get(
  "/sectors/summary",
  async (_req: Request, res: Response) => {
    const cacheKey = "sectors:summary";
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
     ORDER BY total_market_cap DESC`,
    );
    await cache.set(cacheKey, result.rows, 300);
    return res.json(result.rows);
  },
);

// Full Sector Listing with true outlier-filtered medians + top companies — Single Window Function Query + Redis Cache
marketAndSectorsRouter.get(
  "/sectors/all",
  async (_req: Request, res: Response) => {
    const cacheKey = "sectors:all:v2";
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
       ORDER BY total_market_cap DESC NULLS LAST`,
      ),
      pool.query(
        `SELECT sector, symbol, name, current_price, market_cap, pe_ratio, price_to_book, roe, roce, dividend_yield
       FROM (
         SELECT sector, symbol, name, current_price, market_cap, pe_ratio, price_to_book, roe, roce, dividend_yield,
                ROW_NUMBER() OVER (PARTITION BY sector ORDER BY market_cap DESC NULLS LAST) AS rn
         FROM mv_company_ttm_ratios
       ) ranked
       WHERE rn <= 5
       ORDER BY sector, market_cap DESC NULLS LAST`,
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

    const grandTotalMcap = sectorsRes.rows.reduce(
      (acc, s) => acc + (Number(s.total_market_cap) || 0),
      0,
    );
    const sectorsWithTop = sectorsRes.rows.map((sec) => ({
      ...sec,
      slug: sectorToSlug(String(sec.sector)),
      mcap_share_pct:
        grandTotalMcap > 0
          ? Math.round(
              ((Number(sec.total_market_cap) || 0) / grandTotalMcap) * 10000,
            ) / 100
          : 0,
      avg_pe: sec.median_pe,
      avg_roce: sec.median_roce,
      avg_roe: sec.median_roe,
      topCompanies: topBySector.get(sec.sector) || [],
    }));

    await cache.set(cacheKey, sectorsWithTop, 300);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
    return res.json(sectorsWithTop);
  },
);

// Detailed Sector Study endpoint by slug
marketAndSectorsRouter.get(
  "/sectors/:slug",
  async (req: Request, res: Response) => {
    const slug = String(req.params.slug || "")
      .toLowerCase()
      .trim();
    if (!slug)
      return res.status(400).json({ error: "Sector slug is required" });

    const allSectors = await pool.query<{ sector: string }>(
      `SELECT DISTINCT sector FROM mv_company_ttm_ratios WHERE sector IS NOT NULL`,
    );
    const match = allSectors.rows.find((r) => {
      const raw = String(r.sector);
      const canonical = sectorToSlug(raw);
      const compact = raw
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      return canonical === slug || compact === slug;
    });
    if (!match)
      return res.status(404).json({ error: `Sector '${slug}' not found` });

    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(
      100,
      Math.max(1, parseInt(String(req.query.limit || "50"), 10) || 50),
    );
    const offset = (page - 1) * limit;
    const industryFilter = String(req.query.industry || "").trim();

    const whereParts = ["sector = $1"];
    const compParams: unknown[] = [match.sector];
    if (industryFilter && industryFilter !== "ALL") {
      whereParts.push(`industry = $2`);
      compParams.push(industryFilter);
    }
    const limitIdx = compParams.length + 1;
    const offsetIdx = compParams.length + 2;

    const [
      summaryRes,
      companiesRes,
      marketBenchRes,
      subIndRes,
      peBucketsRes,
      filteredCountRes,
    ] = await Promise.all([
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
       WHERE ${whereParts.join(" AND ")}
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
        `SELECT COUNT(*)::int AS cnt FROM mv_company_ttm_ratios WHERE ${whereParts.join(" AND ")}`,
        compParams,
      ),
    ]);

    const totalCompanies = Number(
      filteredCountRes.rows[0]?.cnt ?? summaryRes.rows[0]?.company_count ?? 0,
    );
    const totalPages = Math.max(1, Math.ceil(totalCompanies / limit));

    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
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
      allSectors: allSectors.rows
        .map((r) => ({
          sector: r.sector,
          slug: sectorToSlug(String(r.sector)),
        }))
        .sort((a, b) => a.sector.localeCompare(b.sector)),
      companies: companiesRes.rows,
    });
  },
);

// Protected Stage-1/batch IndianAPI enrichment endpoint (uses server-side INDIAN_API_KEY)
marketAndSectorsRouter.post(
  "/sync/indianapi",
  async (req: Request, res: Response) => {
    const expectedToken = (process.env.SYNC_ADMIN_TOKEN || "").trim();
    const providedToken = String(req.headers["x-sync-token"] || "").trim();
    if (!expectedToken || providedToken !== expectedToken) {
      return res.status(401).json({ error: "Unauthorized sync request" });
    }
    const symbol = String(req.body?.symbol || req.query.symbol || "")
      .trim()
      .toUpperCase();
    if (!symbol) {
      return res
        .status(400)
        .json({ error: "Missing required symbol parameter" });
    }
    const probeOnly = req.body?.probeOnly === true || req.query.probe === "1";
    const skipMvRefresh =
      req.body?.skipMvRefresh === true || req.query.skipMv === "1";
    try {
      const result = await syncCompanyFromIndianApi(symbol, {
        probeOnly,
        skipMvRefresh,
      });
      return res.json(result);
    } catch (err) {
      return res.status(502).json({
        error: err instanceof Error ? err.message : "IndianAPI sync failed",
      });
    }
  },
);
