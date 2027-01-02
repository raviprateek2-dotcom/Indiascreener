import { Redis } from "ioredis";
import dotenv from "dotenv";

dotenv.config();

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

const MAX_LOCAL_SECURITY_ENTRIES = 10_000;

const storeCodeScript = `
local existing = redis.call('GET', KEYS[1])
if existing then
  local ok, data = pcall(cjson.decode, existing)
  if ok and data.lastSentAt and (tonumber(ARGV[3]) - tonumber(data.lastSentAt)) < tonumber(ARGV[4]) then
    return 'COOLDOWN'
  end
end
redis.call('SET', KEYS[1], ARGV[1], 'PX', tonumber(ARGV[2]))
return 'OK'
`;

const verifyCodeScript = `
local raw = redis.call('GET', KEYS[1])
if not raw then return 'EXPIRED' end
local ok, data = pcall(cjson.decode, raw)
if not ok or not data.codeHash then
  redis.call('DEL', KEYS[1])
  return 'EXPIRED'
end
local attempts = tonumber(data.attempts or 0)
local maxAttempts = tonumber(ARGV[2])
if attempts >= maxAttempts then
  if ARGV[3] ~= 'account-email' then redis.call('DEL', KEYS[1]) end
  return 'TOO_MANY_ATTEMPTS'
end
if data.codeHash == ARGV[1] then
  redis.call('DEL', KEYS[1])
  return 'VALID'
end
data.attempts = attempts + 1
local pttl = redis.call('PTTL', KEYS[1])
if pttl > 0 then
  redis.call('SET', KEYS[1], cjson.encode(data), 'PX', pttl)
else
  redis.call('DEL', KEYS[1])
  return 'EXPIRED'
end
return 'INVALID'
`;

function pruneExpiringMap<K, V extends { expiresAtMs: number }>(
  map: Map<K, V>,
  now: number,
) {
  for (const [k, v] of map.entries()) {
    if (now >= v.expiresAtMs) map.delete(k);
  }
  while (map.size >= MAX_LOCAL_SECURITY_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest === undefined) break;
    map.delete(oldest);
  }
}

export function companyCacheKeys(symbolOrId: string | number): string[] {
  const sym = String(symbolOrId).trim().toUpperCase();
  if (!sym) return [];
  return [
    `company:reported-cash-flow:${sym}:consolidated`,
    `company:reported-cash-flow:${sym}:standalone`,
    `company:ownership-v2:${sym}:consolidated`,
    `company:ownership-v2:${sym}:standalone`,
    `company:ratios-v3:${sym}:consolidated`,
    `company:ratios-v3:${sym}:standalone`,
    `live_quote:v1:${sym}`,
    `live_quote:v2:${sym}`,
    `case_study:v1:${sym}`,
    `case_study:v2:${sym}`,
    `case-study:v3:${sym}`,
    `mcp:evidence-v2:snapshot:${sym}`,
  ];
}

class CacheService {
  private client: Redis | null = null;
  private isConnected = false;
  private memRateMap = new Map<string, { count: number; resetAt: number }>();
  private memRevokedJti = new Map<string, { expiresAtMs: number }>();
  private memUserRevokedBefore = new Map<
    number,
    { revokedBeforeSec: number; expiresAtMs: number }
  >();
  private memVerificationCodes = new Map<
    string,
    {
      codeHash: string;
      expiresAtMs: number;
      attempts: number;
      lastSentAt: number;
    }
  >();

  constructor() {
    try {
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        retryStrategy(times: number) {
          if (times > 3) return null;
          return Math.min(times * 100, 1000);
        },
      });

      this.client.on("connect", () => {
        this.isConnected = true;
      });

