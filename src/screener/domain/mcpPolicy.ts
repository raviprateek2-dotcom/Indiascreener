import { createHash } from "node:crypto";

export const MCP_TOKEN_PREFIX = "indis_mcp_";
export const MCP_BURST_LIMIT = 20;
export const MCP_BURST_SECONDS = 60;

export function hashMcpToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function mcpLimits(tier: string) {
  switch (tier) {
    case "POWER":
      return { tier: "POWER", daily: null, monthly: 10_000, companies: 500 };
    case "PRO":
    case "PREMIUM":
      return { tier: "PRO", daily: null, monthly: 1500, companies: 150 };
    case "STARTER":
      return { tier: "STARTER", daily: 50, monthly: null, companies: 15 };
    default:
      return { tier: "FREE", daily: 50, monthly: null, companies: 15 };
  }
}

export function mcpPeriods(now: number) {
  const offset = 330 * 60_000;
  const india = new Date(now + offset);
  const iso = india.toISOString();
  const year = india.getUTCFullYear();
  const month = india.getUTCMonth();
  const day = india.getUTCDate();
  const nextDay = Date.UTC(year, month, day + 1) - offset;
  const nextMonth = Date.UTC(year, month + 1, 1) - offset;
  return { day: iso.slice(0, 10), month: iso.slice(0, 7), nextDay, nextMonth };
}

export interface McpPrincipal {
  id: number | string;
  userId: number;
  tier: string;
}
