import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';
import { takeMcpBurst } from '../cache/mcpRedis.js';
import { hashMcpToken, MCP_TOKEN_PREFIX, type McpPrincipal } from '../domain/mcpPolicy.js';

export async function requireMcpToken(req: Request, res: Response, next: NextFunction) {
  res.set('Cache-Control', 'no-store');
  const token = /^Bearer[ \t]+([a-z0-9_-]+)$/i.exec(req.get('authorization') ?? '')?.[1];
  const unauthorized = () => res
    .set('WWW-Authenticate', 'Bearer realm="indiscreener-mcp"')
    .status(401)
    .json({
      jsonrpc: '2.0', id: null,
      error: { code: -32001, message: 'A valid MCP bearer token is required.' },
    });

  if (!token?.startsWith(MCP_TOKEN_PREFIX) || token.length !== MCP_TOKEN_PREFIX.length + 43) {
    return unauthorized();
  }

  try {
    const { rows } = await pool.query<McpPrincipal>(
      'SELECT t.id, t.user_id AS "userId", u.tier FROM mcp_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = $1 AND t.revoked_at IS NULL',
      [hashMcpToken(token)],
    );
    const principal = rows[0];
    if (!principal) return unauthorized();
    const retry = await takeMcpBurst(principal);
    if (retry) {
      return res.set('Retry-After', String(retry)).status(429).json({
        jsonrpc: '2.0', id: null,
        error: { code: -32029, message: 'MCP burst limit exceeded.', data: { retry_after_seconds: retry } },
      });
    }
    res.locals.mcpPrincipal = principal;
    Object.assign(req, { auth: { token, clientId: String(principal.id), scopes: ['mcp:read'], extra: { principal } } });
  } catch {
    return res.status(503).json({
      jsonrpc: '2.0', id: null,
      error: { code: -32003, message: 'MCP authentication is temporarily unavailable.' },
    });
  }

  return next();
}
