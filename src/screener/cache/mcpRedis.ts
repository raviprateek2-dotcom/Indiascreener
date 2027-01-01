import { randomUUID } from "node:crypto";
import {
  MCP_BURST_LIMIT,
  MCP_BURST_SECONDS,
  mcpLimits,
  mcpPeriods,
} from "../domain/mcpPolicy.js";
import type { McpPrincipal } from "../domain/mcpPolicy.js";
import {
  indiaMarketClock,
  marketSessionStatus,
} from "../ingestion/marketCalendar.js";
import { cache } from "./redis.js";

const burstScript = `
local clock = redis.call('TIME')
local now = tonumber(clock[1]) * 1000 + math.floor(tonumber(clock[2]) / 1000)
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], '-inf', now - window)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return math.max(1, math.ceil((tonumber(oldest[2]) + window - now) / 1000))
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return 0
`;

const quotaScript = `
for i, key in ipairs(KEYS) do
  local cap = tonumber(ARGV[i])
  if cap > 0 and tonumber(redis.call('GET', key) or '0') >= cap then return i end
end
for i, key in ipairs(KEYS) do
  redis.call('INCR', key)
  redis.call('PEXPIREAT', key, ARGV[i + #KEYS])
end
return 0
`;

const uniqueCompaniesScript = `
local count = redis.call('SCARD', KEYS[1])
for i = 3, #ARGV do
  if redis.call('SISMEMBER', KEYS[1], ARGV[i]) == 0 then count = count + 1 end
end
if count > tonumber(ARGV[1]) then return 0 end
for i = 3, #ARGV do redis.call('SADD', KEYS[1], ARGV[i]) end
redis.call('PEXPIREAT', KEYS[1], ARGV[2])
return 1
`;

function keys(principal: McpPrincipal, now: number) {
  const periods = mcpPeriods(now);
  return {
    ...periods,
    burst: `mcp:rl:burst:${principal.id}:${MCP_BURST_SECONDS}`,
    daily: `mcp:quota:{user:${principal.userId}}:day:${periods.day}`,
    monthly: `mcp:quota:{user:${principal.userId}}:month:${periods.month}`,
    companies: `mcp:seen:symbols:${principal.id}:${periods.day}`,
  };
}

async function integer(
  script: string,
  keys: string[],
  args: (number | string)[],
): Promise<number> {
  const result = await cache.runQuotaScript(script, keys, args);
  if (
    typeof result !== "number" ||
    !Number.isSafeInteger(result) ||
    result < 0
  ) {
    throw new Error("Invalid MCP Redis response");
  }
  return result;
}

export async function takeMcpBurst(principal: McpPrincipal, now = Date.now()) {
  return integer(
    burstScript,
    [keys(principal, now).burst],
    [MCP_BURST_SECONDS * 1000, MCP_BURST_LIMIT, randomUUID()],
  );
}

export async function takeMcpCall(principal: McpPrincipal, now = Date.now()) {
  const k = keys(principal, now);
  const limits = mcpLimits(principal.tier);
  const exhausted = await integer(
    quotaScript,
    [k.daily, k.monthly],
    [limits.daily ?? 0, limits.monthly ?? 0, k.nextDay, k.nextMonth],
  );
  return exhausted === 0
    ? 0
    : Math.max(
        1,
        Math.ceil(((exhausted === 1 ? k.nextDay : k.nextMonth) - now) / 1000),
      );
}

export async function admitMcpCompanies(
  principal: McpPrincipal,
  symbols: string[],
  now = Date.now(),
) {
  if (!symbols.length) return 0;
  const k = keys(principal, now);
  const allowed = await integer(
    uniqueCompaniesScript,
    [k.companies],
    [mcpLimits(principal.tier).companies, k.nextDay, ...new Set(symbols)],
  );
  return allowed ? 0 : Math.max(1, Math.ceil((k.nextDay - now) / 1000));
}

export async function getMcpUsage(principal: McpPrincipal, now = Date.now()) {
  const k = keys(principal, now);
  const limits = mcpLimits(principal.tier);
  const values = await cache.runQuotaScript(
    `
    local burst = redis.call('ZCOUNT', KEYS[1], '(' .. ARGV[1], '+inf')
    return {burst, tonumber(redis.call('GET', KEYS[2]) or '0'),
      tonumber(redis.call('GET', KEYS[3]) or '0'), redis.call('SCARD', KEYS[4])}
  `,
    [k.burst, k.daily, k.monthly, k.companies],
    [now - MCP_BURST_SECONDS * 1000],
  );
  if (
    !Array.isArray(values) ||
    values.length !== 4 ||
    values.some((value) => !Number.isSafeInteger(value) || value < 0)
  ) {
    throw new Error("Invalid MCP usage response");
  }
  return {
    tier: limits.tier,
    burst: {
      used: values[0],
      limit: MCP_BURST_LIMIT,
      windowSeconds: MCP_BURST_SECONDS,
    },
    daily: {
      used: values[1],
      limit: limits.daily,
      resetsAt: new Date(k.nextDay).toISOString(),
    },
    monthly: {
      used: values[2],
      limit: limits.monthly,
      resetsAt: new Date(k.nextMonth).toISOString(),
    },
    companies: {
      used: values[3],
      limit: limits.companies,
      resetsAt: new Date(k.nextDay).toISOString(),
    },
  };
}

export function mcpCacheTtl(now = Date.now()) {
  const market = indiaMarketClock(new Date(now));
  const session = marketSessionStatus(market.date);
  return market.minutes >= 555 &&
    market.minutes < 930 &&
    session !== "NON_TRADING"
    ? 60
    : 900;
}
