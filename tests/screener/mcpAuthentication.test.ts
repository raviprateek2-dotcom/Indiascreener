import { once } from 'node:events';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { hashMcpToken } from '../../src/screener/domain/mcpPolicy.js';
import { createApp } from '../../src/screener/server/app.js';

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../../src/screener/db/pool.js', () => ({ pool: { query } }));

const token = 'indis_mcp_' + 'a'.repeat(43);
let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});

afterAll(async () => {
  const closed = once(server, 'close');
  server.close();
  await closed;
});

function list(authorization?: string, body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' })) {
  return fetch(baseUrl + '/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}) },
    body,
  });
}

describe('Screener MCP HTTP authentication', () => {
  it('rejects missing and unrelated credentials before parsing JSON or touching the database', async () => {
    for (const credential of [undefined, 'Bearer session-token', 'Bearer indis_mcp_short']) {
      const response = await list(credential, '{');
      expect(response.status).toBe(401);
      expect(response.headers.get('www-authenticate')).toContain('Bearer');
    }
    expect(query).not.toHaveBeenCalled();
    expect((await fetch(baseUrl + '/mcp')).status).toBe(401);
  });

  it('serves the catalog only while the hashed MCP token remains active', async () => {
    query.mockResolvedValueOnce({ rowCount: 1 }).mockResolvedValueOnce({ rowCount: 0 });
    const valid = await list('Bearer ' + token);
    expect(valid.status).toBe(200);
    const catalog = await valid.json() as { result: { tools: unknown[] } };
    expect(catalog.result.tools).toHaveLength(11);
    expect(query).toHaveBeenLastCalledWith(expect.stringContaining('revoked_at IS NULL'), [hashMcpToken(token)]);
    expect((await list('Bearer ' + token)).status).toBe(401);
  });

  it('fails closed if the credential lookup is unavailable and rejects MCP keys on user routes', async () => {
    query.mockRejectedValueOnce(new Error('test lookup failure'));
    expect((await list('Bearer ' + token)).status).toBe(503);
    const privateRoute = await fetch(baseUrl + '/api/v1/user/mcp-tokens', { headers: { Authorization: 'Bearer ' + token } });
    expect(privateRoute.status).toBe(403);
  });
});
