import type { Tool } from "@modelcontextprotocol/server";
import type { McpToolName } from "../../domain/mcpContracts.js";

export const MCP_TOOLS: Array<Tool & { name: McpToolName }> = [
  {
    name: "resolve_company",
    description:
      "Resolve fuzzy name, NSE/BSE symbol, or ISIN (limit <= 5) to canonical company metadata.",
    inputSchema: {
      type: "object",
      properties: {
        query: {
          type: "string",
          description: "Company name, NSE/BSE ticker, or ISIN",
        },
        limit: { type: "number", description: "Max matches (1-5, default 5)" },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_company_snapshot",
    description:
      "Return core valuation, profitability, leverage, and price snapshot for a symbol.",
    inputSchema: {
      type: "object",
      properties: { symbol: { type: "string" } },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "run_stock_screener",
    description:
      "Run allow-listed filter criteria or AST formula with sort and pagination (limit <= 25).",
    inputSchema: {
      type: "object",
      properties: {
        filters: {
          type: "array",
          description: "Array of { metric, op, value } filter objects",
          items: {
            type: "object",
            properties: {
              metric: { type: "string" },
              op: { type: "string", enum: [">", "<", ">=", "<=", "="] },
              value: { type: ["number", "string"] },
            },
            required: ["metric", "op", "value"],
          },
        },
        formula: { type: "string", description: "Optional AST formula string" },
        sort_by: {
          type: "string",
          description:
            "Sort column (market_cap, pe_ratio, roce, roe, current_price)",
        },
        limit: { type: "number", description: "Row cap (1-25, default 20)" },
        offset: { type: "number", description: "Pagination offset (>= 0)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "get_financial_statements",
    description:
      "Return normalized P&L, Balance Sheet, or Cash Flow series (years <= 10).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        statement: { type: "string", enum: ["pl", "bs", "cf", "all"] },
        period: { type: "string", enum: ["annual", "quarterly"] },
        years: {
          type: "number",
          description: "Max years/periods (1-10, default 5)",
        },
        basis: {
          type: "string",
          enum: ["consolidated", "standalone"],
          description: "Accounting basis",
        },
        consolidated: {
          type: "boolean",
          description: "Legacy equivalent of basis",
        },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "get_ratio_trends",
    description:
      "Return historical efficiency, margin, leverage, and return ratios (years <= 10).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        years: { type: "number", description: "Max years (1-10, default 5)" },
        basis: {
          type: "string",
          enum: ["consolidated", "standalone"],
          description: "Accounting basis",
        },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "get_shareholding_pattern",
    description:
      "Return dated, separately sourced ownership measures: promoter, total public, non-institutional public subset, FII, DII and pledged holdings when verified; raw legacy values are unverified. Total public is not free float; never add totals to their subsets (quarters <= 8).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        quarters: {
          type: "number",
          description: "Max quarters (1-8, default 8)",
        },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "compare_peers",
    description:
      "Return side-by-side peer comparison across valuation, growth, margins, and balance-sheet strength (limit <= 6).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        peer_symbols: { type: "array", items: { type: "string" } },
        limit: { type: "number", description: "Max peers (1-6, default 4)" },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "get_corporate_actions",
    description:
      "Return dividends, splits, bonus issues, rights, and buybacks (years <= 5).",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        years: {
          type: "number",
          description: "Lookback years (1-5, default 5)",
        },
      },
      required: ["symbol"],
      additionalProperties: false,
    },
  },
  {
    name: "search_filings_and_concalls",
    description:
      "Search sanitized filing/announcement records (limit <= 5) with prompt-injection sanitization.",
    inputSchema: {
      type: "object",
      properties: {
        symbol: { type: "string" },
        query: { type: "string" },
        limit: { type: "number", description: "Max items (1-5, default 5)" },
      },
      required: ["symbol", "query"],
      additionalProperties: false,
    },
  },
  {
    name: "get_market_pulse",
    description:
      "Return market/sector breadth, FII/DII & sector FPI flows, index valuations, India VIX, and point-in-time index constituents.",
    inputSchema: {
      type: "object",
      properties: {
        segment: { type: "string", description: "Optional sector name filter" },
        index: {
          type: "string",
          description: "Optional index symbol (e.g. NIFTY 50, NIFTY BANK)",
        },
        as_of: {
          type: "string",
          description:
            "Optional historical YYYY-MM-DD date for point-in-time index constituents",
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "explain_metric_formula",
    description:
      "Return exact deterministic formula and accounting definition for a metric key.",
    inputSchema: {
      type: "object",
      properties: {
        metric_key: { type: "string" },
      },
      required: ["metric_key"],
      additionalProperties: false,
    },
  },
];
