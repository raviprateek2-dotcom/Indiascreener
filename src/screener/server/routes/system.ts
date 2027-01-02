import { Router } from "express";
import type { Request, Response } from "express";
import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";
import { pool, checkDatabaseHealth } from "../../db/pool.js";
import { cache } from "../../cache/redis.js";
import { getHttpTelemetry } from "../middleware.js";
import { jobQueue } from "../../worker/queue.js";
import {
  getRichSystemStatus,
  JOB_DEFS,
} from "../../analytics/statusService.js";

const __filename = fileURLToPath(import.meta.url);
void path.dirname(__filename);

export const systemRouter = Router();

// Liveness probe
systemRouter.get("/health", (_req: Request, res: Response) => {
  return res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    service: "rhea-screener-api",
  });
});

// Readiness probe (verifies PostgreSQL and Redis dependencies)
systemRouter.get("/ready", async (_req: Request, res: Response) => {
  const [dbOk, redisOk] = await Promise.all([
    checkDatabaseHealth(),
    cache.checkHealth(),
  ]);

  const isReady = dbOk; // DB is critical, Redis is cache layer
  const code = isReady ? 200 : 503;

  return res.status(code).json({
    ready: isReady,
    dependencies: {
      postgres: dbOk ? "UP" : "DOWN",
      redis: redisOk ? "UP" : "DOWN",
    },
    timestamp: new Date().toISOString(),
  });
});

