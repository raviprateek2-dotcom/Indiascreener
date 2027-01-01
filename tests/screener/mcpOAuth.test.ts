import { once } from "node:events";
import type { AddressInfo } from "node:net";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, expect, it, vi } from "vitest";
import { cache } from "../../src/screener/cache/redis.js";
import { pool } from "../../src/screener/db/pool.js";
import { createApp } from "../../src/screener/server/app.js";

const issuer = "https://indiscreener-test.authkit.app";
const resource = "https://indiscreener-preview.example.com/mcp";
const jwks = issuer + "/oauth2/jwks";
const subject = "user_example";
const claims = {
  sid: "consent_fixture",
  client_id: "https://client.example.com/metadata.json",
  scope: "mcp:read",
};
const testPool: {
  query(sql: string, params: unknown[]): Promise<{ rows: unknown[] }>;
} = pool;
const browserFetch = globalThis.fetch;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function withPreview(run: (url: string) => Promise<void>) {
  const server = createApp().listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    await run("http://127.0.0.1:" + (server.address() as AddressInfo).port);
  } finally {
    const closed = once(server, "close");
    server.close();
    await closed;
  }
}

function configure(environment: string) {
  vi.stubEnv("VERCEL_ENV", environment);
  vi.stubEnv("MCP_OAUTH_ENABLED", "1");
  vi.stubEnv("MCP_WORKOS_ISSUER", issuer);
  vi.stubEnv("MCP_OAUTH_RESOURCE", resource);
  vi.stubEnv("MCP_OAUTH_LINKS", JSON.stringify({ [subject]: 42 }));
}

function call(url: string, token: string) {
  return browserFetch(url + "/mcp", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
  });
}

it("publishes resource and issuer discovery in Preview and hides both in Production", async () => {
  configure("preview");
  const path = "/.well-known/oauth-protected-resource/mcp";
  vi.stubGlobal(
    "fetch",
    vi.fn(async () =>
      Response.json({
        issuer,
        jwks_uri: jwks,
        authorization_endpoint: issuer + "/oauth2/authorize",
        token_endpoint: issuer + "/oauth2/token",
        code_challenge_methods_supported: ["S256"],
        client_id_metadata_document_supported: true,
      }),
    ),
  );
  await withPreview(async (url) => {
    expect(await (await browserFetch(url + path)).json()).toMatchObject({
      resource,
      authorization_servers: [issuer],
      scopes_supported: ["mcp:read"],
    });
    const challenge = await browserFetch(url + "/mcp");
    expect(challenge.status).toBe(401);
    expect(challenge.headers.get("www-authenticate")).toContain(
      'resource_metadata="https://indiscreener-preview.example.com' + path,
    );
    expect(
      await (
        await browserFetch(url + "/.well-known/oauth-authorization-server")
      ).json(),
    ).toMatchObject({
      issuer,
      jwks_uri: jwks,
      client_id_metadata_document_supported: true,
    });
  });
  configure("production");
  await withPreview(async (url) => {
    expect((await browserFetch(url + path)).status).toBe(404);
    expect(
      (await browserFetch(url + "/.well-known/oauth-authorization-server"))
        .status,
    ).toBe(404);
  });
});

