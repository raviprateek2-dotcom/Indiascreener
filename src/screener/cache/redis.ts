import { Redis } from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

class CacheService {
  private client: Redis | null = null;
  private isConnected = false;
  private memRateMap = new Map<string, { count: number; resetAt: number }>();

  constructor() {
    try {
      this.client = new Redis(redisUrl, {
        maxRetriesPerRequest: 2,
        retryStrategy(times: number) {
          if (times > 3) return null;
          return Math.min(times * 100, 1000);
        },
      });

      this.client.on('connect', () => {
        this.isConnected = true;
      });

      this.client.on('error', (_err: Error) => {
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
    if (!this.isConnected || !this.client) return;
    try {
      const pattern = `*company*${symbolOrId}*`;
      let cursor = '0';
      do {
        const [nextCursor, keys] = await this.client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
        cursor = nextCursor;
        if (keys.length > 0) {
          await this.client.del(...keys);
        }
      } while (cursor !== '0');
    } catch {
      // Graceful fallback
    }
  }

  async runQuotaScript(script: string, keys: string[], args: (number | string)[]): Promise<unknown> {
    if (!this.isConnected || !this.client) throw new Error('Quota storage unavailable');
    return this.client.eval(script, keys.length, ...keys, ...args);
  }

  async checkRateLimit(
    key: string,
    maxRequests: number,
    windowSeconds: number,
  ): Promise<{ allowed: boolean; remaining: number; retryAfterSeconds: number }> {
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
      this.memRateMap.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
      return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: windowSeconds };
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
      return res === 'PONG';
    } catch {
      return false;
    }
  }
}

export const cache = new CacheService();