function secureTokenMatch(provided: string, expected: string): boolean {
  const a = crypto.createHash("sha256").update(provided).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

// Prometheus formatted metrics endpoint (protected by bearer/header token; fails closed)
systemRouter.get("/metrics", (req: Request, res: Response) => {
  res.setHeader("Cache-Control", "no-store");
  const expectedToken = (
    process.env.METRICS_AUTH_TOKEN ||
    process.env.SYNC_ADMIN_TOKEN ||
    ""
  ).trim();
  if (!expectedToken) {
    return res
      .status(503)
      .json({ error: "Metrics endpoint authentication is not configured." });
  }
  const authHeader =
    typeof req.headers.authorization === "string"
      ? req.headers.authorization
      : "";
  const bearerToken = /^Bearer[ \t]+(\S+)/i.exec(authHeader)?.[1]?.trim() || "";
  const headerToken =
    typeof req.headers["x-metrics-token"] === "string"
      ? req.headers["x-metrics-token"].trim()
      : "";
  const providedToken = bearerToken || headerToken;
  if (!providedToken || !secureTokenMatch(providedToken, expectedToken)) {
    res.setHeader("WWW-Authenticate", 'Bearer realm="indiscreener-metrics"');
    return res
      .status(401)
      .json({ error: "Unauthorized metrics scrape request." });
  }

  const mem = process.memoryUsage();
  const uptime = process.uptime();
  const http = getHttpTelemetry();
  const queue = jobQueue.getStats();

  const metrics = `
# HELP node_process_uptime_seconds Process uptime in seconds.
# TYPE node_process_uptime_seconds gauge
node_process_uptime_seconds ${uptime.toFixed(2)}

# HELP node_memory_heap_used_bytes Memory heap used.
# TYPE node_memory_heap_used_bytes gauge
node_memory_heap_used_bytes ${mem.heapUsed}

# HELP node_memory_rss_bytes Resident set size memory.
# TYPE node_memory_rss_bytes gauge
node_memory_rss_bytes ${mem.rss}

# HELP rhea_screener_api_status API Service liveness indicator.
# TYPE rhea_screener_api_status gauge
rhea_screener_api_status 1

# HELP rhea_screener_http_requests_total Total HTTP requests processed.
# TYPE rhea_screener_http_requests_total counter
rhea_screener_http_requests_total ${http.requestsTotal}

# HELP rhea_screener_http_errors_total Total HTTP 5xx error responses.
# TYPE rhea_screener_http_errors_total counter
rhea_screener_http_errors_total ${http.errorsTotal}

# HELP rhea_screener_http_request_duration_ms_sum Cumulative HTTP request duration in ms.
# TYPE rhea_screener_http_request_duration_ms_sum counter
rhea_screener_http_request_duration_ms_sum ${http.durationMsSum.toFixed(2)}

# HELP rhea_screener_job_queue_dlq_total Total jobs in Dead-Letter Queue.
# TYPE rhea_screener_job_queue_dlq_total gauge
rhea_screener_job_queue_dlq_total ${queue.dlq}

# HELP rhea_screener_job_queue_completed_total Total completed background jobs.
# TYPE rhea_screener_job_queue_completed_total counter
rhea_screener_job_queue_completed_total ${queue.completed}
  `.trim();

  res.setHeader("Content-Type", "text/plain; version=0.0.4");
  return res.send(metrics);
});

// Public dataset freshness, coverage, and job execution status (feeds /status page and EOD badges)
systemRouter.get("/api/v1/status", async (req: Request, res: Response) => {
  try {
    const bypass = req.query.refresh === "1";
    const payload = await getRichSystemStatus(bypass);
    res.setHeader(
      "Cache-Control",
      bypass ? "no-store" : "public, s-maxage=45, stale-while-revalidate=90",
    );
    return res.json(payload);
  } catch {
    res.setHeader("Cache-Control", "no-store");
    return res.status(503).json({
      generated_at: new Date().toISOString(),
      data_as_of: null,
      overall_status: "UNKNOWN",
      dimensions: {
        freshness: "UNAVAILABLE",
        coverage: "UNKNOWN",
        jobs: "UNKNOWN",
      },
      needsAttention: [
        {
          id: "status-unavailable",
          datasetKey: "system",
          dimension: "FRESHNESS",
          severity: "error",
          title: "Status store temporarily unavailable",
          asOfDate: null,
          impact: "Freshness and coverage cannot be verified right now.",
          actionLabel: "Retry",
          actionHref: "/status",
        },
      ],
      datasetsList: [],
      jobs: [],
      recentRuns: [],
      datasets: {},
    });
  }
});

interface InventoryTableDef {
  key: string;
  label: string;
  category:
    | "Equities & Fundamentals"
    | "Market Context"
    | "Derivatives & Funds"
    | "Derived & Alerts";
  storage: string;
  source: string;
  schedule: string;
  automation: string;
  sql: string;
}

const INVENTORY_TABLES: InventoryTableDef[] = [
  {
    key: "companies",
    label: "Company Master & Quotes",
    category: "Equities & Fundamentals",
    storage: "companies",
    source: "NSE_BHAVCOPY / INDIANAPI",
    schedule: "18:30 IST Mon–Fri + Sun 08:00 IST",
    automation: "Daily + Weekly Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM companies",
  },
  {
    key: "price_history",
    label: "Daily OHLCV Price Bars",
    category: "Equities & Fundamentals",
    storage: "price_history",
    source: "NSE_BHAVCOPY / YAHOO",
    schedule: "18:30 IST Mon–Fri + Lazy Yahoo",
    automation: "Daily Cron + Lazy",
    sql: "SELECT COUNT(*)::int AS c, MAX(date)::text AS d FROM price_history",
  },
  {
    key: "company_technicals",
    label: "Technical Indicators (RSI/SMA/MACD)",
    category: "Equities & Fundamentals",
    storage: "company_technicals",
    source: "NSE_BHAVCOPY (Derived)",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(as_of_date)::text AS d FROM company_technicals",
  },
  {
    key: "financial_statements",
    label: "Financial Statements (Ann/Qtr)",
    category: "Equities & Fundamentals",
    storage: "financial_statements",
    source: "NSE_XBRL / INDIANAPI",
    schedule: "18:30 IST (25 cos) + Sun 08:00 IST (20 cos)",
    automation: "Daily + Weekly Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(period_end)::text AS d FROM financial_statements",
  },
  {
    key: "shareholding_patterns",
    label: "Shareholding Patterns",
    category: "Equities & Fundamentals",
    storage: "shareholding_patterns",
    source: "NSE_SHP / INDIANAPI",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(quarter_end)::text AS d FROM shareholding_patterns",
  },
  {
    key: "corporate_actions",
    label: "Corporate Actions",
    category: "Equities & Fundamentals",
    storage: "corporate_actions",
    source: "NSE_CORP_ACTIONS",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(ex_date)::text AS d FROM corporate_actions",
  },
  {
    key: "bulk_block_deals",
    label: "Bulk & Block Deals",
    category: "Equities & Fundamentals",
    storage: "bulk_block_deals",
    source: "NSE_BSE_BULK_DEALS",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(deal_date)::text AS d FROM bulk_block_deals",
  },
  {
    key: "documents_and_filings",
    label: "Filings & Announcements",
    category: "Equities & Fundamentals",
    storage: "documents_and_filings",
    source: "EXCHANGE_FILINGS",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(date)::text AS d FROM documents_and_filings",
  },
  {
    key: "mcp_filing_chunks",
    label: "Full-Text Filing & Concall Chunks",
    category: "Equities & Fundamentals",
    storage: "mcp_filing_chunks",
    source: "ISSUER_PDF_EXTRACTION",
    schedule: "Periodic Batch Indexer",
    automation: "Periodic Batch",
    sql: "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM mcp_filing_chunks",
  },
  {
    key: "analyst_consensus",
    label: "Analyst Consensus & Ratings",
    category: "Equities & Fundamentals",
    storage: "analyst_consensus",
    source: "INDIANAPI",
    schedule: "Sun 08:00 IST",
    automation: "Weekly Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(estimate_date)::text AS d FROM analyst_consensus",
  },
  {
    key: "credit_rating_actions",
    label: "Structured Credit Ratings",
    category: "Equities & Fundamentals",
    storage: "credit_rating_actions",
    source: "INDIANAPI /credit_ratings",
    schedule: "Periodic Full-Universe Batch",
    automation: "Periodic Batch",
    sql: "SELECT COUNT(*)::int AS c, MAX(effective_date)::text AS d FROM credit_rating_actions",
  },
  {
    key: "insider_trades",
    label: "Insider Trades (PIT)",
    category: "Equities & Fundamentals",
    storage: "insider_trades",
    source: "NSE_PIT",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(date)::text AS d FROM insider_trades",
  },
  {
    key: "market_indices",
    label: "Market Indices Snapshot",
    category: "Market Context",
    storage: "market_indices",
    source: "NSE_INDICES / YAHOO ^BSESN",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(updated_at)::date::text AS d FROM market_indices",
  },
  {
    key: "institutional_flows_daily",
    label: "Daily Institutional Flows (FII/DII)",
    category: "Market Context",
    storage: "institutional_flows_daily",
    source: "NSE_FII_DII_EOD / MC",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(flow_date)::text AS d FROM institutional_flows_daily",
  },
  {
    key: "sector_fpi_flows",
    label: "Sector-Level FPI Flows",
    category: "Market Context",
    storage: "sector_fpi_flows",
    source: "NSDL_FPI_SECTOR / MC",
    schedule: "18:30 IST Mon–Fri (Fortnightly)",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(period_end)::text AS d FROM sector_fpi_flows",
  },
  {
    key: "index_valuation_history",
    label: "Historical Index Valuations",
    category: "Market Context",
    storage: "index_valuation_history",
    source: "NSE_INDEX_VALUATION",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(obs_date)::text AS d FROM index_valuation_history",
  },
  {
    key: "india_vix_history",
    label: "India VIX History",
    category: "Market Context",
    storage: "india_vix_history",
    source: "YAHOO_INDIAVIX",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(obs_date)::text AS d FROM india_vix_history",
  },
  {
    key: "index_constituent_membership",
    label: "Index Constituent Membership",
    category: "Market Context",
    storage: "index_constituent_membership",
    source: "NSE_INDICES_CSV",
    schedule: "Semi-Annual Rebalance (Mar/Sep)",
    automation: "Rebalance Sync",
    sql: "SELECT COUNT(*)::int AS c, MAX(effective_from)::text AS d FROM index_constituent_membership",
  },
  {
    key: "market_news",
    label: "Market News Feed",
    category: "Market Context",
    storage: "market_news",
    source: "GOOGLE_NEWS_RSS",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(published_at)::date::text AS d FROM market_news",
  },
  {
    key: "research_articles",
    label: "Daily Market Mood Articles",
    category: "Market Context",
    storage: "research_articles",
    source: "LLM_DAILY_ARTICLE",
    schedule: "19:00 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(published_at)::date::text AS d FROM research_articles",
  },
  {
    key: "ipo_tracker",
    label: "IPO Tracker",
    category: "Derivatives & Funds",
    storage: "ipo_tracker",
    source: "INDIANAPI_IPO",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(as_of)::text AS d FROM ipo_tracker",
  },
  {
    key: "mutual_fund_schemes",
    label: "Mutual Fund Schemes & NAVs",
    category: "Derivatives & Funds",
    storage: "mutual_fund_schemes",
    source: "AMFI_NAV_ALL / INDIANAPI",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(nav_date)::text AS d FROM mutual_fund_schemes",
  },
  {
    key: "index_option_chains",
    label: "Index Option Chains & Greeks",
    category: "Derivatives & Funds",
    storage: "index_option_chains",
    source: "NSE_FO_BHAVCOPY",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(snapshot_time)::date::text AS d FROM index_option_chains",
  },
  {
    key: "fno_ban_list",
    label: "F&O MWPL Ban List",
    category: "Derivatives & Funds",
    storage: "fno_ban_list",
    source: "NSE_MWPL_BAN",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(exchange_date)::text AS d FROM fno_ban_list",
  },
  {
    key: "mtf_eligibility",
    label: "MTF Eligibility & Haircuts",
    category: "Derivatives & Funds",
    storage: "mtf_eligibility",
    source: "NSE_CC_VAR_ELM",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(effective_date)::text AS d FROM mtf_eligibility",
  },
  {
    key: "slb_data",
    label: "SLB Eligible Securities",
    category: "Derivatives & Funds",
    storage: "slb_data",
    source: "NSE_SLB_ELIGIBLE",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(obs_date)::text AS d FROM slb_data",
  },
  {
    key: "commodity_snapshots",
    label: "MCX Commodity Snapshots",
    category: "Derivatives & Funds",
    storage: "commodity_snapshots",
    source: "INDIANAPI_MCX",
    schedule: "18:30 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(obs_time)::date::text AS d FROM commodity_snapshots",
  },
  {
    key: "user_notifications",
    label: "Alert Digest Notifications",
    category: "Derived & Alerts",
    storage: "user_notifications",
    source: "ALERT_DIGEST_CRON",
    schedule: "20:00 IST Mon–Fri",
    automation: "Daily Cron",
    sql: "SELECT COUNT(*)::int AS c, MAX(created_at)::date::text AS d FROM user_notifications",
  },
];

systemRouter.get(
  "/api/v1/status/inventory",
  async (_req: Request, res: Response) => {
    const invCacheKey = "system:status:inventory:v1";
    const cached = await cache.get<Record<string, unknown>>(invCacheKey);
    if (cached) {
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=60, stale-while-revalidate=120",
      );
      return res.json(cached);
    }
    const results = await Promise.all(
      INVENTORY_TABLES.map(async (t) => {
        try {
          const r = await pool.query<{ c: number; d: string | null }>(t.sql);
          return {
            key: t.key,
            label: t.label,
            category: t.category,
            storage: t.storage,
            source: t.source,
            schedule: t.schedule,
            automation: t.automation,
            rowCount: r.rows[0]?.c ?? 0,
            lastUpdated: r.rows[0]?.d ?? null,
            queryStatus: "OK" as const,
          };
        } catch {
          return {
            key: t.key,
            label: t.label,
            category: t.category,
            storage: t.storage,
            source: t.source,
            schedule: t.schedule,
            automation: t.automation,
            rowCount: null,
            lastUpdated: null,
            queryStatus: "UNAVAILABLE" as const,
          };
        }
      }),
    );

    const payload = {
      generatedAt: new Date().toISOString(),
      schedules: JOB_DEFS.map(({ name, cron, timeIst, fn, scope }) => ({
        name,
        cron,
        timeIst,
        fn,
        scope,
      })),
      tables: results,
    };
    await cache.set(invCacheKey, payload, 60);
    res.setHeader(
      "Cache-Control",
      "public, s-maxage=60, stale-while-revalidate=120",
    );
    return res.json(payload);
  },
);
