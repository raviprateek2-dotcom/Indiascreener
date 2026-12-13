import { createHash } from 'node:crypto';

export const MCP_TOKEN_PREFIX = 'indis_mcp_';

export function hashMcpToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
