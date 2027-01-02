import type { NextFunction, Request, Response } from "express";
import { pool } from "../db/pool.js";
import { takeMcpBurst } from "../cache/mcpRedis.js";
import {
  hashMcpToken,
  MCP_TOKEN_PREFIX,
  type McpPrincipal,
} from "../domain/mcpPolicy.js";
import type { PreviewMcpOAuth } from "./mcpOAuth.js";

async function manualPrincipal(token: string) {
  const { rows } = await pool.query<McpPrincipal>(
    'SELECT t.id, t.user_id AS "userId", u.tier FROM mcp_tokens t JOIN users u ON u.id = t.user_id WHERE t.token_hash = $1 AND t.revoked_at IS NULL AND t.expires_at > NOW()',
    [hashMcpToken(token)],
  );
  return rows[0];
}

export function requireMcpToken(oauth: PreviewMcpOAuth) {
  return async (req: Request, res: Response, next: NextFunction) => {
    res.set("Cache-Control", "no-store");
    const token = /^Bearer[ \t]+([a-z0-9_.-]+)$/i.exec(
      req.get("authorization") ?? "",
    )?.[1];
    const challenge =
      'Bearer realm="indiscreener-mcp"' +
      (oauth ? `, resource_metadata="${oauth.metadataUrl}"` : "");
    const unauthorized = () =>
      res
        .set("WWW-Authenticate", challenge)
        .status(401)
        .json({
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32001,
            message: "A valid MCP bearer token is required.",
          },
        });

    if (!token || token.length > 8192) return unauthorized();

    try {
      let principal: McpPrincipal | undefined;
      let clientId: string;
      if (token.startsWith(MCP_TOKEN_PREFIX)) {
        if (
          token.length !== MCP_TOKEN_PREFIX.length + 43 ||
          !/^[a-z0-9_-]+$/i.test(token)
        )
          return unauthorized();
        principal = await manualPrincipal(token);
        if (!principal) return unauthorized();
        clientId = String(principal.id);
      } else if (oauth && token.split(".").length === 3) {
        const result = await oauth.authenticate(token);
        if (result.state === "insufficient_scope") {
          return res
            .set(
              "WWW-Authenticate",
              challenge + ', error="insufficient_scope", scope="mcp:read"',
            )
            .status(403)
            .json({
              jsonrpc: "2.0",
              id: null,
              error: {
                code: -32001,
                message: "The mcp:read scope is required.",
              },
            });
        }
        if (result.state !== "accepted") return unauthorized();
        principal = result.principal;
        clientId = result.clientId;
      } else {
        return unauthorized();
      }

      const retry = await takeMcpBurst(principal);
      if (retry) {
        return res
          .set("Retry-After", String(retry))
          .status(429)
          .json({
            jsonrpc: "2.0",
            id: null,
            error: {
              code: -32029,
              message: "MCP burst limit exceeded.",
              data: { retry_after_seconds: retry },
            },
          });
      }
      res.locals.mcpPrincipal = principal;
      Object.assign(req, {
        auth: { token, clientId, scopes: ["mcp:read"], extra: { principal } },
      });
    } catch {
      return res.status(503).json({
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32003,
          message: "MCP authentication is temporarily unavailable.",
        },
      });
    }

    return next();
  };
}
