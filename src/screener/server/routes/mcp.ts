import { Router } from 'express';
import type { Request, Response } from 'express';
import { pool } from '../../db/pool.js';
import { cache } from '../../cache/redis.js';
import { compileFormulaToSQL } from '../../formula/compiler.js';
import { METRIC_WHITELIST } from '../../formula/metrics.js';
import { evaluateScreenerRowSafety } from '../../domain/screener4q.js';
import {
  sanitizeFilingText,
  type ExchangeCode,
  type FiscalBasis,
  type McpToolError,
  type McpToolName,
  type McpToolResult,
  type McpToolSuccess,
  type McpToolWarning,
  type MetricUnit,
  type ProvenanceMeta,
} from '../../domain/mcpContracts.js';

export const mcpRouter = Router();

const MCP_TOOLS: Array<{
  name: McpToolName;
  description: string;
  inputSchema: Record<string, unknown>;
}> = [
  {
    name: 'resolve_company',
    description: 'Resolve fuzzy name, NSE/BSE symbol, or ISIN (limit <= 5) to canonical company metadata.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Company name, NSE/BSE ticker, or ISIN' },
        limit: { type: 'number', description: 'Max matches (1-5, default 5)' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_company_snapshot',
    description: 'Return core valuation, profitability, leverage, and price snapshot for a symbol.',
    inputSchema: {
      type: 'object',
      properties: { symbol: { type: 'string' } },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'run_stock_screener',
    description: 'Run allow-listed filter criteria or AST formula with sort and pagination (limit <= 25).',
    inputSchema: {
      type: 'object',
      properties: {
        filters: {
          type: 'array',
          description: 'Array of { metric, op, value } or string conditions',
          items: {
            type: 'object',
            properties: {
              metric: { type: 'string' },
              op: { type: 'string', enum: ['>', '<', '>=', '<=', '='] },
              value: { type: ['number', 'string'] },
            },
            required: ['metric', 'op', 'value'],
          },
        },
        formula: { type: 'string', description: 'Optional AST formula string' },
        sort_by: { type: 'string', description: 'Sort column (market_cap, pe_ratio, roce, roe, current_price)' },
        limit: { type: 'number', description: 'Row cap (1-25, default 20)' },
        offset: { type: 'number', description: 'Pagination offset (>= 0)' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'get_financial_statements',
    description: 'Return normalized P&L, Balance Sheet, or Cash Flow series (years <= 10).',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        statement: { type: 'string', enum: ['pl', 'bs', 'cf', 'all'] },
        period: { type: 'string', enum: ['annual', 'quarterly'] },
        years: { type: 'number', description: 'Max years/periods (1-10, default 5)' },
        consolidated: { type: 'boolean', description: 'True for consolidated, false for standalone' },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_ratio_trends',
    description: 'Return historical efficiency, margin, leverage, and return ratios (years <= 10).',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        years: { type: 'number', description: 'Max years (1-10, default 5)' },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_shareholding_pattern',
    description: 'Return quarterly promoter, FII, DII, public, and pledged holding trends (quarters <= 8).',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        quarters: { type: 'number', description: 'Max quarters (1-8, default 8)' },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'compare_peers',
    description: 'Return side-by-side peer comparison across valuation, growth, margins, and balance-sheet strength (limit <= 6).',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        peer_symbols: { type: 'array', items: { type: 'string' } },
        limit: { type: 'number', description: 'Max peers (1-6, default 4)' },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_corporate_actions',
    description: 'Return dividends, splits, bonus issues, rights, and buybacks (years <= 5).',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        years: { type: 'number', description: 'Lookback years (1-5, default 5)' },
      },
      required: ['symbol'],
      additionalProperties: false,
    },
  },
  {
    name: 'search_filings_and_concalls',
    description: 'Search sanitized filing/announcement records (limit <= 5) with prompt-injection sanitization.',
    inputSchema: {
      type: 'object',
      properties: {
        symbol: { type: 'string' },
        query: { type: 'string' },
        limit: { type: 'number', description: 'Max items (1-5, default 5)' },
      },
      required: ['symbol', 'query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_market_pulse',
    description: 'Return market/sector breadth, valuation context, and FII/DII flow summary.',
    inputSchema: {
      type: 'object',
      properties: {
        segment: { type: 'string', description: 'Optional sector name filter' },
      },
      additionalProperties: false,
    },
  },
  {
    name: 'explain_metric_formula',
    description: 'Return exact deterministic formula and accounting definition for a metric key.',
    inputSchema: {
      type: 'object',
      properties: {
        metric_key: { type: 'string' },
      },
      required: ['metric_key'],
      additionalProperties: false,
    },
  },
];

function makeProvenance(overrides: Partial<ProvenanceMeta> = {}): ProvenanceMeta {
  return {
    as_of_date: overrides.as_of_date || new Date().toISOString().slice(0, 10),
    fiscal_basis: overrides.fiscal_basis || ('TTM' as FiscalBasis),
    unit: overrides.unit || ('RATIO' as MetricUnit),
    exchange: overrides.exchange || ('BOTH' as ExchangeCode),
    source: overrides.source || 'NSE/BSE Filings & Normalized Screener DB',
    ...(overrides.is_provisional !== undefined ? { is_provisional: overrides.is_provisional } : {}),
  };
}

function okResult<T>(
  tool: McpToolName,
  data: T,
  provenance: ProvenanceMeta,
  warnings?: McpToolWarning[],
): McpToolSuccess<T> {
  return {
    ok: true,
    tool,
    data,
    provenance,
    ...(warnings && warnings.length > 0 ? { warnings } : {}),
  };
}

function errResult(
  tool: McpToolName,
  error_code: McpToolError['error_code'],
  message: string,
  retry_after_seconds?: number,
): McpToolError {
  return {
    ok: false,
    tool,
    error_code,
    message,
    ...(retry_after_seconds !== undefined ? { retry_after_seconds } : {}),
  };
}

function clampCap(raw: unknown, defVal: number, maxVal: number, warnings: McpToolWarning[], label: string): number {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return defVal;
  if (n > maxVal) {
    warnings.push({ code: 'ROW_CAP_APPLIED', message: `${label} capped at ${maxVal} (requested ${n}).` });
    return maxVal;
  }
  return n;
}

const METRIC_DEFINITIONS: Record<string, { formula: string; definition: string; unit: MetricUnit }> = {
  pe_ratio: {
    formula: 'current_price / ttm_eps',
    definition: 'Trailing 12-month Price-to-Earnings ratio; null/N/M when TTM EPS <= 0.',
    unit: 'RATIO',
  },
  price_to_book: {
    formula: 'market_cap / (equity_capital + reserves)',
    definition: 'Market Capitalization divided by latest reported Shareholders Equity.',
    unit: 'RATIO',
  },
  roe: {
    formula: '(ttm_net_profit / average_shareholders_equity) * 100',
    definition: 'Return on Equity (%) measuring profit generated per rupee of net worth.',
    unit: 'PERCENT',
  },
  roce: {
    formula: '(ebit / (total_debt + shareholders_equity)) * 100',
    definition: 'Return on Capital Employed (%); marked n/m for banks and NBFCs.',
    unit: 'PERCENT',
  },
  debt_to_equity: {
    formula: 'total_debt / (equity_capital + reserves)',
    definition: 'Total borrowings divided by net worth; marked n/m for lenders.',
    unit: 'RATIO',
  },
  opm_percent: {
    formula: '(operating_profit / sales) * 100',
    definition: 'Operating Profit Margin as a percentage of net sales.',
    unit: 'PERCENT',
  },
  dividend_yield: {
    formula: '(annual_dps / current_price) * 100',
    definition: 'Trailing annual dividend per share as a percentage of current EOD price.',
    unit: 'PERCENT',
  },
};

export async function executeMcpTool(
  toolName: McpToolName,
  args: Record<string, any>,
): Promise<McpToolResult<unknown>> {
  const warnings: McpToolWarning[] = [];

  switch (toolName) {
    case 'resolve_company': {
      const q = String(args.query || '').trim();
      if (!q) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: query');
      const limit = clampCap(args.limit, 5, 5, warnings, 'limit');
      const like = `%${q}%`;
      const res = await pool.query(
        `SELECT symbol, name, isin, bse_code, nse_symbol, sector, industry, as_of::text
         FROM companies
         WHERE symbol ILIKE $1 OR name ILIKE $1 OR isin ILIKE $1 OR bse_code = $2 OR nse_symbol ILIKE $1
         ORDER BY CASE WHEN UPPER(symbol) = UPPER($2) THEN 0 ELSE 1 END, market_cap DESC NULLS LAST
         LIMIT $3`,
        [like, q, limit],
      );
      if (res.rows.length === 0) return errResult(toolName, 'NOT_FOUND', `No companies matched '${q}'.`);
      return okResult(toolName, { matches: res.rows }, makeProvenance({ unit: 'COUNT' }), warnings);
    }

    case 'get_company_snapshot': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const cacheKey = `mcp:snapshot:${sym}`;
      const cached = await cache.get<McpToolSuccess<unknown>>(cacheKey);
      if (cached) return cached;

      const res = await pool.query(
        `SELECT c.symbol, c.name, c.isin, c.bse_code, c.nse_symbol, c.sector, c.industry,
                c.current_price, c.high_52w, c.low_52w, c.market_cap, c.as_of::text, c.data_source,
                mv.pe_ratio, mv.price_to_book, mv.roe, mv.roce, mv.debt_to_equity, mv.opm_percent, mv.dividend_yield
         FROM companies c
         LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
         WHERE c.symbol = $1
         LIMIT 1`,
        [sym],
      );
      const row = res.rows[0];
      if (!row) return errResult(toolName, 'NOT_FOUND', `Company '${sym}' not found.`);

      const safety = evaluateScreenerRowSafety(row);
      if (safety.isNegativeOrNullPe) {
        warnings.push({ code: 'NULL_METRIC_HANDLED', message: 'P/E is N/M due to negative or unavailable TTM earnings.' });
      }
      if (safety.isLender) {
        warnings.push({ code: 'LENDER_METRIC_NOTE', message: 'ROCE and Debt/Equity are non-meaningful for banks/NBFCs.' });
      }
      const exchange: ExchangeCode = row.nse_symbol && row.bse_code ? 'BOTH' : row.bse_code ? 'BSE' : 'NSE';
      const out = okResult(
        toolName,
        { ...row, pe_display: safety.peDisplay, roce_display: safety.roceDisplay },
        makeProvenance({ as_of_date: String(row.as_of || new Date().toISOString().slice(0, 10)), exchange, unit: 'INR' }),
        warnings,
      );
      await cache.set(cacheKey, out, 180);
      return out;
    }

    case 'run_stock_screener': {
      const limit = clampCap(args.limit, 20, 25, warnings, 'limit');
      const offset = Math.max(0, Math.trunc(Number(args.offset) || 0));
      let formula = String(args.formula || '').trim();
      if (!formula && Array.isArray(args.filters) && args.filters.length > 0) {
        const parts: string[] = [];
        for (const f of args.filters) {
          const metric = String(f?.metric || '').trim();
          const op = String(f?.op || '').trim();
          if (!metric || !['>', '<', '>=', '<=', '='].includes(op)) {
            return errResult(toolName, 'INVALID_INPUT', `Invalid filter entry: ${JSON.stringify(f)}`);
          }
          const val = typeof f.value === 'string' ? `"${f.value.replace(/"/g, '')}"` : Number(f.value);
          parts.push(`${metric} ${op} ${val}`);
        }
        formula = parts.join(' AND ');
      }
      if (!formula) {
        formula = 'Market Capitalization > 5000 AND Return on capital employed > 15';
      }
      const allowedSorts = new Set(['market_cap', 'pe_ratio', 'roce', 'roe', 'current_price']);
      const sortBy = allowedSorts.has(String(args.sort_by || '')) ? String(args.sort_by) : 'market_cap';
      try {
        const compiled = compileFormulaToSQL(formula, { limit, offset, sortBy, sortOrder: 'DESC' });
        const [dataRes, countRes] = await Promise.all([
          pool.query(compiled.sql, compiled.params),
          pool.query<{ total: string }>(compiled.countSql, compiled.params.slice(0, -2)),
        ]);
        const rows = dataRes.rows.map((r: any) => {
          const safety = evaluateScreenerRowSafety(r);
          return { ...r, pe_display: safety.peDisplay, roce_display: safety.roceDisplay };
        });
        return okResult(
          toolName,
          { total: parseInt(countRes.rows[0]?.total || '0', 10), limit, offset, results: rows },
          makeProvenance({ unit: 'COUNT' }),
          warnings,
        );
      } catch (err: any) {
        return errResult(toolName, 'INVALID_INPUT', err?.message || 'Invalid screener formula');
      }
    }

    case 'get_financial_statements': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const years = clampCap(args.years, 5, 10, warnings, 'years');
      const period = args.period === 'quarterly' ? 'quarterly' : 'annual';
      const reporting = args.consolidated === false ? 'standalone' : 'consolidated';
      const stmt = String(args.statement || 'all').toLowerCase();

      const colsByType: Record<string, string> = {
        pl: 'period_end::text, period_name, fiscal_year, sales, expenses, operating_profit, opm_percent, other_income, interest, depreciation, profit_before_tax, tax_amount, net_profit, eps, source',
        bs: 'period_end::text, period_name, fiscal_year, equity_capital, reserves, borrowings, other_liabilities, total_liabilities, fixed_assets, investments, other_assets, total_assets, source',
        cf: 'period_end::text, period_name, fiscal_year, cf_operating, cf_investing, cf_financing, cf_net, source',
        all: 'period_end::text, period_name, fiscal_year, sales, operating_profit, opm_percent, net_profit, eps, equity_capital, reserves, borrowings, total_assets, cf_operating, cf_net, source',
      };
      const selectCols = colsByType[stmt] || colsByType.all;
      const res = await pool.query(
        `SELECT ${selectCols}
         FROM financial_statements fs
         JOIN companies c ON c.id = fs.company_id
         WHERE c.symbol = $1 AND fs.statement_type = $2 AND fs.reporting_type = $3
         ORDER BY fs.period_end DESC
         LIMIT $4`,
        [sym, period, reporting, years],
      );
      if (res.rows.length === 0) {
        return errResult(toolName, 'NOT_FOUND', `No ${period} ${reporting} statements found for '${sym}'.`);
      }
      return okResult(
        toolName,
        { symbol: sym, period, reporting, statements: res.rows },
        makeProvenance({
          as_of_date: String(res.rows[0]?.period_end || new Date().toISOString().slice(0, 10)),
          fiscal_basis: period === 'quarterly' ? 'QTR' : 'FY',
          unit: 'INR_CR',
          is_provisional: period === 'quarterly',
        }),
        warnings,
      );
    }

    case 'get_ratio_trends': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const years = clampCap(args.years, 5, 10, warnings, 'years');
      const res = await pool.query(
        `SELECT fs.period_end::text, fs.period_name, fs.opm_percent,
                CASE WHEN (fs.equity_capital + fs.reserves) > 0
                  THEN ROUND((fs.net_profit / (fs.equity_capital + fs.reserves)) * 100, 2)
                  ELSE NULL END AS roe_percent,
                CASE WHEN (fs.equity_capital + fs.reserves) > 0
                  THEN ROUND(fs.borrowings / (fs.equity_capital + fs.reserves), 2)
                  ELSE NULL END AS debt_to_equity,
                CASE WHEN fs.net_profit > 0
                  THEN ROUND(fs.cf_operating / fs.net_profit, 2)
                  ELSE NULL END AS cfo_to_pat
         FROM financial_statements fs
         JOIN companies c ON c.id = fs.company_id
         WHERE c.symbol = $1 AND fs.statement_type = 'annual'
         ORDER BY fs.period_end DESC
         LIMIT $2`,
        [sym, years],
      );
      if (res.rows.length === 0) return errResult(toolName, 'NOT_FOUND', `No annual ratio history found for '${sym}'.`);
      return okResult(
        toolName,
        { symbol: sym, ratios: res.rows },
        makeProvenance({ as_of_date: String(res.rows[0]?.period_end), fiscal_basis: 'FY', unit: 'PERCENT' }),
        warnings,
      );
    }

    case 'get_shareholding_pattern': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const quarters = clampCap(args.quarters, 8, 8, warnings, 'quarters');
      const res = await pool.query(
        `SELECT sp.quarter_end::text, sp.quarter_name, sp.promoter_holding, sp.promoter_pledged,
                sp.fii_holding, sp.dii_holding, sp.government_holding, sp.public_holding, sp.num_shareholders
         FROM shareholding_patterns sp
         JOIN companies c ON c.id = sp.company_id
         WHERE c.symbol = $1
         ORDER BY sp.quarter_end DESC
         LIMIT $2`,
        [sym, quarters],
      );
      if (res.rows.length === 0) return errResult(toolName, 'NOT_FOUND', `No shareholding pattern found for '${sym}'.`);
      return okResult(
        toolName,
        { symbol: sym, quarters: res.rows },
        makeProvenance({ as_of_date: String(res.rows[0]?.quarter_end), fiscal_basis: 'QTR', unit: 'PERCENT' }),
        warnings,
      );
    }

    case 'compare_peers': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const limit = clampCap(args.limit, 4, 6, warnings, 'limit');
      const explicitPeers = Array.isArray(args.peer_symbols)
        ? args.peer_symbols.map((s: unknown) => String(s || '').trim().toUpperCase()).filter(Boolean).slice(0, limit)
        : [];
      let rows: any[] = [];
      if (explicitPeers.length > 0) {
        const allSyms = Array.from(new Set([sym, ...explicitPeers])).slice(0, limit);
        const r = await pool.query(
          `SELECT symbol, name, sector, current_price, market_cap, pe_ratio, price_to_book, roe, roce, debt_to_equity, opm_percent
           FROM mv_company_ttm_ratios WHERE symbol = ANY($1::text[]) ORDER BY market_cap DESC NULLS LAST`,
          [allSyms],
        );
        rows = r.rows;
      } else {
        const base = await pool.query<{ sector: string }>(`SELECT sector FROM companies WHERE symbol = $1 LIMIT 1`, [sym]);
        if (base.rows.length === 0) return errResult(toolName, 'NOT_FOUND', `Company '${sym}' not found.`);
        const r = await pool.query(
          `SELECT symbol, name, sector, current_price, market_cap, pe_ratio, price_to_book, roe, roce, debt_to_equity, opm_percent
           FROM mv_company_ttm_ratios
           WHERE sector = $1
           ORDER BY CASE WHEN symbol = $2 THEN 0 ELSE 1 END, market_cap DESC NULLS LAST
           LIMIT $3`,
          [base.rows[0]!.sector, sym, limit],
        );
        rows = r.rows;
      }
      return okResult(toolName, { primary: sym, peers: rows }, makeProvenance({ unit: 'RATIO' }), warnings);
    }

    case 'get_corporate_actions': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      if (!sym) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: symbol');
      const years = clampCap(args.years, 5, 5, warnings, 'years');
      const res = await pool.query(
        `SELECT ca.action_type, ca.ex_date::text, ca.record_date::text, ca.adjustment_factor, ca.description
         FROM corporate_actions ca
         JOIN companies c ON c.id = ca.company_id
         WHERE c.symbol = $1 AND ca.ex_date >= CURRENT_DATE - ($2::int * INTERVAL '1 year')
         ORDER BY ca.ex_date DESC
         LIMIT 50`,
        [sym, years],
      );
      return okResult(
        toolName,
        { symbol: sym, years, actions: res.rows },
        makeProvenance({ unit: 'COUNT' }),
        warnings,
      );
    }

    case 'search_filings_and_concalls': {
      const sym = String(args.symbol || '').trim().toUpperCase();
      const q = String(args.query || '').trim();
      if (!sym || !q) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameters: symbol and query');
      const limit = clampCap(args.limit, 5, 5, warnings, 'limit');
      const res = await pool.query(
        `SELECT df.category, df.title, df.date::text, df.url
         FROM documents_and_filings df
         JOIN companies c ON c.id = df.company_id
         WHERE c.symbol = $1 AND df.title ILIKE $2
         ORDER BY df.date DESC
         LIMIT $3`,
        [sym, `%${q}%`, limit],
      );
      const sanitized = res.rows.map((r: any) => ({
        category: r.category,
        title: sanitizeFilingText(r.title),
        date: r.date,
        url: r.url,
      }));
      return okResult(
        toolName,
        { symbol: sym, query: q, filings: sanitized },
        makeProvenance({ unit: 'COUNT', source: 'NSE/BSE Corporate Filings (Sanitized)' }),
        warnings,
      );
    }

    case 'get_market_pulse': {
      const segment = String(args.segment || '').trim();
      const cacheKey = `mcp:pulse:${segment || 'ALL'}`;
      const cached = await cache.get<McpToolSuccess<unknown>>(cacheKey);
      if (cached) return cached;

      const sectorsRes = await pool.query(
        `SELECT sector, COUNT(*)::int AS companies,
                ROUND(SUM(market_cap)::numeric, 0) AS total_mcap_cr,
                ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) AS median_pe,
                ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) AS median_roe
         FROM mv_company_ttm_ratios
         WHERE market_cap > 0 ${segment ? 'AND sector ILIKE $1' : ''}
         GROUP BY sector
         ORDER BY total_mcap_cr DESC NULLS LAST
         LIMIT 15`,
        segment ? [`%${segment}%`] : [],
      );
      const out = okResult(
        toolName,
        { segment: segment || 'ALL', sectors: sectorsRes.rows },
        makeProvenance({ unit: 'INR_CR' }),
        warnings,
      );
      await cache.set(cacheKey, out, 300);
      return out;
    }

    case 'explain_metric_formula': {
      const key = String(args.metric_key || '').trim().toLowerCase();
      if (!key) return errResult(toolName, 'INVALID_INPUT', 'Missing required parameter: metric_key');
      const wl = METRIC_WHITELIST[key];
      const def = METRIC_DEFINITIONS[key] || METRIC_DEFINITIONS[wl?.canonicalColumn || ''];
      if (!wl && !def) {
        return errResult(toolName, 'NOT_FOUND', `Unknown metric_key '${key}'.`);
      }
      return okResult(
        toolName,
        {
          metric_key: key,
          display_name: wl?.displayName || key,
          canonical_column: wl?.canonicalColumn || key,
          formula: def?.formula || wl?.canonicalColumn || key,
          definition: def?.definition || wl?.description || '',
          unit: def?.unit || 'RATIO',
        },
        makeProvenance({ unit: def?.unit || 'RATIO', source: 'Indiscreener Deterministic Formula Engine' }),
        warnings,
      );
    }
  }
}

