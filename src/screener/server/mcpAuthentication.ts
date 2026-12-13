import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';
import { hashMcpToken, MCP_TOKEN_PREFIX } from '../domain/mcpPolicy.js';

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
    const { rowCount } = await pool.query(
      'SELECT 1 FROM mcp_tokens WHERE token_hash = $1 AND revoked_at IS NULL',
      [hashMcpToken(token)],
    );
    if (rowCount !== 1) return unauthorized();
  } catch {
    return res.status(503).json({
      jsonrpc: '2.0', id: null,
      error: { code: -32003, message: 'MCP authentication is temporarily unavailable.' },
    });
  }

  return next();
}
