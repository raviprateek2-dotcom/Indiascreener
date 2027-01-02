import {
  createMcpHandler,
  ProtocolError,
  Server,
  type AuthInfo,
  type Tool,
} from "@modelcontextprotocol/server";
import { Ajv2020 } from "ajv/dist/2020.js";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { Request, Response } from "express";
import type { McpPrincipal } from "../../domain/mcpPolicy.js";
import type { McpToolName, McpToolResult } from "../../domain/mcpContracts.js";

export function createModernMcpRoute(
  tools: readonly (Tool & { name: McpToolName })[],
  execute: (
    name: McpToolName,
    args: Record<string, unknown>,
    principal: McpPrincipal,
  ) => Promise<McpToolResult<unknown>>,
) {
  const ajv = new Ajv2020({ strict: false });
  const schemas = new Map(
    tools.map((tool) => [tool.name, ajv.compile(tool.inputSchema)]),
  );
  const handler = createMcpHandler(
    ({ authInfo }) => {
      const server = new Server(
        { name: "indiscreener-mcp", version: "2.0.0" },
        {
          capabilities: { tools: {} },
          cacheHints: {
            "tools/list": { ttlMs: 60_000, cacheScope: "private" },
          },
        },
      );
      server.setRequestHandler("tools/list", async () => ({
        tools: [...tools],
      }));
      server.setRequestHandler("tools/call", async (request) => {
        const tool = tools.find((item) => item.name === request.params.name);
        if (!tool) throw new ProtocolError(-32602, "Unknown MCP tool.");
        const args = request.params.arguments ?? {};
        if (!schemas.get(tool.name)?.(args))
          throw new ProtocolError(
            -32602,
            "Arguments do not match the tool input schema.",
          );
        const principal = authInfo?.extra?.principal as
          | McpPrincipal
          | undefined;
        if (!principal)
          throw new ProtocolError(-32603, "Missing authenticated MCP context.");
        const result = await execute(tool.name, args, principal);
        return {
          isError: !result.ok,
          structuredContent: { ...result },
          content: [{ type: "text", text: JSON.stringify(result) }],
        };
      });
      return server;
    },
    { legacy: "reject" },
  );

  return async (
    req: Request & { auth?: AuthInfo },
    res: Response,
    parsedBody: unknown,
  ) => {
    const abort = new AbortController();
    const onClose = () => {
      if (!res.writableEnded) abort.abort();
    };
    res.once("close", onClose);
    try {
      const headers = new Headers();
      for (const [key, value] of Object.entries(req.headers)) {
        if (value !== undefined)
          headers.set(key, Array.isArray(value) ? value.join(", ") : value);
      }
      const request = new globalThis.Request(
        "https://indiscreener-api.vercel.app/mcp",
        {
          method: "POST",
          headers,
          signal: abort.signal,
        },
      );
      const result = await handler.fetch(request, {
        parsedBody,
        ...(req.auth ? { authInfo: req.auth } : {}),
      });
      res.status(result.status);
      result.headers.forEach((value, key) => res.setHeader(key, value));
      if (!result.body) {
        res.end();
        return;
      }
      await pipeline(Readable.fromWeb(result.body), res);
    } catch (error) {
      if (!res.destroyed) throw error;
    } finally {
      res.off("close", onClose);
    }
  };
}