mcpRouter.get('/', (_req: Request, res: Response) => {
  return res.json({
    protocol: 'mcp',
    transport: 'streamable-http-jsonrpc',
    server: { name: 'indiscreener-mcp', version: '2.0.0' },
    tools: MCP_TOOLS.map((t) => t.name),
  });
});

mcpRouter.post('/', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const rl = await cache.checkRateLimit(`mcp:rl:${clientIp}`, 60, 60);
  if (!rl.allowed) {
    const err = errResult('run_stock_screener', 'RATE_LIMITED', 'MCP rate limit exceeded.', rl.retryAfterSeconds);
    return res.status(429).json({ jsonrpc: '2.0', id: req.body?.id ?? null, error: { code: -32029, message: err.message, data: err } });
  }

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
      serverInfo: { name: 'indiscreener-mcp', version: '2.0.0' },
    });
  }

  if (method === 'tools/list') {
    return reply({ tools: MCP_TOOLS });
  }

  if (method === 'tools/call') {
    const toolName = String(body.params?.name || '') as McpToolName;
    const args = (body.params?.arguments || {}) as Record<string, any>;
    if (!MCP_TOOLS.some((t) => t.name === toolName)) {
      return replyError(-32601, `Unknown MCP tool: ${toolName}`);
    }
    const result = await executeMcpTool(toolName, args);
    return reply({
      isError: !result.ok,
      content: [{ type: 'text', text: JSON.stringify(result) }],
    });
  }

  return replyError(-32601, `Unsupported MCP method: ${method}`);
});
