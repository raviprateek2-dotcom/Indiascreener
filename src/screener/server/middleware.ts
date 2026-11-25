import type { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { pool } from '../db/pool.js';

let cachedDevJwtSecret: string | null = null;

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('FATAL: JWT_SECRET environment variable (min 16 chars) must be set in production.');
  }
  if (!cachedDevJwtSecret) {
    cachedDevJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return cachedDevJwtSecret;
}

export interface AuthenticatedUser {
  id: number;
  email: string;
  tier: 'FREE' | 'PREMIUM';
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      correlationId?: string;
    }
  }
}

// 1. Correlation ID Middleware
export function correlationIdMiddleware(req: Request, res: Response, next: NextFunction) {
  const id = (req.headers['x-request-id'] as string) || `req_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  req.correlationId = id;
  res.setHeader('x-request-id', id);
  next();
}

// 1b. Structured JSON Logging & Prometheus Request Metrics
const httpTelemetry = {
  requestsTotal: 0,
  errorsTotal: 0,
  durationMsSum: 0,
};

export function getHttpTelemetry() {
  return { ...httpTelemetry };
}

export function logStructuredJson(level: 'info' | 'warn' | 'error', event: string, data: Record<string, unknown>) {
  if (process.env.VITEST) return;
  const line = JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...data,
  });
  if (level === 'error') {
    console.error(line);
  } else {
    console.log(line);
  }
}

export function observabilityMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    httpTelemetry.requestsTotal++;
    httpTelemetry.durationMsSum += durationMs;
    if (res.statusCode >= 500) {
      httpTelemetry.errorsTotal++;
    }
    logStructuredJson(res.statusCode >= 500 ? 'error' : 'info', 'http_request', {
      correlationId: req.correlationId || 'unknown',
      method: req.method,
      path: req.originalUrl || req.path,
      statusCode: res.statusCode,
      durationMs: Number(durationMs.toFixed(2)),
    });
  });
  next();
}

// 2. SEBI Compliance Header
export function sebiComplianceMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('x-sebi-disclaimer', 'Non-advisory educational platform under SEBI regulations');
  next();
}

// 2b. HTTP Security Headers Middleware
export function securityHeadersMiddleware(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  next();
}

// 3. JWT Authentication Middleware
export function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next();
  }
  const token = authHeader.split(' ')[1];
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, getJwtSecret()) as unknown as AuthenticatedUser;
    req.user = decoded;
  } catch {
    // Invalid token, proceed unauthenticated
  }
  next();
}

// 4. RBAC Tier Guard (e.g. Free vs Premium)
export function requireTier(minTier: 'PREMIUM') {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required for this feature.' });
      return;
    }
    if (minTier === 'PREMIUM' && req.user.tier !== 'PREMIUM') {
      res.status(403).json({
        error: 'Premium subscription required. Upgrade to unlock unlimited exports and real-time alerts.',
        currentTier: req.user.tier,
      });
      return;
    }
    next();
  };
}

// 5. Bounded In-Memory Token Bucket Rate Limiter (with expired-entry eviction)
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
const MAX_RATE_LIMIT_ENTRIES = 10000;

function pruneRateLimitMap(now: number) {
  for (const [key, entry] of rateLimitMap.entries()) {
    if (now > entry.resetAt) {
      rateLimitMap.delete(key);
    }
  }
  // If still above cap after pruning expired entries, evict oldest entries
  while (rateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = rateLimitMap.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitMap.delete(oldestKey);
  }
}

export function rateLimiter(maxPerMinute = 120) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const entry = rateLimitMap.get(ip);

    if (!entry || now > entry.resetAt) {
      if (rateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES) {
        pruneRateLimitMap(now);
      }
      rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 });
      next();
      return;
    }

    if (entry.count >= maxPerMinute) {
      res.status(429).json({
        error: 'Too many requests. Please throttle your queries.',
        retryAfterSeconds: Math.ceil((entry.resetAt - now) / 1000),
      });
      return;
    }

    entry.count++;
    next();
  };
}

// 6. Audit Logger helper
export async function logAuditEvent(
  userId: number | null,
  action: string,
  resourceType: string,
  resourceId: string,
  req: Request,
  metadata: Record<string, unknown> = {}
) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [userId, action, resourceType, resourceId, req.ip || '127.0.0.1', JSON.stringify(metadata)]
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error('[Audit Log Error]:', msg);
  }
}
