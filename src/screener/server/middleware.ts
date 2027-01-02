import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { pool } from "../db/pool.js";
import { cache } from "../cache/redis.js";
import { MCP_TOKEN_PREFIX } from "../domain/mcpPolicy.js";

let cachedDevJwtSecret: string | null = null;

export function getJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET;
  if (envSecret && envSecret.trim().length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "FATAL: JWT_SECRET environment variable (min 16 chars) must be set in production.",
    );
  }
  if (!cachedDevJwtSecret) {
    cachedDevJwtSecret = crypto.randomBytes(32).toString("hex");
  }
  return cachedDevJwtSecret;
}

export interface AuthenticatedUser {
  id: number;
  email: string;
  tier: "FREE" | "PREMIUM";
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authMethod?: "session" | "apiKey";
      correlationId?: string;
    }
  }
}

// 1. Correlation ID Middleware
export function correlationIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const id =
    (req.headers["x-request-id"] as string) ||
    `req_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
  req.correlationId = id;
  res.setHeader("x-request-id", id);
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

export function logStructuredJson(
  level: "info" | "warn" | "error",
  event: string,
  data: Record<string, unknown>,
) {
  if (process.env.VITEST) return;
  const line = JSON.stringify({
    level,
    event,
    timestamp: new Date().toISOString(),
    ...data,
  });
  if (level === "error") {
    console.error(line);
  } else {
    console.log(line);
  }
}

export function observabilityMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    httpTelemetry.requestsTotal++;
    httpTelemetry.durationMsSum += durationMs;
    if (res.statusCode >= 500) {
      httpTelemetry.errorsTotal++;
    }
    logStructuredJson(
      res.statusCode >= 500 ? "error" : "info",
      "http_request",
      {
        correlationId: req.correlationId || "unknown",
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: res.statusCode,
        durationMs: Number(durationMs.toFixed(2)),
      },
    );
  });
  next();
}

// 2. SEBI Compliance Header
export function sebiComplianceMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader(
    "x-sebi-disclaimer",
    "Non-advisory educational platform under SEBI regulations",
  );
  next();
}

// 2b. HTTP Security Headers Middleware
export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "geolocation=(), microphone=(), camera=()",
  );
  next();
}

// 3. JWT & API-Key Authentication Middleware
export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const apiKeyHeader =
    typeof req.headers["x-api-key"] === "string"
      ? req.headers["x-api-key"].trim()
      : "";
  const authHeader = req.headers.authorization;
  const mcpBearer = /^Bearer[ \t]+(\S+)/i.exec(authHeader ?? "")?.[1];
  if (
    mcpBearer?.startsWith(MCP_TOKEN_PREFIX) ||
    apiKeyHeader.startsWith(MCP_TOKEN_PREFIX)
  ) {
    res.status(403).json({ error: "MCP tokens can only access /mcp." });
    return;
  }
  const bearerToken =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.split(" ")[1]?.trim() || ""
      : "";
  const candidateApiKey =
    apiKeyHeader || (bearerToken.startsWith("indis_live_") ? bearerToken : "");

  if (candidateApiKey.startsWith("indis_live_")) {
    try {
      const keyHash = crypto
        .createHash("sha256")
        .update(candidateApiKey)
        .digest("hex");
      const res = await pool.query<{
        id: number;
        email: string;
        tier: "FREE" | "PREMIUM";
        key_id: number;
      }>(
        `SELECT u.id, u.email, u.tier, k.id AS key_id
         FROM user_api_keys k
         JOIN users u ON u.id = k.user_id
         WHERE k.key_hash = $1
         LIMIT 1`,
        [keyHash],
      );
      if (res.rows.length > 0) {
        const row = res.rows[0]!;
        req.user = { id: row.id, email: row.email, tier: row.tier };
        req.authMethod = "apiKey";
        pool
          .query(
            `UPDATE user_api_keys SET last_used_at = NOW() WHERE id = $1`,
            [row.key_id],
          )
          .catch(() => {});
        return next();
      }
    } catch {
      // Table may not exist yet or DB unavailable; continue unauthenticated
    }
  }

  if (!bearerToken) {
    return next();
  }

  try {
    const decoded = jwt.verify(bearerToken, getJwtSecret()) as jwt.JwtPayload &
      AuthenticatedUser;
    if (decoded.jti && (await cache.isTokenRevoked(decoded.jti))) {
      return next();
    }
    if (
      typeof decoded.iat === "number" &&
      (await cache.isUserRevokedBefore(decoded.id, decoded.iat))
    ) {
      return next();
    }
    // A signed JWT proves issuance, not current account existence or entitlement.
    // Read the authoritative row on every authenticated request; deleting an
    // account or changing tier must invalidate the stale token's claims.
    if (!Number.isSafeInteger(decoded.id) || decoded.id <= 0) return next();
    const current = await pool.query<AuthenticatedUser>(
      "SELECT id,email,tier FROM users WHERE id=$1",
      [decoded.id],
    );
    const account = current.rows[0];
    if (!account) return next();
    req.user = account;
    req.authMethod = "session";
  } catch {
    // Invalid, expired, or unverifiable token — proceed unauthenticated (fail closed)
  }
  next();
}

// 4. RBAC Tier Guard (e.g. Free vs Premium)
export function requireTier(minTier: "PREMIUM") {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res
        .status(401)
        .json({ error: "Authentication required for this feature." });
      return;
    }
    if (minTier === "PREMIUM" && req.user.tier !== "PREMIUM") {
      res.status(403).json({
        error:
          "Premium subscription required. Upgrade to unlock unlimited exports and real-time alerts.",
        currentTier: req.user.tier,
      });
      return;
    }
    next();
  };
}

// 5. Bounded In-Memory Token Bucket Rate Limiter (per-instance, with expired-entry eviction)
const MAX_RATE_LIMIT_ENTRIES = 10000;

function pruneRateLimitMap(
  map: Map<string, { count: number; resetAt: number }>,
  now: number,
) {
  for (const [key, entry] of map.entries()) {
    if (now > entry.resetAt) {
      map.delete(key);
    }
  }
  while (map.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

export function rateLimiter(maxPerMinute = 120) {
  const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    const entry = rateLimitMap.get(ip);

    if (!entry || now > entry.resetAt) {
      if (rateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES) {
        pruneRateLimitMap(rateLimitMap, now);
      }
      rateLimitMap.set(ip, { count: 1, resetAt: now + 60000 });
      next();
      return;
    }

    if (entry.count >= maxPerMinute) {
      res.status(429).json({
        error: "Too many requests. Please throttle your queries.",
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
  metadata: Record<string, unknown> = {},
) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, resource_type, resource_id, ip_address, metadata)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [
        userId,
        action,
        resourceType,
        resourceId,
        req.ip || "127.0.0.1",
        JSON.stringify(metadata),
      ],
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[Audit Log Error]:", msg);
  }
}