it("accepts a signed scoped token only for its configured MCP audience and explicitly linked account", async () => {
  configure("preview");
  const { privateKey, publicKey } = await generateKeyPair("RS256", {
    extractable: true,
  });
  const key = { ...(await exportJWK(publicKey)), alg: "RS256", kid: "fixture" };
  const fetchKeys = vi.fn(async (url: string | URL | Request) => {
    expect(String(url)).toBe(jwks);
    return Response.json({ keys: [key] });
  });
  vi.stubGlobal("fetch", fetchKeys);
  const query = vi
    .spyOn(testPool, "query")
    .mockImplementation(async (sql, params) => {
      if (String(sql).includes("FROM mcp_oauth_links")) return { rows: [] };
      if (params[0] === 42) return { rows: [{ id: 42, tier: "FREE" }] };
      return { rows: [] };
    });
  const quota = vi.spyOn(cache, "runQuotaScript").mockResolvedValue(0);
  function signed(
    options: {
      audience?: string;
      tokenIssuer?: string;
      user?: string;
      scope?: string;
      expires?: string;
      agent?: boolean;
    } = {},
  ) {
    return new SignJWT({
      ...claims,
      scope: options.scope ?? claims.scope,
      ...(options.agent ? { sub_profile: "ai_agent" } : {}),
    })
      .setProtectedHeader({ alg: "RS256", kid: "fixture" })
      .setIssuedAt()
      .setExpirationTime(options.expires ?? "5 minutes")
      .setSubject(options.user ?? subject)
      .setIssuer(options.tokenIssuer ?? issuer)
      .setAudience(options.audience ?? resource)
      .sign(privateKey);
  }
  await withPreview(async (url) => {
    for (const options of [
      { audience: "https://other.example.com/mcp" },
      { tokenIssuer: "https://other.authkit.app" },
      { user: "user_unlinked" },
      { expires: "-1 minute" },
      { agent: true },
    ]) {
      expect((await call(url, await signed(options))).status).toBe(401);
    }
    const denied = await call(url, await signed({ scope: "profile" }));
    expect(denied.status).toBe(403);
    expect(denied.headers.get("www-authenticate")).toContain(
      "insufficient_scope",
    );
    expect(query).not.toHaveBeenCalled();
    const token = await signed();
    const accepted = await call(url, token);
    expect(accepted.status).toBe(200);
    const catalog = (await accepted.json()) as { result: { tools: unknown[] } };
    expect(catalog.result.tools).toHaveLength(11);
    expect(query).toHaveBeenCalledWith(
      "SELECT id, tier FROM users WHERE id = $1",
      [42],
    );
    expect(fetchKeys).toHaveBeenCalledTimes(1);
    expect(quota.mock.calls[0]?.[1][0]).toMatch(
      /^mcp:rl:burst:oauth:[a-f0-9]{64}:/,
    );
    const privateResponse = await browserFetch(
      url + "/api/v1/user/export-data",
      { headers: { Authorization: "Bearer " + token } },
    );
    expect(privateResponse.status).toBe(401);
    query.mockResolvedValueOnce({ rows: [] });
    expect((await call(url, token)).status).toBe(401);
  });
});

it("enables production OAuth only with MCP_OAUTH_PRODUCTION_ENABLED=1 and resolves DB-linked accounts", async () => {
  configure("production");
  vi.stubEnv("MCP_OAUTH_PRODUCTION_ENABLED", "1");
  vi.stubEnv("MCP_OAUTH_LINKS", "");
  const { privateKey, publicKey } = await generateKeyPair("RS256", {
    extractable: true,
  });
  const key = {
    ...(await exportJWK(publicKey)),
    alg: "RS256",
    kid: "prod-fixture",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL | Request) => {
      if (String(url) === jwks) return Response.json({ keys: [key] });
      return Response.json({
        issuer,
        jwks_uri: jwks,
        authorization_endpoint: issuer + "/oauth2/authorize",
        token_endpoint: issuer + "/oauth2/token",
        code_challenge_methods_supported: ["S256"],
        client_id_metadata_document_supported: true,
      });
    }),
  );
  const query = vi
    .spyOn(testPool, "query")
    .mockResolvedValue({ rows: [{ id: 99, tier: "PRO" }] });
  vi.spyOn(cache, "runQuotaScript").mockResolvedValue(0);

  const token = await new SignJWT({ ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "prod-fixture" })
    .setIssuedAt()
    .setExpirationTime("5 minutes")
    .setSubject("user_prodLinked")
    .setIssuer(issuer)
    .setAudience(resource)
    .sign(privateKey);

  await withPreview(async (url) => {
    expect(
      (await browserFetch(url + "/.well-known/oauth-protected-resource/mcp"))
        .status,
    ).toBe(200);
    const accepted = await call(url, token);
    expect(accepted.status).toBe(200);
    expect(query).toHaveBeenCalledWith(
      expect.stringContaining("FROM mcp_oauth_links l"),
      [issuer, "user_prodLinked"],
    );
  });
});
