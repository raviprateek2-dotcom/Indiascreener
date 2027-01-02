import { Router } from "express";
import type { Request, Response } from "express";
import { pool } from "../../db/pool.js";
import { getPricePool } from "../../db/pricePool.js";
import { cache } from "../../cache/redis.js";
import { ExactDecimal } from "../../domain/decimal.js";
import { comparableOwnershipDelta } from "../../domain/ownershipEvidence.js";
import { generateProsAndCons } from "../../analytics/prosCons.js";
import { historicalRatiosForStatement } from "../../analytics/historicalRatios.js";
import {
  calculatePiotroskiScore,
  computeBeneishComponents,
  computeDupontDecomposition,
  computeReverseDcfSensitivity,
} from "../../analytics/ratios.js";
import {
  computeTechnicalSummary,
  computeCompositeScorecard,
  computeGrowthRates,
} from "../../analytics/technicals.js";
import { hydrateCompanyPriceHistoryIfNeeded } from "../../ingestion/priceHistoryHydrator.js";
import { hydrateCompanyFinancialsIfNeeded } from "../../ingestion/exchangeFeeds.js";
import {
  CaseStudyService,
  EDUCATIONAL_DISCLAIMER,
} from "../../analytics/caseStudyService.js";

import {
  indiaMarketClock,
  marketSessionStatus,
} from "../../ingestion/marketCalendar.js";
import { marketAndSectorsRouter } from "./marketAndSectors.js";

export const companiesRouter = Router();

// An isolated audit/CI runtime must never fetch or hydrate market data on demand.
// Keep the existing switch as the single owner of this request-time policy.
function onDemandIngestionDisabled(): boolean {
  return process.env.SCREENER_DISABLE_ON_DEMAND_INGESTION === "1";
}

// Search autocomplete (e.g. /api/v1/companies/search?q=tcs)
companiesRouter.get("/search", async (req: Request, res: Response) => {
  const query = ((req.query.q as string) || "").trim();
  if (!query) {
    return res.json([]);
  }

  const result = await pool.query(
    `SELECT id, symbol, name, sector, current_price, market_cap
     FROM companies
     WHERE symbol ILIKE $1 OR name ILIKE $1
     ORDER BY market_cap DESC
     LIMIT 10`,
    [`%${query}%`],
  );
  return res.json(result.rows);
});

companiesRouter.use(marketAndSectorsRouter);

