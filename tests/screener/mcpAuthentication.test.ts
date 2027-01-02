import {
  Client,
  StreamableHTTPClientTransport,
} from "@modelcontextprotocol/client";
import { once } from "node:events";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { cache } from "../../src/screener/cache/redis.js";
import { pool } from "../../src/screener/db/pool.js";
import { hashMcpToken } from "../../src/screener/domain/mcpPolicy.js";
import { createApp } from "../../src/screener/server/app.js";

const authPool: {
  query(
    sql: string,
    params: unknown[],
  ): Promise<{ rowCount: number | null; rows: unknown[] }>;
} = pool;
const watchQuery = () => vi.spyOn(authPool, "query");
let query: ReturnType<typeof watchQuery>;
const watchQuota = () => vi.spyOn(cache, "runQuotaScript");
let quota: ReturnType<typeof watchQuota>;
const principal = { id: 1, userId: 2, tier: "FREE" };

const token = "indis_mcp_" + "a".repeat(43);
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  query = watchQuery();
  quota = watchQuota().mockResolvedValue(0);
  server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  baseUrl = "http://127.0.0.1:" + (server.address() as AddressInfo).port;
});

afterAll(async () => {
  const closed = once(server, "close");
  server.close();
  await closed;
  query.mockRestore();
  quota.mockRestore();
});

function list(
  authorization?: string,
  body = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
) {
  return fetch(baseUrl + "/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(authorization ? { Authorization: authorization } : {}),
    },
    body,
  });
}

function registerScreenerMCPHTTPCases1() {
  it("rejects missing and unrelated credentials before parsing JSON or touching the database", async () => {
    for (const credential of [
      undefined,
      "Bearer session-token",
      "Bearer indis_mcp_short",
    ]) {
      const response = await list(credential, "{");
      expect(response.status).toBe(401);
      expect(response.headers.get("www-authenticate")).toContain("Bearer");
    }
    expect(query).not.toHaveBeenCalled();
    expect((await fetch(baseUrl + "/mcp")).status).toBe(401);
  });

  it("serves the catalog only while the hashed MCP token remains active", async () => {
    query
      .mockResolvedValueOnce({ rowCount: 1, rows: [principal] })
      .mockResolvedValueOnce({ rowCount: 0, rows: [] });
    const valid = await list("Bearer " + token);
    expect(valid.status).toBe(200);
    const catalog = (await valid.json()) as { result: { tools: unknown[] } };
    expect(catalog.result.tools).toHaveLength(11);
    expect(query).toHaveBeenLastCalledWith(
      expect.stringMatching(
        /revoked_at IS NULL\s+AND\s+t\.expires_at > NOW\(\)/,
      ),
      [hashMcpToken(token)],
    );
    expect((await list("Bearer " + token)).status).toBe(401);
  });

  it("negotiates the 2025 streamable HTTP handshake even when a client sends a method header", async () => {
    query.mockResolvedValueOnce({ rowCount: 1, rows: [principal] });
    const response = await fetch(baseUrl + "/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + token,
        "MCP-Protocol-Version": "2025-11-25",
        "Mcp-Method": "initialize",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "initialize",
        params: {
          protocolVersion: "2025-11-25",
          capabilities: {},
          clientInfo: { name: "legacy-client", version: "1.0.0" },
        },
      }),
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: { protocolVersion: "2025-11-25" },
    });
  });

  it("fails closed if the credential lookup is unavailable and rejects MCP keys on user routes", async () => {
    query.mockRejectedValueOnce(new Error("test lookup failure"));
    expect((await list("Bearer " + token)).status).toBe(503);
    const privateRoute = await fetch(baseUrl + "/api/v1/user/mcp-tokens", {
      headers: { Authorization: "Bearer " + token },
    });
    expect(privateRoute.status).toBe(403);
  });

  it("does not create an account when deployment signing is unavailable", async () => {
    query.mockClear();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("JWT_SECRET", "");
    try {
      const response = await fetch(baseUrl + "/api/v1/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: "mcp-signing-test@example.com",
          password: "fixture-password",
        }),
      });
      expect(response.status).toBe(500);
      expect(query).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
}

function registerScreenerMCPHTTPCases2() {
  it("serves modern stateless discovery, structured output and header validation to the SDK client", async () => {
    query.mockResolvedValue({ rowCount: 1, rows: [principal] });
    const client = new Client(
      { name: "screener-release-test", version: "1.0.0" },
      { versionNegotiation: { mode: "auto" } },
    );
    const methods: string[] = [];
    const transport = new StreamableHTTPClientTransport(
      new URL(baseUrl + "/mcp"),
      {
        requestInit: { headers: { Authorization: "Bearer " + token } },
        fetch: (input, init) => {
          const request = new Request(input, init);
          const method = request.headers.get("mcp-method");
          if (method) methods.push(method);
          return fetch(request);
        },
      },
    );
    try {
      await client.connect(transport);
      const catalog = await client.listTools();
      expect(catalog.tools).toHaveLength(11);
      expect(catalog.ttlMs).toBe(60_000);
      expect(catalog.cacheScope).toBe("private");
      const result = await client.callTool({
        name: "explain_metric_formula",
        arguments: { metric_key: "roce" },
      });
      expect(result.structuredContent).toMatchObject({
        ok: true,
        data: { metric_key: "roce" },
        provenance: {
          as_of_date: null,
          fiscal_basis: null,
          accounting_basis: null,
          is_provisional: null,
        },
      });
      expect(methods).toEqual(
        expect.arrayContaining(["server/discover", "tools/list", "tools/call"]),
      );
      const mismatch = await fetch(baseUrl + "/mcp", {
        method: "POST",
        headers: {
          Authorization: "Bearer " + token,
          Accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
          "MCP-Protocol-Version": "2026-07-28",
          "Mcp-Method": "tools/call",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 4,
          method: "tools/list",
          params: {
            _meta: {
              "io.modelcontextprotocol/protocolVersion": "2026-07-28",
              "io.modelcontextprotocol/clientInfo": {
                name: "screener-release-test",
                version: "1.0.0",
              },
              "io.modelcontextprotocol/clientCapabilities": {},
            },
          },
        }),
      });
      expect(mismatch.status).toBe(400);
      expect(await mismatch.json()).toMatchObject({ error: { code: -32020 } });
    } finally {
      await client.close();
      query.mockReset();
    }
  });

  it("throttles a token before opening the request body and fails closed when Redis is unavailable", async () => {
    query
      .mockResolvedValueOnce({ rowCount: 1, rows: [principal] })
      .mockResolvedValueOnce({ rowCount: 1, rows: [principal] });
    quota
      .mockResolvedValueOnce(12)
      .mockRejectedValueOnce(new Error("test Redis unavailable"));
    const limited = await list("Bearer " + token, "{");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("12");
    expect((await list("Bearer " + token)).status).toBe(503);
  });
}

describe("Screener MCP HTTP authentication", () => {
  registerScreenerMCPHTTPCases1();
  registerScreenerMCPHTTPCases2();
});
