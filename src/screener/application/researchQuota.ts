import { cache } from "../cache/redis.js";

export function aiPlanLimits(tier: string | null | undefined) {
  const isPaid = tier === "PREMIUM" || tier === "PRO" || tier === "POWER";
  const envNum = (key: string, fallback: number) => {
    const configured = process.env[key]?.trim();
    if (!configured || !/^\d+$/.test(configured)) return fallback;
    const raw = Number(configured);
    return Number.isSafeInteger(raw) && raw >= 0 ? raw : fallback;
  };
  return isPaid
    ? {
        plan: "PAID" as const,
        isPaid: true,
        dailyLimit: envNum("AI_PAID_DAILY_LIMIT", 50),
        monthlyLimit: envNum("AI_PAID_MONTHLY_LIMIT", 500),
        premiumMonthlyLimit: envNum("AI_PAID_PREMIUM_MONTHLY_LIMIT", 100),
      }
    : {
        plan: "FREE" as const,
        isPaid: false,
        dailyLimit: envNum("AI_FREE_DAILY_LIMIT", 5),
        monthlyLimit: envNum("AI_FREE_MONTHLY_LIMIT", 50),
        premiumMonthlyLimit: 0,
      };
}

// All keys are within the same per-user Redis hash slot. A reservation carries
// the exact counters and premium bit, so a replay cannot refund another request.
// Keep the request marker beyond the monthly counter reset to survive late replies.
export const chargeScript = [
  "if redis.call('EXISTS', KEYS[4]) == 1 then return -2 end",
  "local dayUsed = tonumber(redis.call('GET', KEYS[1]) or '0')",
  "local monthUsed = tonumber(redis.call('GET', KEYS[2]) or '0')",
  "local premUsed = tonumber(redis.call('GET', KEYS[3]) or '0')",
  "for _, n in ipairs({dayUsed, monthUsed, premUsed}) do if not n or n < 0 or n % 1 ~= 0 then return -5 end end",
  "if not dayUsed or not monthUsed or not premUsed then return -5 end",
  "if dayUsed >= tonumber(ARGV[1]) then return -1 end",
  "if monthUsed >= tonumber(ARGV[2]) then return -3 end",
  "local isPrem = ARGV[4] == '1'",
  "if isPrem and premUsed >= tonumber(ARGV[3]) then return -4 end",
  "dayUsed = redis.call('INCR', KEYS[1])",
  "redis.call('PEXPIREAT', KEYS[1], ARGV[5])",
  "monthUsed = redis.call('INCR', KEYS[2])",
  "redis.call('PEXPIREAT', KEYS[2], ARGV[6])",
  "if isPrem then",
  "  premUsed = redis.call('INCR', KEYS[3])",
  "  redis.call('PEXPIREAT', KEYS[3], ARGV[6])",
  "end",
  "redis.call('HSET', KEYS[4], 'state', 'RESERVED', 'day', KEYS[1], 'month', KEYS[2], 'premiumMonth', KEYS[3], 'premium', ARGV[4])",
  "redis.call('PEXPIREAT', KEYS[4], tonumber(ARGV[6]) + 86400000)",
  "return { dayUsed, monthUsed, premUsed }",
].join("\n");

export const refundScript = [
  "if redis.call('TYPE', KEYS[4]).ok ~= 'hash' then return -1 end",
  "local r = redis.call('HMGET', KEYS[4], 'state', 'day', 'month', 'premiumMonth', 'premium')",
  "if r[2] ~= KEYS[1] or r[3] ~= KEYS[2] or r[4] ~= KEYS[3] or r[5] ~= ARGV[1] then return -1 end",
  "local d = tonumber(redis.call('GET', KEYS[1]) or '0')",
  "local m = tonumber(redis.call('GET', KEYS[2]) or '0')",
  "local p = tonumber(redis.call('GET', KEYS[3]) or '0')",
  "if not d or not m or not p or d < 0 or m < 0 or p < 0 or d % 1 ~= 0 or m % 1 ~= 0 or p % 1 ~= 0 then return -1 end",
  "if r[1] == 'REFUNDED' then return { d, m, p } end",
  "if r[1] ~= 'RESERVED' then return -1 end",
  "if d > 0 then d = redis.call('DECR', KEYS[1]) end",
  "if m > 0 then m = redis.call('DECR', KEYS[2]) end",
  "if ARGV[1] == '1' and p > 0 then p = redis.call('DECR', KEYS[3]) end",
  "redis.call('HSET', KEYS[4], 'state', 'REFUNDED')",
  "return { d, m, p }",
].join("\n");

export const readUsageScript =
  "return { tonumber(redis.call('GET', KEYS[1]) or '0'), tonumber(redis.call('GET', KEYS[2]) or '0'), tonumber(redis.call('GET', KEYS[3]) or '0') }";

export type UsageCounters = [number, number, number];
export function parseUsageCounters(value: unknown): UsageCounters | null {
  if (
    !Array.isArray(value) ||
    value.length !== 3 ||
    !value.every(
      (v) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0,
    )
  )
    return null;
  return [value[0], value[1], value[2]];
}

export async function releaseResearchReservation(
  keys: string[],
  premium: boolean,
): Promise<{
  status: "CONFIRMED" | "UNCONFIRMED";
  counters: UsageCounters | null;
}> {
  // A lost acknowledgement may still have applied the refund. Replay the same
  // reservation once; the Lua CAS prevents double-decrementing any counter.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = parseUsageCounters(
        await cache.runQuotaScript(refundScript, keys, [premium ? "1" : "0"]),
      );
      if (result) return { status: "CONFIRMED", counters: result };
      // An unknown/mismatched reservation is not a confirmed refund.
      return { status: "UNCONFIRMED", counters: null };
    } catch {
      // A transient Redis response failure must not be presented as a refund.
    }
  }
  return { status: "UNCONFIRMED", counters: null };
}
