import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { compileFormulaToSQL } from '../../formula/compiler.js';
import {
  HNI_COUNTER_GUIDANCE,
  SCREENER_4Q_PROFILES,
  calculatePositionSizing,
} from '../../domain/screener4q.js';

export const mcpRouter = Router();

const MCP_TOOLS = [
  {
    name: 'list_4q_profiles',
    description:
      'Return Indiscreener 4-question audience presets (2-3 questions per mode), sizing defaults, exit rules, and HNI counter-segment guidance.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'run_screener_formula',
    description:
      'Execute an AST-validated financial screening formula across ~4,972 NSE/BSE equities (e.g., "Market Capitalization > 5000 AND ROCE > 15").',
    inputSchema: {
      type: 'object',
      properties: {
        formula: { type: 'string', description: 'AST-valid screening formula' },
        limit: { type: 'number', description: 'Max rows to return (1-50, default 20)' },
      },
      required: ['formula'],
      additionalProperties: false,
    },
  },
  {
    name: 'calculate_position_sizing',
    description:
      'Compute bounded, non-advisory position sizing from portfolio value, risk %, stop-loss %, and max position cap %.',
    inputSchema: {
      type: 'object',
      properties: {
        portfolioValueInr: { type: 'number' },
        riskPct: { type: 'number' },
        stopLossPct: { type: 'number' },
        maxPositionPct: { type: 'number' },
        currentPrice: { type: 'number' },
        tranches: { type: 'number' },
      },
      required: ['portfolioValueInr', 'riskPct', 'stopLossPct', 'maxPositionPct'],
      additionalProperties: false,
    },
  },
];

mcpRouter.get('/', (_req: Request, res: Response) => {
  return res.json({
    protocol: 'mcp',
    transport: 'streamable-http-jsonrpc',
    server: { name: 'indiscreener-mcp', version: '1.0.0' },
    tools: MCP_TOOLS.map((t) => t.name),
  });
});

mcpRouter.post('/', async (req: Request, res: Response) => {
  const body = (req.body || {}) as { id?: string | number | null; method?: string; params?: Record<string, any> };
  const id = body.id ?? null;
  const method = body.method || '';

  const reply = (result: unknown) => res.json({ jsonrpc: '2.0', id, result });
  const replyError = (code: number, message: string) =>
    res.status(400).json({ jsonrpc: '2.0', id, error: { code, message } });

  if (method === 'initialize') {
    return reply({
      protocolVersion: '2024-11-05',
      capabilities: { tools: {} },
      serverInfo: { name: 'indiscreener-mcp', version: '1.0.0' },
    });
  }

  if (method === 'tools/list') {
    return reply({ tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = String(body.params?.name || '');
    const args = (body.params?.arguments || {}) as Record<string, any>;

    if (toolName === 'list_4q_profiles') {
      return reply({
        content: [
          {
            type: 'text',
            text: JSON.stringify({ profiles: SCREENER_4Q_PROFILES, counterSegment: HNI_COUNTER_GUIDANCE }),
          },
        ],
      });
    }

    if (toolName === 'calculate_position_sizing') {
      const sizing = calculatePositionSizing({
        portfolioValueInr: Number(args.portfolioValueInr),
        riskPct: Number(args.riskPct),
        stopLossPct: Number(args.stopLossPct),
        maxPositionPct: Number(args.maxPositionPct),
        currentPrice: args.currentPrice != null ? Number(args.currentPrice) : null,
        tranches: args.tranches != null ? Number(args.tranches) : 1,
      });
      return reply({ content: [{ type: 'text', text: JSON.stringify(sizing) }] });
    }

    if (toolName === 'run_screener_formula') {
      const formula = String(args.formula || '').trim();
      if (!formula) return replyError(-32602, 'Missing required argument: formula');
      const limit = Math.min(50, Math.max(1, Math.trunc(Number(args.limit) || 20)));
      try {
        const compiled = compileFormulaToSQL(formula, { limit, offset: 0, sortBy: 'market_cap', sortOrder: 'DESC' });
        const [dataRes, countRes] = await Promise.all([
          pool.query(compiled.sql, compiled.params),
          pool.query<{ total: string }>(compiled.countSql, compiled.params.slice(0, -2)),
        ]);
        return reply({
          content: [
            {
              type: 'text',
              text: JSON.stringify({
                total: parseInt(countRes.rows[0]?.total || '0', 10),
                results: dataRes.rows,
              }),
            },
          ],
        });
      } catch (err: any) {
        return replyError(-32602, err?.message || 'Invalid screener formula');
      }
    }

    return replyError(-32601, `Unknown MCP tool: ${toolName}`);
  }

  return replyError(-32601, `Unsupported MCP method: ${method}`);
});
