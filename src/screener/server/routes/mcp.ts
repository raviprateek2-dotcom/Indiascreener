import { Router } from "express";
import {
  classifyInboundRequest,
  SUPPORTED_PROTOCOL_VERSIONS,
  isJsonContentType,
} from "@modelcontextprotocol/server";
import { MCP_TOOLS } from "./mcpToolCatalog.js";
import { createModernMcpRoute } from "./modernMcp.js";
import type { Request, Response } from "express";
import { executeMcpTool, errResult } from "../../application/researchTools.js";
import { admitMcpCompanies, takeMcpCall } from "../../cache/mcpRedis.js";
import type { McpPrincipal } from "../../domain/mcpPolicy.js";
import type { McpToolName } from "../../domain/mcpContracts.js";

export const mcpRouter = Router();
function records(value: unknown): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.flatMap(records);
  return value !== null && typeof value === "object"
    ? [value as Record<string, unknown>]
    : [];
}

async function meteredTool(
  name: McpToolName,
  args: Record<string, unknown>,
  principal: McpPrincipal,
) {
  try {
    const retry = await takeMcpCall(principal);
    if (retry)
      return errResult(
        name,
        "QUOTA_EXCEEDED",
        "MCP tool-call quota exceeded.",
        retry,
      );
    const result = await executeMcpTool(name, args);
    if (!result.ok) return result;
    const data = records(result.data)[0];
    const nested = [data?.matches, data?.results, data?.peers].flatMap(records);
    const symbols = [
      data?.symbol,
      data?.primary,
      ...nested.map((row) => row.symbol),
    ].filter(
      (value): value is string => typeof value === "string" && value.length > 0,
    );
    const companyRetry = await admitMcpCompanies(principal, symbols);
    return companyRetry
      ? errResult(
          name,
          "QUOTA_EXCEEDED",
          "MCP daily company allowance exceeded.",
          companyRetry,
        )
      : result;
  } catch {
    return errResult(
      name,
      "UPSTREAM_ERROR",
      "MCP data or quota storage is temporarily unavailable.",
    );
  }
}

const serveModernMcp = createModernMcpRoute(MCP_TOOLS, meteredTool);

mcpRouter.get("/", (req: Request, res: Response) => {
  if (
    req.accepts("text/event-stream") &&
    req.get("accept")?.includes("text/event-stream")
  ) {
    return res.set("Allow", "POST").status(405).end();
  }
  return res.json({
    protocol: "mcp",
    transport: "streamable-http-jsonrpc",
    server: { name: "indiscreener-mcp", version: "2.0.0" },
    tools: MCP_TOOLS.map((t) => t.name),
  });
});

mcpRouter.post("/", async (req: Request, res: Response) => {
  const body = (req.body || {}) as {
    id?: string | number | null;
    method?: string;
    params?: Record<string, any>;
  };
  const id = body.id ?? null;
  const method = body.method || "";
  const protocolVersionHeader = req.get("mcp-protocol-version");
  const mcpMethodHeader = req.get("mcp-method");
  const mcpNameHeader = req.get("mcp-name");
  const classification = classifyInboundRequest({
    httpMethod: req.method,
    body: req.body,
    ...(protocolVersionHeader !== undefined && { protocolVersionHeader }),
    ...(mcpMethodHeader !== undefined && { mcpMethodHeader }),
    ...(mcpNameHeader !== undefined && { mcpNameHeader }),
  });
  if (classification.kind !== "legacy")
    return serveModernMcp(req, res, req.body);
  if (!isJsonContentType(req.get("content-type") ?? null)) {
    return res.status(415).json({
      jsonrpc: "2.0",
      id,
      error: {
        code: -32600,
        message: "Content-Type must be application/json.",
      },
    });
  }

  const reply = (result: unknown) => res.json({ jsonrpc: "2.0", id, result });
  const replyError = (code: number, message: string) =>
    res.status(400).json({ jsonrpc: "2.0", id, error: { code, message } });

  if (method === "notifications/initialized") return res.status(202).end();
  if (method === "ping") return reply({});

  if (method === "initialize") {
    const requested = body.params?.protocolVersion;
    const protocolVersion =
      SUPPORTED_PROTOCOL_VERSIONS.find((version) => version === requested) ??
      SUPPORTED_PROTOCOL_VERSIONS[0];
    return reply({
      protocolVersion,
      capabilities: { tools: {} },
      serverInfo: { name: "indiscreener-mcp", version: "2.0.0" },
    });
  }

  if (method === "tools/list") {
    return reply({ tools: MCP_TOOLS });
  }

  if (method === "tools/call") {
    const toolName = String(body.params?.name || "") as McpToolName;
    const args = (body.params?.arguments || {}) as Record<string, any>;
    if (!MCP_TOOLS.some((t) => t.name === toolName)) {
      return replyError(-32601, `Unknown MCP tool: ${toolName}`);
    }
    const result = await meteredTool(
      toolName,
      args,
      res.locals.mcpPrincipal as McpPrincipal,
    );
    return reply({
      isError: !result.ok,
      content: [{ type: "text", text: JSON.stringify(result) }],
    });
  }

  return replyError(-32601, `Unsupported MCP method: ${method}`);
});
