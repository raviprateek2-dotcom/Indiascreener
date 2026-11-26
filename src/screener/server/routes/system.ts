import { Router } from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { pool, checkDatabaseHealth } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { getHttpTelemetry } from '../middleware.js';
import { jobQueue } from '../../worker/queue.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const systemRouter = Router();

// Liveness probe
systemRouter.get('/health', (_req: Request, res: Response) => {
  return res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    service: 'rhea-screener-api',
  });
});

// Readiness probe (verifies PostgreSQL and Redis dependencies)
systemRouter.get('/ready', async (_req: Request, res: Response) => {
  const [dbOk, redisOk] = await Promise.all([
    checkDatabaseHealth(),
    cache.checkHealth(),
  ]);

  const isReady = dbOk; // DB is critical, Redis is cache layer
  const code = isReady ? 200 : 503;

  return res.status(code).json({
    ready: isReady,
    dependencies: {
      postgres: dbOk ? 'UP' : 'DOWN',
      redis: redisOk ? 'UP' : 'DOWN',
    },
    timestamp: new Date().toISOString(),
  });
});

// Prometheus formatted metrics endpoint
systemRouter.get('/metrics', (_req: Request, res: Response) => {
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

  res.setHeader('Content-Type', 'text/plain; version=0.0.4');
  return res.send(metrics);
});

// Public dataset freshness & provenance status (feeds /status page and EOD badges)
systemRouter.get('/api/v1/status', async (_req: Request, res: Response) => {
  const statusFile = path.join(__dirname, '../../client/status.json');
  let fileStatus: Record<string, unknown> | null = null;
  try {
    if (fs.existsSync(statusFile)) {
      fileStatus = JSON.parse(fs.readFileSync(statusFile, 'utf-8')) as Record<string, unknown>;
    }
  } catch {
    fileStatus = null;
  }

  try {
    const dbRes = await pool.query<{
      dataset_key: string;
      source: string;
      as_of: string;
      last_updated: string;
      status: string;
      row_count: number;
    }>(`SELECT dataset_key, source, as_of::text, last_updated, status, row_count FROM dataset_freshness ORDER BY dataset_key`);

    if (dbRes.rows.length > 0) {
      const datasets: Record<string, unknown> = {
        ...((fileStatus?.datasets as Record<string, unknown>) || {}),
      };
      for (const row of dbRes.rows) {
        datasets[row.dataset_key] = {
          source: row.source,
          as_of: row.as_of,
          last_updated: row.last_updated,
          status: row.status,
          row_count: row.row_count,
        };
      }
      const allFresh = Object.values(datasets).every((d) => (d as { status?: string })?.status === 'FRESH');
      return res.json({
        generated_at: new Date().toISOString(),
        overall_status: allFresh ? 'FRESH' : 'DELAYED',
        datasets,
      });
    }
  } catch {
    // Fallback cleanly to static status.json when DB or dataset_freshness table is unavailable
  }

  return res.json(
    fileStatus || {
      generated_at: new Date().toISOString(),
      overall_status: 'FRESH',
      datasets: {},
    }
  );
});