// Same-origin favicon/logo proxy so client canvas can sample brand colors without CORS taint
companiesRouter.get("/logo/:symbol", async (req: Request, res: Response) => {
  const sym = String(req.params.symbol || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9._-]/g, "");
  if (!sym) return res.status(400).end();

  const sendMonogram = () => {
    const initials = sym.slice(0, 2) || "EQ";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#0F766E" fill-opacity="0.14"/><text x="32" y="39" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="22" font-weight="700" fill="#0F766E">${initials}</text></svg>`;
    res.setHeader("Content-Type", "image/svg+xml");
    res.setHeader("Cache-Control", "public, max-age=86400");
    return res.status(200).send(svg);
  };

  if (onDemandIngestionDisabled()) return sendMonogram();

  try {
    const r = await pool.query<{ website: string | null }>(
      `SELECT website FROM companies WHERE symbol = $1`,
      [sym],
    );
    const rawSite = r.rows[0]?.website?.trim();
    if (!rawSite) return sendMonogram();
    const normalizedSite =
      rawSite.startsWith("http://") || rawSite.startsWith("https://")
        ? rawSite
        : `https://${rawSite}`;
    const host = new URL(normalizedSite).hostname;
    const bare = host.replace(/^www\./i, "");
    const candidates = [
      `https://t2.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=https://${encodeURIComponent(bare)}&size=128`,
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(bare)}&sz=128`,
      `https://icons.duckduckgo.com/ip3/${encodeURIComponent(bare)}.ico`,
      `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`,
    ];
    for (const iconUrl of candidates) {
      try {
        const iconRes = await fetch(iconUrl, {
          signal: AbortSignal.timeout(2500),
        });
        if (!iconRes.ok) continue;
        const ct = iconRes.headers.get("content-type") || "";
        if (ct.includes("text/html")) continue;
        const buf = Buffer.from(await iconRes.arrayBuffer());
        if (buf.length < 150) continue;
        res.setHeader("Content-Type", ct || "image/png");
        res.setHeader("Cache-Control", "public, max-age=86400");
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
companiesRouter.get("/", async (req: Request, res: Response) => {
  const page = Math.max(1, parseInt((req.query.page as string) || "1", 10));
  const limit = Math.min(
    100,
    Math.max(5, parseInt((req.query.limit as string) || "25", 10)),
  );
  const offset = (page - 1) * limit;

  const q = ((req.query.q as string) || "").trim();
  const sector = ((req.query.sector as string) || "").trim();
  const capTier = ((req.query.capTier as string) || "all").trim();
  const letter = ((req.query.letter as string) || "").trim().toUpperCase();

  const allowedSortCols: Record<string, string> = {
    market_cap: "m.market_cap",
    name: "m.name",
    symbol: "m.symbol",
    current_price: "m.current_price",
    pe_ratio: "m.pe_ratio",
    roce: "m.roce",
    roe: "m.roe",
    dividend_yield: "m.dividend_yield",
    debt_to_equity: "m.debt_to_equity",
    sales_growth_5yr: "m.sales_growth_5yr",
    opm_percent: "m.opm_percent",
  };

  const reqSort = ((req.query.sortBy as string) || "market_cap").toLowerCase();
  const sortCol = allowedSortCols[reqSort] || "m.market_cap";
  const sortOrder =
    ((req.query.sortOrder as string) || "DESC").toUpperCase() === "ASC"
      ? "ASC"
      : "DESC";

  const whereClauses: string[] = ["1=1"];
  const params: any[] = [];
  let paramIdx = 1;

  if (q) {
    whereClauses.push(
      `(m.symbol ILIKE $${paramIdx} OR m.name ILIKE $${paramIdx})`,
    );
    params.push(`%${q}%`);
    paramIdx++;
  }

  if (sector && sector !== "all") {
    whereClauses.push(`m.sector = $${paramIdx}`);
    params.push(sector);
    paramIdx++;
  }

  if (letter && /^[A-Z]$/.test(letter)) {
    whereClauses.push(
      `(m.name ILIKE $${paramIdx} OR m.symbol ILIKE $${paramIdx})`,
    );
    params.push(`${letter}%`);
    paramIdx++;
  }

  if (capTier === "large") {
    whereClauses.push(`m.market_cap >= 20000`);
  } else if (capTier === "mid") {
    whereClauses.push(`m.market_cap >= 5000 AND m.market_cap < 20000`);
  } else if (capTier === "small") {
    whereClauses.push(`m.market_cap >= 500 AND m.market_cap < 5000`);
  } else if (capTier === "micro") {
    whereClauses.push(`m.market_cap < 500`);
  }

  const activeOnly = req.query.activeOnly === "true";
  if (activeOnly) {
    whereClauses.push(`m.current_price > 0`);
  }

  const whereSql = whereClauses.join(" AND ");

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
      m.roe_profit_basis, m.roe_profit_period_end, m.roe_equity_period_end,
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

  const total = parseInt(countRes.rows[0]?.total || "0", 10);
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
    [companyId],
  );
}

function isIndianMarketOpenNow(): boolean {
  const clock = indiaMarketClock();
  return (
    marketSessionStatus(clock.date) === "TRADING" &&
    clock.minutes >= 9 * 60 + 15 &&
    clock.minutes <= 15 * 60 + 30
  );
}

interface LiveQuoteResult {
  symbol: string;
  price: number | null;
  prevClose: number | null;
  changePct: number | null;
  available: boolean;
  availabilityReason: string;
  asOfDate: string | null;
  exchangeTime: string | null;
  marketOpen: boolean;
  marketState: string;
  updatedAt: string;
  source: string;
  intradayBars: Array<{ time: number; close: number; volume: number }>;
}

export async function getDbQuoteFallback(
  rawSymbol: string,
  marketOpen: boolean,
): Promise<LiveQuoteResult> {
  const dbRes = await pool.query<{
    current_price: string | null;
    as_of: string | null;
  }>(
    `SELECT current_price, as_of::text AS as_of FROM companies WHERE symbol = $1`,
    [rawSymbol],
  );
  const raw = dbRes.rows[0];
  const candidate =
    raw?.current_price != null ? Number(raw.current_price) : NaN;
  const price = Number.isFinite(candidate) && candidate > 0 ? candidate : null;
  return {
    symbol: rawSymbol,
    price,
    prevClose: null,
    changePct: null,
    available: price !== null,
    availabilityReason:
      price !== null
        ? "Served from DB EOD fallback"
        : "No verified exchange quote available",
    asOfDate: price !== null ? (raw?.as_of ?? null) : null,
    exchangeTime: null,
    marketOpen,
    marketState: marketOpen ? "REGULAR" : "CLOSED",
    updatedAt: new Date().toISOString(),
    source: price !== null ? "DB EOD Fallback" : "UNAVAILABLE",
    intradayBars: [],
  };
}

export async function getLiveQuoteForSymbol(
  rawSymbol: string,
  marketOpen: boolean,
): Promise<LiveQuoteResult> {
  // Bypass the provider cache as well as the network; an isolated runtime may
  // share a staging cache with an older deployment that has fetched live data.
  if (onDemandIngestionDisabled())
    return getDbQuoteFallback(rawSymbol, marketOpen);
  const cacheKey = `live_quote:v2:${rawSymbol}`;
  const cached = (await cache.get(cacheKey)) as LiveQuoteResult | null;
  if (cached) return cached;

  const fetchYahoo = async (
    ticker: string,
  ): Promise<LiveQuoteResult | null> => {
    const r = await fetch(
      `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=1d&interval=5m`,
      {
        headers: { "User-Agent": "Mozilla/5.0" },
        signal: AbortSignal.timeout(4000),
      },
    );
    if (!r.ok) return null;
    const j = (await r.json()) as {
      chart?: {
        result?: Array<{
          meta?: {
            regularMarketPrice?: number;
            regularMarketTime?: number;
            chartPreviousClose?: number;
            marketState?: string;
          };
          timestamp?: number[];
          indicators?: {
            quote?: Array<{
              close?: Array<number | null>;
              volume?: Array<number | null>;
            }>;
          };
        }>;
      };
    };
    const res0 = j.chart?.result?.[0];
    if (!res0?.meta?.regularMarketPrice) return null;
    const price = Number(res0.meta.regularMarketPrice);
    if (!Number.isFinite(price) || price <= 0) return null;
    const previous = Number(res0.meta.chartPreviousClose);
    const prevClose =
      Number.isFinite(previous) && previous > 0 ? previous : null;
    const exchangeMs = Number(res0.meta.regularMarketTime) * 1000;
    const exchangeDate =
      Number.isFinite(exchangeMs) && exchangeMs > 0 && exchangeMs <= Date.now()
        ? new Date(exchangeMs)
        : null;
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
      .filter(
        (b): b is { time: number; close: number; volume: number } => b !== null,
      );

    return {
      symbol: rawSymbol,
      price: Math.round(price * 100) / 100,
      prevClose: prevClose ? Math.round(prevClose * 100) / 100 : null,
      changePct: prevClose
        ? Math.round(((price - prevClose) / prevClose) * 10000) / 100
        : null,
      available: true,
      availabilityReason: exchangeDate
        ? "Provider exchange timestamp available"
        : "Provider exchange timestamp unreported",
      asOfDate: exchangeDate ? indiaMarketClock(exchangeDate).date : null,
      exchangeTime: exchangeDate?.toISOString() ?? null,
      marketOpen,
      marketState: res0.meta.marketState || (marketOpen ? "REGULAR" : "CLOSED"),
      updatedAt: new Date().toISOString(),
      source: ticker.endsWith(".NS")
        ? "NSE Live Quote (Yahoo 5m)"
        : "BSE Live Quote (Yahoo 5m)",
      intradayBars,
    };
  };

  let quote = await fetchYahoo(`${rawSymbol}.NS`).catch(() => null);
  if (!quote) quote = await fetchYahoo(`${rawSymbol}.BO`).catch(() => null);

  if (!quote) quote = await getDbQuoteFallback(rawSymbol, marketOpen);

  await cache.set(cacheKey, quote, marketOpen ? 15 : 300);
  return quote;
}

companiesRouter.get("/live-quotes", async (req: Request, res: Response) => {
  const raw = String(req.query.symbols || "").trim();
  const symbols = Array.from(
    new Set(
      raw
        .split(",")
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^[A-Z0-9._-]{1,20}$/.test(s)),
    ),
  ).slice(0, 30);

  const marketOpen = isIndianMarketOpenNow();
  if (symbols.length === 0) {
    return res.json({
      marketOpen,
      updatedAt: new Date().toISOString(),
      quotes: {},
    });
  }

  const results = await Promise.all(
    symbols.map((sym) => getLiveQuoteForSymbol(sym, marketOpen)),
  );
  const quotes: Record<
    string,
    {
      price: number | null;
      prevClose: number | null;
      changePct: number | null;
      source: string;
      available: boolean;
      availabilityReason: string;
      asOfDate: string | null;
      exchangeTime: string | null;
    }
  > = {};
  for (const q of results) {
    quotes[q.symbol] = {
      price: q.price,
      prevClose: q.prevClose,
      changePct: q.changePct,
      source: q.source,
      available: q.available,
      availabilityReason: q.availabilityReason,
      asOfDate: q.asOfDate,
      exchangeTime: q.exchangeTime,
    };
  }

  res.setHeader(
    "Cache-Control",
    marketOpen
      ? "public, s-maxage=10, stale-while-revalidate=20"
      : "public, s-maxage=120",
  );
  return res.json({ marketOpen, updatedAt: new Date().toISOString(), quotes });
});

companiesRouter.get(
  "/:symbol/live-quote",
  async (req: Request, res: Response) => {
    const rawSymbol = String(req.params.symbol || "")
      .trim()
      .toUpperCase();
    if (!/^[A-Z0-9._-]{1,20}$/.test(rawSymbol)) {
      return res
        .status(400)
        .json({ error: "Valid company symbol is required." });
    }

    const marketOpen = isIndianMarketOpenNow();
    const quote = await getLiveQuoteForSymbol(rawSymbol, marketOpen);
    res.setHeader(
      "Cache-Control",
      marketOpen
        ? "public, s-maxage=10, stale-while-revalidate=20"
        : "public, s-maxage=120",
    );
    return res.json(quote);
  },
);

companiesRouter.get("/:symbol/stream", async (req: Request, res: Response) => {
  const rawSymbol = String(req.params.symbol || "")
    .trim()
    .toUpperCase();
  if (!/^[A-Z0-9._-]{1,20}$/.test(rawSymbol)) {
    return res.status(400).json({ error: "Valid company symbol is required." });
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  let closed = false;
  req.on("close", () => {
    closed = true;
  });

  const pushTick = async () => {
    if (closed) return;
    const marketOpen = isIndianMarketOpenNow();
    const cacheKey = `live_quote:v2:${rawSymbol}`;
    const cached = onDemandIngestionDisabled()
      ? null
      : await cache.get(cacheKey);
    if (cached) {
      res.write(`event: quote\ndata: ${JSON.stringify(cached)}\n\n`);
      return;
    }
    const fallback = await getDbQuoteFallback(rawSymbol, marketOpen);
    res.write(`event: quote\ndata: ${JSON.stringify(fallback)}\n\n`);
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

  req.on("close", () => {
    clearInterval(interval);
    clearTimeout(maxTimer);
  });
  return undefined;
});

// Machine-readable public stock-page Markdown (M10)
companiesRouter.get(
  "/:symbol/markdown",
  async (req: Request, res: Response) => {
    const symbol = String(req.params.symbol || "")
      .trim()
      .toUpperCase();
    if (!symbol)
      return res.status(400).type("text/plain").send("Symbol is required.");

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
    if (!c)
      return res
        .status(404)
        .type("text/plain")
        .send(`Company ${symbol} not found.`);

    const [annRes, consRes, ratRes, docRes, caRes] = await Promise.all([
      pool.query(
        `SELECT fiscal_year, period_end::text, sales, operating_profit, opm_percent, net_profit, eps, source
       FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'annual' AND reporting_type = 'consolidated'
       ORDER BY period_end DESC LIMIT 5`,
        [c.id],
      ),
      pool
        .query(
          `SELECT source, estimate_date::text, coverage_count, mean_rating_score, consensus_label, is_estimate
       FROM analyst_consensus WHERE company_id = $1 LIMIT 1`,
          [c.id],
        )
        .catch(() => ({ rows: [] })),
      pool
        .query(
          `SELECT agency, rating_scope, action, effective_date::text, publication_title, publication_url
       FROM credit_rating_actions WHERE company_id = $1 ORDER BY effective_date DESC LIMIT 5`,
          [c.id],
        )
        .catch(() => ({ rows: [] })),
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
      "",
      `- **Exchange:** ${c.nse_symbol ? `NSE:${c.nse_symbol}` : ""}${c.nse_symbol && c.bse_code ? " / " : ""}${c.bse_code ? `BSE:${c.bse_code}` : ""}`,
      `- **Sector / Industry:** ${c.sector || "Unknown"} / ${c.industry || "Unknown"}`,
      `- **Current Price:** ₹${c.current_price ?? "—"} (As of ${c.as_of ?? "—"}, Source: ${c.data_source || "Exchange"})`,
      `- **Market Cap:** ₹${c.market_cap ?? "—"} Cr | **P/E:** ${c.pe_ratio ?? "N/M"} | **P/B:** ${c.price_to_book ?? "—"} | **ROE:** ${c.roe ?? "—"}% | **TTM EPS:** ₹${c.ttm_eps ?? "—"}`,
      "",
      "## Consolidated Annual Financials (Latest 5Y, ₹ Cr)",
      "| Period End | Sales | Op Profit | OPM % | Net Profit | EPS (₹) | Source |",
      "| :--- | ---: | ---: | ---: | ---: | ---: | :--- |",
      ...annRes.rows.map(
        (r: Record<string, unknown>) =>
          `| ${r.period_end} | ${r.sales ?? "—"} | ${r.operating_profit ?? "—"} | ${r.opm_percent ?? "—"} | ${r.net_profit ?? "—"} | ${r.eps ?? "—"} | ${r.source} |`,
      ),
    ];

    if (consRes.rows[0]) {
      const ac = consRes.rows[0];
      lines.push(
        "",
        "## Analyst Consensus (Estimate)",
        `- **Label:** ${ac.consensus_label ?? "—"} (Mean ${ac.mean_rating_score ?? "—"}/5 across ${ac.coverage_count ?? "—"} analysts, Estimate Date: ${ac.estimate_date}, Source: ${ac.source})`,
      );
    }
    if (ratRes.rows.length > 0) {
      lines.push(
        "",
        "## Credit Rating Actions",
        ...ratRes.rows.map(
          (r: Record<string, unknown>) =>
            `- **${r.agency}** (${r.rating_scope}, ${r.effective_date}): ${r.action} — [${r.publication_title}](${r.publication_url || "#"})`,
        ),
      );
    }
    if (docRes.rows.length > 0) {
      lines.push(
        "",
        "## Recent Filings & Transcripts",
        ...docRes.rows.map(
          (d: Record<string, unknown>) =>
            `- [${d.date}] (${d.category}) [${d.title}](${d.url})`,
        ),
      );
    }
    if (caRes.rows.length > 0) {
      lines.push(
        "",
        "## Corporate Actions",
        ...caRes.rows.map(
          (ca: Record<string, unknown>) =>
            `- [${ca.ex_date}] ${ca.action_type}: ${ca.description || ""}`,
        ),
      );
    }
    lines.push(
      "",
      "---",
      "Educational & factual public data only. Not SEBI investment advice.",
    );

    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=300, stale-while-revalidate=600",
    );
    return res.send(lines.join("\n"));
  },
);

companiesRouter.get("/:symbol", async (req: Request, res: Response) => {
  const rawSymbol = req.params.symbol;
  if (!rawSymbol || typeof rawSymbol !== "string") {
    return res.status(400).json({ error: "Valid company symbol is required." });
  }
  const symbol = rawSymbol.toUpperCase();
  const reportingType =
    (req.query.reporting as string) === "standalone"
      ? "standalone"
      : "consolidated";

  const cacheKey = `company:ratios-v3:${symbol}:${reportingType}`;
  // Read the actual published snapshot before consulting Redis. Old cached
  // detail values must not disagree with a newly refreshed screener view.
  const ratioRes =
    reportingType === "consolidated"
      ? await pool.query(
          "SELECT * FROM mv_company_ttm_ratios WHERE symbol = $1",
          [symbol],
        )
      : { rows: [] };
  const published = ratioRes.rows[0];
  const cachedData = await cache.get<Record<string, any>>(cacheKey);
  if (
    cachedData &&
    (reportingType === "standalone" ||
      (published?.refreshed_at &&
        cachedData.ttmRatios?.refreshed_at ===
          new Date(published.refreshed_at).toISOString()))
  ) {
    res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
    return res.json({ ...cachedData, fromCache: true });
  }

  // 1. Fetch Company Master
  const compRes = await pool.query(
    `SELECT company.*, to_jsonb(company) ->> 'as_of' AS company_as_of_date
     FROM companies AS company WHERE symbol = $1`,
    [symbol],
  );
  if (compRes.rows.length === 0) {
    return res
      .status(404)
      .json({ error: `Company with symbol '${symbol}' not found.` });
  }
  const { company_as_of_date: companyAsOfDate, ...company } = compRes.rows[0];

  // 2–11. Fetch all company detail facets in parallel (eliminates 10x sequential round-trip latency)
  const [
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
    pool.query(
      `SELECT *, period_end::text AS ratio_period_end FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'annual' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType],
    ),
    pool.query(
      `SELECT *, period_end::text AS ratio_period_end FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'quarterly' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType],
    ),
    pool.query(
      `SELECT to_char(period_start, 'YYYY-MM-DD') AS period_start,
              to_char(period_end, 'YYYY-MM-DD') AS period_end,
              cf_operating, cf_investing, cf_financing, cf_net, reporting_standard, source_url
       FROM financial_cash_flow_periods
       WHERE company_id = $1 AND reporting_type = $2
       ORDER BY financial_cash_flow_periods.period_end, financial_cash_flow_periods.period_start, reporting_standard`,
      [company.id, reportingType],
    ),
    pool.query(
      `SELECT sp.id, sp.company_id, sp.quarter_end::text AS quarter_end, sp.quarter_name,
              sp.promoter_holding, sp.promoter_pledged, sp.fii_holding, sp.dii_holding, sp.government_holding,
              sp.public_holding, sp.public_total_holding, sp.public_non_institutional_holding, sp.public_ownership_conflict,
              sp.ownership_evidence, sp.legacy_reported
       FROM shareholding_patterns_resolved sp
       WHERE sp.company_id = $1
       ORDER BY sp.quarter_end ASC`,
      [company.id],
    ),
    pool.query(
      `SELECT * FROM corporate_actions
       WHERE company_id = $1
       ORDER BY ex_date DESC`,
      [company.id],
    ),
    pool
      .query(
        `SELECT d.*, COALESCE(mc.chunk_count, 0)::int AS indexed_chunk_count
       FROM documents_and_filings d
       LEFT JOIN (
         SELECT filing_id, COUNT(*)::int AS chunk_count
         FROM mcp_filing_chunks
         GROUP BY filing_id
       ) mc ON mc.filing_id = d.id
       WHERE d.company_id = $1
       ORDER BY d.date DESC`,
        [company.id],
      )
      .catch(() =>
        pool.query(
          `SELECT *, 0::int AS indexed_chunk_count FROM documents_and_filings WHERE company_id = $1 ORDER BY date DESC`,
          [company.id],
        ),
      ),
    pool.query(
      `SELECT * FROM insider_trades
       WHERE company_id = $1
       ORDER BY date DESC`,
      [company.id],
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
      [company.sector, company.id, String(company.industry || "")],
    ),
    pool.query(
      `SELECT metric_name, metric_value, unit, period_end
       FROM operational_kpis
       WHERE company_id = $1
       ORDER BY id ASC`,
      [company.id],
    ),
    pool
      .query(
        `SELECT source, estimate_date::text AS estimate_date, coverage_count, mean_rating_score,
              consensus_label, strong_buy_count, buy_count, hold_count, sell_count, strong_sell_count,
              revisions_json, fiscal_basis, is_estimate
       FROM analyst_consensus
       WHERE company_id = $1`,
        [company.id],
      )
      .catch(() => ({ rows: [] })),
    pool
      .query(
        `SELECT agency, instrument, rating_scope, action, old_grade, new_grade, outlook,
              effective_date::text AS effective_date, publication_title, publication_url, source, as_of::text AS as_of
       FROM credit_rating_actions
       WHERE company_id = $1
       ORDER BY effective_date DESC
       LIMIT 12`,
        [company.id],
      )
      .catch(() => ({ rows: [] })),
  ]);

  const ttmRatios =
    reportingType === "standalone"
      ? {
          pe_ratio: null as string | null,
          price_to_book: null as string | null,
          book_value: null as string | null,
          roce: null as string | null,
          roe: null as string | null,
          opm_percent: null as string | null,
          debt_to_equity: null as string | null,
          eps: null as string | null,
          dividend_yield: null as string | null,
          ttm_eps: null as string | null,
          ttm_sales: null as string | null,
          ttm_net_profit: null as string | null,
          reporting_basis: "standalone",
          roe_profit_basis: null as string | null,
          roe_profit_period_end: null as string | null,
          roe_equity_period_end: null as string | null,
          sales_growth_5yr: null as string | null,
          profit_growth_5yr: null as string | null,
        }
      : { ...published, eps: published?.ttm_eps ?? null };

  // Hydrate 1Y daily OHLCV & quarterly XBRL financials lazily for newly seeded companies
  const [priceHydrated, finHydrated] = onDemandIngestionDisabled()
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
      `SELECT *, period_end::text AS ratio_period_end FROM financial_statements
       WHERE company_id = $1 AND statement_type = 'quarterly' AND reporting_type = $2
       ORDER BY period_end ASC`,
      [company.id, reportingType],
    );
    quartersRes.rows = refreshedQuarters.rows;
  }

  if (reportingType === "standalone") {
    const rows = quartersRes.rows.slice(-4);
    const days = rows.map(
      (row) => Date.parse(row.ratio_period_end) / 86_400_000,
    );
    if (
      rows.length === 4 &&
      days.slice(1).every((day, i) => {
        const gap = day - days[i]!;
        return gap >= 75 && gap <= 110;
      }) &&
      days[3]! - days[0]! >= 250 &&
      days[3]! - days[0]! <= 300
    ) {
      const sum = (key: "eps" | "sales" | "net_profit") =>
        rows.every((row) => row[key] != null)
          ? rows
              .reduce(
                (total, row) => total.plus(ExactDecimal.from(row[key])),
                ExactDecimal.from(0),
              )
              .toFixed(2)
          : null;
      ttmRatios.ttm_eps = sum("eps");
      ttmRatios.eps = ttmRatios.ttm_eps;
      ttmRatios.ttm_sales = sum("sales");
      ttmRatios.ttm_net_profit = sum("net_profit");
    }
  }

  // 12. Compute 10-12 Year Historical Financial Ratios Matrix (Debtor Days, Inventory Days, CCC, ROA, ROCE)
  const historicalRatios = annualsRes.rows.map(historicalRatiosForStatement);

  // 13. Forensic Accounting Scorecard (Beneish M-Score, Altman Z, Cash Divergence — no hardcoded fallbacks)
  const isFinancialSector = /bank|nbfc|financ|insur/i.test(
    String(company.sector || ""),
  );
  const sum5YCfo = annualsRes.rows
    .slice(-5)
    .reduce(
      (acc: number, r: any) => acc + (parseFloat(r.cf_operating) || 0),
      0,
    );
  const sum5YNp = annualsRes.rows
    .slice(-5)
    .reduce((acc: number, r: any) => acc + (parseFloat(r.net_profit) || 0), 0);
  const hasCfoHistory = annualsRes.rows.length > 0 && sum5YNp > 0;
  const cfoToNpRatio = hasCfoHistory
    ? Math.round((sum5YCfo / sum5YNp) * 100) / 100
    : null;

  const latestAnnual = annualsRes.rows[annualsRes.rows.length - 1];
  const prevAnnual = annualsRes.rows[annualsRes.rows.length - 2];
  const beneishComp = computeBeneishComponents(latestAnnual, prevAnnual);

  let computedAltman: number | null = null;
  if (
    !isFinancialSector &&
    latestAnnual &&
    parseFloat(latestAnnual.total_assets) > 0
  ) {
    const ta = parseFloat(latestAnnual.total_assets);
    const tl = Math.max(parseFloat(latestAnnual.total_liabilities) || 0, 1);
    const wc =
      (parseFloat(latestAnnual.other_assets) || 0) -
      (parseFloat(latestAnnual.other_liabilities) || 0);
    const re = parseFloat(latestAnnual.reserves) || 0;
    const ebit = parseFloat(latestAnnual.operating_profit) || 0;
    const sales = parseFloat(latestAnnual.sales) || 0;
    const mcap = parseFloat(company.market_cap) || 0;
    const z =
      1.2 * (wc / ta) +
      1.4 * (re / ta) +
      3.3 * (ebit / ta) +
      0.6 * (mcap / tl) +
      1.0 * (sales / ta);
    if (Number.isFinite(z)) computedAltman = Math.round(z * 100) / 100;
  }

  const altmanVal = !isFinancialSector
    ? company.altman_z_score != null
      ? parseFloat(company.altman_z_score)
      : computedAltman
    : null;
  const beneishVal =
    company.beneish_m_score != null
      ? parseFloat(company.beneish_m_score)
      : beneishComp?.mScore != null && Number.isFinite(beneishComp.mScore)
        ? beneishComp.mScore
        : null;
  const piotroskiVal =
    company.piotroski_score != null
      ? Number(company.piotroski_score)
      : latestAnnual
        ? calculatePiotroskiScore(latestAnnual, prevAnnual)
        : null;

  const forensicScorecard = {
    altmanZScore: altmanVal,
    altmanZStatus: isFinancialSector
      ? "NOT_APPLICABLE_FINANCIAL_SECTOR"
      : altmanVal === null
        ? "NOT_AVAILABLE"
        : altmanVal > 2.6
          ? "SAFE_ZONE"
          : altmanVal >= 1.1
            ? "GREY_ZONE"
            : "DISTRESS_ZONE",
    beneishMScore: beneishVal,
    beneishStatus:
      beneishVal === null
        ? "NOT_AVAILABLE"
        : beneishVal < -2.22
          ? "LOW_MANIPULATION_RISK"
          : "HIGH_MANIPULATION_RISK",
    piotroskiScore: piotroskiVal,
    cfoToNpRatio,
    cfoDivergenceStatus:
      cfoToNpRatio === null
        ? "NOT_AVAILABLE"
        : cfoToNpRatio >= 0.8
          ? "HEALTHY_CASH_CONVERSION"
          : "ACCRUAL_WARNING",
    beneishComponents: beneishComp,
    dupontDecomposition: computeDupontDecomposition(latestAnnual),
  };

  // 14. Shareholding Summary derived strictly from latest NSE Shareholding Pattern row (no hardcoded institutions)
  const latestSh = shareholdingRes.rows[shareholdingRes.rows.length - 1];
  const prevSh = shareholdingRes.rows[shareholdingRes.rows.length - 2];
  const shChange = comparableOwnershipDelta(latestSh, prevSh, "PROMOTER_TOTAL");

  const granularShareholders = latestSh
    ? [
        {
          entityName: "Promoter & Promoter Group",
          category: "PROMOTER",
          holdingPercent:
            latestSh.promoter_holding == null
              ? null
              : parseFloat(latestSh.promoter_holding),
          isPledged:
            latestSh.promoter_pledged == null
              ? null
              : parseFloat(latestSh.promoter_pledged) > 0,
          ownershipBasis: "PROMOTER_TOTAL",
        },
        {
          entityName: "Total public (non-promoter) shareholding",
          category: "PUBLIC_TOTAL",
          holdingPercent:
            latestSh.public_total_holding == null
              ? null
              : parseFloat(latestSh.public_total_holding),
          isPledged: null,
          ownershipBasis: "PUBLIC_TOTAL",
        },
      ].filter((row) => row.holdingPercent !== null)
    : [];

  // 15. Reverse DCF Expectations Model (requires positive price & positive TTM EPS; never estimates fake EPS)
  const latestBar = priceRes.rows[priceRes.rows.length - 1];
  const authoritativePrice =
    latestBar && parseFloat(latestBar.close) > 0
      ? parseFloat(latestBar.close)
      : parseFloat(company.current_price) || 0;
  const ttmEps = ttmRatios.ttm_eps != null ? parseFloat(ttmRatios.ttm_eps) : 0;
  const terminalMultiple = 18.0;
  const hasRdcfInputs = authoritativePrice > 0 && ttmEps > 0;
  const implied5YrGrowth = hasRdcfInputs
    ? Math.max(
        0,
        Math.round(
          (Math.pow(authoritativePrice / (ttmEps * terminalMultiple), 0.2) -
            1) *
            1000,
        ) / 10,
      )
    : null;

  const reverseDcf = {
    available: hasRdcfInputs,
    currentPrice: authoritativePrice > 0 ? authoritativePrice : null,
    baseEps: ttmEps > 0 ? ttmEps : null,
    discountRatePercent: 12.0,
    terminalMultiple,
    implied5YrCagrPercent: implied5YrGrowth,
    sensitivityMatrix: hasRdcfInputs
      ? computeReverseDcfSensitivity(ttmEps, terminalMultiple)
      : [],
    interpretation: hasRdcfInputs
      ? `At CMP ₹${authoritativePrice}, the market prices in an annualized earnings/FCF growth rate of ${implied5YrGrowth}% over 5 years.`
      : "Not available: requires positive EOD price and positive TTM EPS from exchange filings.",
  };

  // Authoritative EOD price, 52-week bounds, market cap & Coverage Policy status
  const normalizedAsOf = latestBar?.date ?? companyAsOfDate;
  const refMs = normalizedAsOf
    ? Date.parse(String(normalizedAsOf))
    : Date.now();
  const oneYearAgo = new Date(
    (Number.isFinite(refMs) ? refMs : Date.now()) - 366 * 86_400_000,
  )
    .toISOString()
    .slice(0, 10);
  const trailingBars = priceRes.rows.filter((b: any) => {
    const dStr =
      b.date instanceof Date
        ? b.date.toISOString().slice(0, 10)
        : String(b.date).slice(0, 10);
    return dStr >= oneYearAgo && b.source !== "SEED_FIXTURE";
  });
  let computedHigh52 = parseFloat(company.high_52w) || 0;
  let computedLow52 = parseFloat(company.low_52w) || 0;
  if (trailingBars.length > 0) {
    const barHighs = trailingBars
      .map((b: any) => parseFloat(b.high) || parseFloat(b.close) || 0)
      .filter((n: number) => n > 0);
    const barLows = trailingBars
      .map((b: any) => parseFloat(b.low) || parseFloat(b.close) || 0)
      .filter((n: number) => n > 0);
    if (barHighs.length > 0)
      computedHigh52 = Math.max(...barHighs, authoritativePrice);
    if (barLows.length > 0)
      computedLow52 = Math.min(
        ...barLows,
        authoritativePrice > 0 ? authoritativePrice : Infinity,
      );
  }
  if (authoritativePrice > 0) {
    if (computedHigh52 <= 0 || authoritativePrice > computedHigh52)
      computedHigh52 = authoritativePrice;
    if (computedLow52 <= 0 || authoritativePrice < computedLow52)
      computedLow52 = authoritativePrice;
  }
  const sharesOut = parseFloat(company.shares_outstanding) || 0;
  const computedMarketCap =
    authoritativePrice > 0 && sharesOut > 0
      ? (authoritativePrice * sharesOut).toFixed(2)
      : company.market_cap;

  const normalizedCompany = {
    ...company,
    current_price:
      authoritativePrice > 0
        ? authoritativePrice.toFixed(2)
        : company.current_price,
    high_52w: computedHigh52 > 0 ? computedHigh52.toFixed(2) : company.high_52w,
    low_52w: computedLow52 > 0 ? computedLow52.toFixed(2) : company.low_52w,
    market_cap: computedMarketCap,
    as_of: normalizedAsOf,
  };
  const coverageReasons: string[] = [];
  if (authoritativePrice <= 0) coverageReasons.push("Missing EOD price");
  if (annualsRes.rows.length === 0 && quartersRes.rows.length === 0)
    coverageReasons.push("No XBRL financial statements");
  if (shareholdingRes.rows.length === 0)
    coverageReasons.push("No NSE shareholding filing");
  else if (
    !latestSh ||
    Object.keys(latestSh.ownership_evidence ?? {}).length === 0
  )
    coverageReasons.push(
      "No source-verified ownership measures for latest filing",
    );
  const coverageStatus =
    coverageReasons.length === 0 ? "Verified" : "Limited data";
  const coverageReason =
    coverageReasons.length === 0
      ? "Backed by EOD Bhavcopy, XBRL & NSE SHP"
      : coverageReasons.join(" · ");

  const hasAnnualHistory = annualsRes.rows.length >= 2;

  const growth = computeGrowthRates({
    annualStatements: annualsRes.rows,
    quarterlyStatements: quartersRes.rows,
    isFinancialSector,
  });

  // Consolidated detail, screens and alerts use the same published ratio
  // snapshot, without annual fallback or inverse calculations in this route.
  // Standalone ROE is explicitly annual, based on standalone closing equity.
  if (reportingType === "standalone") {
    const price = ExactDecimal.from(company.current_price);
    const eps =
      ttmRatios.ttm_eps != null ? ExactDecimal.from(ttmRatios.ttm_eps) : null;
    if (price.isPositive() && eps?.isPositive()) {
      ttmRatios.pe_ratio = price.divOrNull(eps)?.toFixed(2) ?? null;
    }
    if (latestAnnual) {
      const number = (key: string) =>
        latestAnnual[key] == null ? null : ExactDecimal.from(latestAnnual[key]);
      const equity = number("equity_capital");
      const reserves = number("reserves");
      const eq = equity && reserves ? equity.plus(reserves) : null;
      const np = number("net_profit");
      const debt = number("borrowings");
      const op = number("operating_profit");
      const dep = number("depreciation");
      const sales = number("sales");
      const employed = eq && debt ? eq.plus(debt) : null;
      const shares = ExactDecimal.from(company.shares_outstanding);
      if (sales?.isPositive() && op) {
        ttmRatios.opm_percent =
          ExactDecimal.safePercentage(op, sales)?.toFixed(2) ?? null;
      }
      if (employed?.isPositive() && op && dep) {
        ttmRatios.roce =
          ExactDecimal.safePercentage(op.minus(dep), employed)?.toFixed(2) ??
          null;
      }
      if (eq?.isPositive()) {
        if (debt)
          ttmRatios.debt_to_equity = debt.divOrNull(eq)?.toFixed(2) ?? null;
        if (np) {
          ttmRatios.roe =
            ExactDecimal.safePercentage(np, eq)?.toFixed(2) ?? null;
          ttmRatios.roe_profit_basis = "ANNUAL";
          ttmRatios.roe_profit_period_end = latestAnnual.ratio_period_end;
          ttmRatios.roe_equity_period_end = latestAnnual.ratio_period_end;
        }
        if (shares.isPositive()) {
          const bv = eq.divOrNull(shares);
          ttmRatios.book_value = bv?.toFixed(2) ?? null;
          if (bv?.isPositive() && price.isPositive())
            ttmRatios.price_to_book = price.divOrNull(bv)?.toFixed(2) ?? null;
        }
      }
      const payout = number("dividend_payout_percent");
      const annualEps = number("eps");
      if (payout?.isZero()) ttmRatios.dividend_yield = "0.00";
      else if (
        payout?.isPositive() &&
        annualEps?.isPositive() &&
        price.isPositive()
      ) {
        ttmRatios.dividend_yield =
          annualEps.times(payout).divOrNull(price)?.toFixed(2) ?? null;
      }
    }
    ttmRatios.sales_growth_5yr = growth.revenue.cagr5Y?.toFixed(2) ?? null;
    ttmRatios.profit_growth_5yr = growth.netProfit.cagr5Y?.toFixed(2) ?? null;
  }
  if (!hasAnnualHistory && forensicScorecard) {
    forensicScorecard.beneishMScore = null;
  }

  // 16. Generate Automated Pros & Cons (X-Ray Checklist) with SEBI disclaimer
  const prosAndCons = generateProsAndCons({
    debtToEquity:
      !isFinancialSector && ttmRatios.debt_to_equity
        ? parseFloat(ttmRatios.debt_to_equity)
        : null,
    profitGrowth5Yr:
      hasAnnualHistory && ttmRatios.profit_growth_5yr
        ? parseFloat(ttmRatios.profit_growth_5yr)
        : null,
    salesGrowth5Yr:
      hasAnnualHistory && ttmRatios.sales_growth_5yr
        ? parseFloat(ttmRatios.sales_growth_5yr)
        : null,
    roe: ttmRatios.roe ? parseFloat(ttmRatios.roe) : null,
    roce:
      !isFinancialSector && ttmRatios.roce ? parseFloat(ttmRatios.roce) : null,
    priceToBook: ttmRatios.price_to_book
      ? parseFloat(ttmRatios.price_to_book)
      : null,
    opmPercent: ttmRatios.opm_percent
      ? parseFloat(ttmRatios.opm_percent)
      : null,
    promoterHolding:
      latestSh?.promoter_holding == null
        ? null
        : parseFloat(latestSh.promoter_holding),
    promoterPledged:
      latestSh?.promoter_pledged == null
        ? null
        : parseFloat(latestSh.promoter_pledged),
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
    lenderNote: isFinancialSector ? "n/m (lender)" : null,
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

  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  return res.json(responsePayload);
});

// MBA Company Case Study endpoint (GET /api/screener/companies/:symbol/case-study and /api/v1/companies/:symbol/case-study)
companiesRouter.get(
  "/:symbol/case-study",
  async (req: Request, res: Response) => {
    const symbol = String(req.params.symbol || "")
      .trim()
      .toUpperCase();
    if (!symbol || !/^[A-Z0-9&._-]{1,30}$/.test(symbol)) {
      return res.status(400).json({ error: "Invalid company symbol." });
    }
    const result = await CaseStudyService.getBySymbol(symbol);
    res.set("X-Data-Disclaimer", EDUCATIONAL_DISCLAIMER);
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
  },
);
