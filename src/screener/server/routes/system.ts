import { Router } from 'express';
import type { Request, Response } from 'express';
import { checkDatabaseHealth } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';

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
  `.trim();

  res.setHeader('Content-Type', 'text/plain; version=0.0.4');
  return res.send(metrics);
});