      this.client.on("error", (_err: Error) => {
        this.isConnected = false;
      });
    } catch {
      this.isConnected = false;
    }
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isConnected || !this.client) return null;
    try {
      const data = await this.client.get(key);
      if (!data) return null;
      return JSON.parse(data) as T;
    } catch {
      return null;
    }
  }

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    if (!this.isConnected || !this.client) return;
    try {
      await this.client.setex(key, ttlSeconds, JSON.stringify(value));
    } catch {
      // Graceful fallback
    }
  }

  async invalidateCompany(symbolOrId: string | number): Promise<void> {
    await this.invalidateCompanies([symbolOrId]);
  }

  async invalidateCompanies(
    symbols: Array<string | number>,
    options: { required?: boolean } = {},
  ): Promise<void> {
    const keys = [...new Set(symbols.flatMap(companyCacheKeys))];
    if (!keys.length) return;
    if (!this.isConnected || !this.client) {
      console.warn("[screener cache] Company invalidation unavailable", {
        keys: keys.length,
      });
      if (options.required)
        throw new Error("Company cache invalidation unavailable");
      return;
    }
    try {
      // Fixed-size commands keep the workload proportional to changed symbols,
      // never to Redis keyspace cardinality or substring matching.
      for (let offset = 0; offset < keys.length; offset += 500) {
        await this.client.del(...keys.slice(offset, offset + 500));
      }
    } catch {
      console.warn(
        "[screener cache] Company invalidation incomplete; affected entries expire by TTL",
        { keys: keys.length },
      );
      if (options.required)
        throw new Error("Company cache invalidation incomplete");
    }
  }

  async runQuotaScript(
    script: string,
    keys: string[],
    args: (number | string)[],
  ): Promise<unknown> {
    if (!this.isConnected || !this.client)
      throw new Error("Quota storage unavailable");
    return this.client.eval(script, keys.length, ...keys, ...args);
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<{
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  }> {
    if (this.isConnected && this.client) {
      try {
        const count = await this.client.incr(key);
        if (count === 1) {
          await this.client.expire(key, windowSeconds);
        }
        const ttl = await this.client.ttl(key);
        const retryAfterSeconds = ttl > 0 ? ttl : windowSeconds;
        return {
          allowed: count <= maxRequests,
          remaining: Math.max(0, maxRequests - count),
          retryAfterSeconds,
        };
      } catch {
        // Fall through to in-memory limiter
      }
    }

    const now = Date.now();
    const cur = this.memRateMap.get(key);
    if (!cur || now >= cur.resetAt) {
      this.memRateMap.set(key, {
        count: 1,
        resetAt: now + windowSeconds * 1000,
      });
      return {
        allowed: true,
        remaining: maxRequests - 1,
        retryAfterSeconds: windowSeconds,
      };
    }
    cur.count += 1;
    return {
      allowed: cur.count <= maxRequests,
      remaining: Math.max(0, maxRequests - cur.count),
      retryAfterSeconds: Math.max(1, Math.ceil((cur.resetAt - now) / 1000)),
    };
  }

  async checkHealth(): Promise<boolean> {
    if (!this.isConnected || !this.client) return false;
    try {
      const res = await this.client.ping();
      return res === "PONG";
    } catch {
      return false;
    }
  }

  async revokeToken(jti: string, ttlSeconds: number): Promise<boolean> {
    if (!jti) return false;
    const ttl = Math.max(1, Math.min(Math.ceil(ttlSeconds), 30 * 86_400));
    const now = Date.now();
    if (this.memRevokedJti.size >= MAX_LOCAL_SECURITY_ENTRIES) {
      pruneExpiringMap(this.memRevokedJti, now);
    }
    this.memRevokedJti.set(jti, { expiresAtMs: now + ttl * 1000 });
    if (this.isConnected && this.client) {
      try {
        await this.client.setex(`auth:revoked:jti:${jti}`, ttl, "1");
        return true;
      } catch {
        return process.env.NODE_ENV !== "production";
      }
    }
    return process.env.NODE_ENV !== "production";
  }

  async isTokenRevoked(jti: string): Promise<boolean> {
    if (!jti) return false;
    const now = Date.now();
    const local = this.memRevokedJti.get(jti);
    if (local) {
      if (now < local.expiresAtMs) return true;
      this.memRevokedJti.delete(jti);
    }
    if (this.isConnected && this.client) {
      const exists = await this.client.exists(`auth:revoked:jti:${jti}`);
      return exists === 1;
    }
    if (process.env.NODE_ENV === "production") {
      throw new Error("Revocation store unavailable");
    }
    return false;
  }

  async revokeUserTokensBefore(
    userId: number,
    revokedBeforeSec: number,
    ttlSeconds = 7 * 86_400,
  ): Promise<boolean> {
    const ttl = Math.max(1, Math.min(Math.ceil(ttlSeconds), 30 * 86_400));
    const now = Date.now();
    if (this.memUserRevokedBefore.size >= MAX_LOCAL_SECURITY_ENTRIES) {
      pruneExpiringMap(this.memUserRevokedBefore, now);
    }
    this.memUserRevokedBefore.set(userId, {
      revokedBeforeSec,
      expiresAtMs: now + ttl * 1000,
    });
    if (this.isConnected && this.client) {
      try {
        await this.client.setex(
          `auth:revoked:user:${userId}`,
          ttl,
          String(revokedBeforeSec),
        );
        return true;
      } catch {
        return process.env.NODE_ENV !== "production";
      }
    }
    return process.env.NODE_ENV !== "production";
  }

  async isUserRevokedBefore(userId: number, iatSec: number): Promise<boolean> {
    const now = Date.now();
    const local = this.memUserRevokedBefore.get(userId);
    if (local) {
      if (now < local.expiresAtMs) {
        if (iatSec <= local.revokedBeforeSec) return true;
      } else {
        this.memUserRevokedBefore.delete(userId);
      }
    }
    if (this.isConnected && this.client) {
      const raw = await this.client.get(`auth:revoked:user:${userId}`);
      if (!raw) return false;
      const cutoff = Number(raw);
      return Number.isFinite(cutoff) && iatSec <= cutoff;
    }
    if (process.env.NODE_ENV === "production") {
      throw new Error("Revocation store unavailable");
    }
    return false;
  }

  async storeVerificationCode(
    namespace: "account-email" | "reset",
    targetHash: string,
    codeHash: string,
    ttlSeconds: number,
    cooldownMs = 45_000,
  ): Promise<"OK" | "COOLDOWN" | "UNAVAILABLE"> {
    const key = `auth:${namespace}:${targetHash}`;
    const now = Date.now();
    const ttlMs = Math.max(1000, Math.ceil(ttlSeconds * 1000));
    if (this.isConnected && this.client) {
      try {
        const payload = JSON.stringify({
          codeHash,
          attempts: 0,
          lastSentAt: now,
        });
        const result = await this.client.eval(
          storeCodeScript,
          1,
          key,
          payload,
          ttlMs,
          now,
          cooldownMs,
        );
        return result === "COOLDOWN" ? "COOLDOWN" : "OK";
      } catch {
        if (process.env.NODE_ENV === "production") return "UNAVAILABLE";
      }
    } else if (process.env.NODE_ENV === "production") {
      return "UNAVAILABLE";
    }

    const existing = this.memVerificationCodes.get(key);
    if (
      existing &&
      now < existing.expiresAtMs &&
      now - existing.lastSentAt < cooldownMs
    ) {
      return "COOLDOWN";
    }
    if (this.memVerificationCodes.size >= MAX_LOCAL_SECURITY_ENTRIES) {
      pruneExpiringMap(this.memVerificationCodes, now);
    }
    this.memVerificationCodes.set(key, {
      codeHash,
      expiresAtMs: now + ttlMs,
      attempts: 0,
      lastSentAt: now,
    });
    return "OK";
  }

  async verifyAndConsumeCode(
    namespace: "account-email" | "reset",
    targetHash: string,
    candidateCodeHash: string,
    maxAttempts = 5,
  ): Promise<
    "VALID" | "INVALID" | "EXPIRED" | "TOO_MANY_ATTEMPTS" | "UNAVAILABLE"
  > {
    const key = `auth:${namespace}:${targetHash}`;
    if (this.isConnected && this.client) {
      try {
        const result = await this.client.eval(
          verifyCodeScript,
          1,
          key,
          candidateCodeHash,
          maxAttempts,
          namespace,
        );
        if (
          result === "VALID" ||
          result === "INVALID" ||
          result === "EXPIRED" ||
          result === "TOO_MANY_ATTEMPTS"
        ) {
          return result;
        }
        return "EXPIRED";
      } catch {
        if (process.env.NODE_ENV === "production") return "UNAVAILABLE";
      }
    } else if (process.env.NODE_ENV === "production") {
      return "UNAVAILABLE";
    }

    const now = Date.now();
    const entry = this.memVerificationCodes.get(key);
    if (!entry || now >= entry.expiresAtMs) {
      this.memVerificationCodes.delete(key);
      return "EXPIRED";
    }
    if (entry.attempts >= maxAttempts) {
      if (namespace !== "account-email") this.memVerificationCodes.delete(key);
      return "TOO_MANY_ATTEMPTS";
    }
    if (entry.codeHash === candidateCodeHash) {
      this.memVerificationCodes.delete(key);
      return "VALID";
    }
    entry.attempts += 1;
    return "INVALID";
  }

  async deleteVerificationCode(
    namespace: "account-email" | "reset",
    targetHash: string,
    required = false,
  ): Promise<void> {
    const key = `auth:${namespace}:${targetHash}`;
    this.memVerificationCodes.delete(key);
    if (required && (!this.isConnected || !this.client))
      throw new Error("Verification storage unavailable");
    if (this.isConnected && this.client) {
      try {
        await this.client.del(key);
      } catch {
        if (required)
          throw new Error("Verification storage cleanup incomplete");
      }
    }
  }

  async deleteByPrefix(prefix: string, required = false): Promise<void> {
    if (!this.isConnected || !this.client) {
      if (required) throw new Error("Account cache cleanup unavailable");
      return;
    }
    let cursor = "0";
    do {
      const [nextCursor, keys] = await this.client.scan(
        cursor,
        "MATCH",
        `${prefix}*`,
        "COUNT",
        100,
      );
      cursor = nextCursor;
      if (keys.length > 0) {
        await this.client.del(...keys);
      }
    } while (cursor !== "0");
  }
}

export const cache = new CacheService();
