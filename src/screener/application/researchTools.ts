import { queryResearch } from "../db/pool.js";
import { cache } from "../cache/redis.js";
import { mcpCacheTtl } from "../cache/mcpRedis.js";
import { compileFormulaToSQL } from "../formula/compiler.js";
import { METRIC_WHITELIST } from "../formula/metrics.js";
import { evaluateScreenerRowSafety } from "../domain/screener4q.js";
import { getMarketContext } from "./marketContext.js";
import {
  sanitizeFilingText,
  type ExchangeCode,
  type McpToolError,
  type McpToolName,
  type McpToolResult,
  type McpToolSuccess,
  type McpToolWarning,
  type MetricUnit,
  type ProvenanceMeta,
} from "../domain/mcpContracts.js";

function publicCitationUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function sourceText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function makeProvenance(
  overrides: Partial<ProvenanceMeta> = {},
): ProvenanceMeta {
  return {
    as_of_date: overrides.as_of_date ?? null,
    fiscal_basis: overrides.fiscal_basis ?? null,
    accounting_basis: overrides.accounting_basis ?? null,
    unit: overrides.unit ?? null,
    exchange: overrides.exchange ?? null,
    source: overrides.source ?? "Indiscreener normalized data",
    is_provisional: overrides.is_provisional ?? null,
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

export function errResult(
  tool: McpToolName,
  error_code: McpToolError["error_code"],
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

function clampCap(
  raw: unknown,
  defVal: number,
  maxVal: number,
  warnings: McpToolWarning[],
  label: string,
): number {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return defVal;
  if (n > maxVal) {
    warnings.push({
      code: "ROW_CAP_APPLIED",
      message: `${label} capped at ${maxVal} (requested ${n}).`,
    });
    return maxVal;
  }
  return n;
}

const METRIC_DEFINITIONS: Record<
  string,
  { formula: string; definition: string; unit: MetricUnit }
> = {
  pe_ratio: {
    formula: "current_price / ttm_eps",
    definition:
      "Trailing 12-month Price-to-Earnings ratio; null/N/M when TTM EPS <= 0.",
    unit: "RATIO",
  },
  price_to_book: {
    formula: "market_cap / (equity_capital + reserves)",
    definition:
      "Market Capitalization divided by latest reported Shareholders Equity.",
    unit: "RATIO",
  },
  roe: {
    formula: "(ttm_net_profit / latest_shareholders_equity) * 100",
    definition:
      "Return on Equity (%) measuring TTM net profit per rupee of latest reported shareholders equity.",
    unit: "PERCENT",
  },
  roce: {
    formula: "(ebit / (total_debt + shareholders_equity)) * 100",
    definition:
      "Return on Capital Employed (%); marked n/m for banks and NBFCs.",
    unit: "PERCENT",
  },
  debt_to_equity: {
    formula: "total_debt / (equity_capital + reserves)",
    definition:
      "Total borrowings divided by net worth; marked n/m for lenders.",
    unit: "RATIO",
  },
  opm_percent: {
    formula: "(operating_profit / sales) * 100",
    definition: "Operating Profit Margin as a percentage of net sales.",
    unit: "PERCENT",
  },
  dividend_yield: {
    formula: "(annual_dps / current_price) * 100",
    definition:
      "Trailing annual dividend per share as a percentage of current EOD price.",
    unit: "PERCENT",
  },
};

const ISSUER_IDENTIFIER_ALIASES: Record<string, string> = {
  ETERNAL: "ZOMATO",
  ZOMATO: "ETERNAL",
  TMPV: "TATAMOTORS",
  TATAMOTORS: "TMPV",
  INE089A01023: "INE089A01031",
  INE089A01031: "INE089A01023",
  INE917I01010: "INE917I01017",
  INE296A01032: "INE296A01024",
  INE237A01036: "INE237A01028",
};

export async function executeMcpTool(
  toolName: McpToolName,
  args: Record<string, any>,
): Promise<McpToolResult<unknown>> {
  const warnings: McpToolWarning[] = [];

  switch (toolName) {
    case "resolve_company": {
      const q = String(args.query || "").trim();
      if (!q)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: query",
        );
      const limit = clampCap(args.limit, 5, 5, warnings, "limit");
      const alias = ISSUER_IDENTIFIER_ALIASES[q.toUpperCase()] ?? q;
      const like = `%${q}%`;
      const aliasLike = `%${alias}%`;
      const res = await queryResearch(
        `SELECT symbol, name, isin, bse_code, nse_symbol, sector, industry, as_of::text
         FROM companies
         WHERE symbol ILIKE $1 OR name ILIKE $1 OR isin ILIKE $1 OR bse_code = $2 OR nse_symbol ILIKE $1
            OR symbol ILIKE $4 OR isin ILIKE $4 OR nse_symbol ILIKE $4
         ORDER BY CASE WHEN UPPER(symbol) = UPPER($2) OR UPPER(isin) = UPPER($2) THEN 0 ELSE 1 END, market_cap DESC NULLS LAST
         LIMIT $3`,
        [like, q, limit, aliasLike],
      );
      if (res.rows.length === 0)
        return errResult(toolName, "NOT_FOUND", `No companies matched '${q}'.`);
      return okResult(
        toolName,
        { matches: res.rows },
        makeProvenance({ unit: "COUNT" }),
        warnings,
      );
    }

    case "get_company_snapshot": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const cacheKey = `mcp:evidence-v2:snapshot:${sym}`;
      const cached = await cache.get<McpToolSuccess<unknown>>(cacheKey);
      if (cached) return cached;

      const res = await queryResearch(
        `SELECT c.id, c.symbol, c.name, c.isin, c.bse_code, c.nse_symbol, c.sector, c.industry,
                c.current_price, c.high_52w, c.low_52w, c.market_cap, c.as_of::text, c.data_source,
                mv.pe_ratio, mv.price_to_book, mv.roe, mv.roce, mv.debt_to_equity, mv.opm_percent, mv.dividend_yield, mv.ttm_eps
         FROM companies c
         LEFT JOIN mv_company_ttm_ratios mv ON mv.company_id = c.id
         WHERE c.symbol = $1
         LIMIT 1`,
        [sym],
      );
      const row = res.rows[0];
      if (!row)
        return errResult(toolName, "NOT_FOUND", `Company '${sym}' not found.`);

      const [consensusRes, ratingRes] = await Promise.all([
        queryResearch(
          `SELECT source, estimate_date::text AS estimate_date, coverage_count, mean_rating_score, consensus_label,
                  strong_buy_count, buy_count, hold_count, sell_count, strong_sell_count, revisions_json, fiscal_basis, is_estimate
           FROM analyst_consensus WHERE company_id = $1 LIMIT 1`,
          [row.id],
        ).catch(() => ({ rows: [] })),
        queryResearch(
          `SELECT agency, instrument, rating_scope, action, old_grade, new_grade, outlook,
                  effective_date::text AS effective_date, publication_title, publication_url, source, as_of::text AS as_of
           FROM credit_rating_actions WHERE company_id = $1 ORDER BY effective_date DESC LIMIT 5`,
          [row.id],
        ).catch(() => ({ rows: [] })),
      ]);

      const safety = evaluateScreenerRowSafety(row);
      if (safety.isNegativeOrNullPe) {
        warnings.push({
          code: "NULL_METRIC_HANDLED",
          message: "P/E is N/M due to negative or unavailable TTM earnings.",
        });
      }
      if (safety.isLender) {
        warnings.push({
          code: "LENDER_METRIC_NOTE",
          message: "ROCE and Debt/Equity are non-meaningful for banks/NBFCs.",
        });
      }
      const exchange: ExchangeCode =
        row.nse_symbol && row.bse_code ? "BOTH" : row.bse_code ? "BSE" : "NSE";
      const out = okResult(
        toolName,
        {
          ...row,
          pe_display: safety.peDisplay,
          roce_display: safety.roceDisplay,
          analyst_consensus: consensusRes.rows[0] ?? null,
          credit_ratings: ratingRes.rows ?? [],
        },
        makeProvenance({
          as_of_date: sourceText(row.as_of),
          exchange,
          source: sourceText(row.data_source) ?? "Indiscreener normalized data",
        }),
        warnings,
      );
      await cache.set(cacheKey, out, mcpCacheTtl());
      return out;
    }

    case "run_stock_screener": {
      const limit = clampCap(args.limit, 20, 25, warnings, "limit");
      const offset = Math.max(0, Math.trunc(Number(args.offset) || 0));
      let formula = String(args.formula || "").trim();
      if (!formula && Array.isArray(args.filters) && args.filters.length > 0) {
        const parts: string[] = [];
        for (const f of args.filters) {
          const metric = String(f?.metric || "").trim();
          const op = String(f?.op || "").trim();
          if (!metric || ![">", "<", ">=", "<=", "="].includes(op)) {
            return errResult(
              toolName,
              "INVALID_INPUT",
              `Invalid filter entry: ${JSON.stringify(f)}`,
            );
          }
          const val =
            typeof f.value === "string"
              ? `"${f.value.replace(/"/g, "")}"`
              : Number(f.value);
          parts.push(`${metric} ${op} ${val}`);
        }
        formula = parts.join(" AND ");
      }
      if (!formula) {
        formula =
          "Market Capitalization > 5000 AND Return on capital employed > 15";
      }
      const allowedSorts = new Set([
        "market_cap",
        "pe_ratio",
        "roce",
        "roe",
        "current_price",
      ]);
      const sortBy = allowedSorts.has(String(args.sort_by || ""))
        ? String(args.sort_by)
        : "market_cap";
      try {
        const compiled = compileFormulaToSQL(formula, {
          limit,
          offset,
          sortBy,
          sortOrder: "DESC",
        });
        const [dataRes, countRes] = await Promise.all([
          queryResearch(compiled.sql, compiled.params),
          queryResearch<{ total: string }>(
            compiled.countSql,
            compiled.params.slice(0, -2),
          ),
        ]);
        const rows = dataRes.rows.map((r: any) => {
          const safety = evaluateScreenerRowSafety(r);
          return {
            ...r,
            pe_display: safety.peDisplay,
            roce_display: safety.roceDisplay,
          };
        });
        return okResult(
          toolName,
          {
            total: parseInt(countRes.rows[0]?.total || "0", 10),
            limit,
            offset,
            results: rows,
          },
          makeProvenance({ unit: "COUNT" }),
          warnings,
        );
      } catch (err: any) {
        return errResult(
          toolName,
          "INVALID_INPUT",
          err?.message || "Invalid screener formula",
        );
      }
    }

    case "get_financial_statements": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const years = clampCap(args.years, 5, 10, warnings, "years");
      const period = args.period === "quarterly" ? "quarterly" : "annual";
      const legacyBasis =
        typeof args.consolidated === "boolean"
          ? args.consolidated
            ? "consolidated"
            : "standalone"
          : undefined;
      if (
        args.basis !== undefined &&
        args.basis !== "consolidated" &&
        args.basis !== "standalone"
      ) {
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Invalid accounting basis.",
        );
      }
      if (
        args.basis !== undefined &&
        legacyBasis &&
        args.basis !== legacyBasis
      ) {
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Accounting basis disagrees with consolidated.",
        );
      }
      const reporting = args.basis ?? legacyBasis ?? "consolidated";
      const stmt = String(args.statement || "all").toLowerCase();

      const colsByType: Record<string, string> = {
        pl: "period_end::text, period_name, fiscal_year, sales, expenses, operating_profit, opm_percent, other_income, interest, depreciation, profit_before_tax, tax_amount, net_profit, eps, source",
        bs: "period_end::text, period_name, fiscal_year, equity_capital, reserves, borrowings, other_liabilities, total_liabilities, fixed_assets, investments, other_assets, total_assets, source",
        cf: "period_end::text, period_name, fiscal_year, cf_operating, cf_investing, cf_financing, cf_net, source",
        all: "period_end::text, period_name, fiscal_year, sales, operating_profit, opm_percent, net_profit, eps, equity_capital, reserves, borrowings, total_assets, cf_operating, cf_net, source",
      };
      const selectCols = colsByType[stmt] || colsByType.all;
      const res = await queryResearch(
        `SELECT ${selectCols}
         FROM financial_statements fs
         JOIN companies c ON c.id = fs.company_id
         WHERE c.symbol = $1 AND fs.statement_type = $2 AND fs.reporting_type = $3
         ORDER BY fs.period_end DESC
         LIMIT $4`,
        [sym, period, reporting, years],
      );
      if (res.rows.length === 0) {
        return errResult(
          toolName,
          "NOT_FOUND",
          `No ${period} ${reporting} statements found for '${sym}'.`,
        );
      }
      return okResult(
        toolName,
        { symbol: sym, period, reporting, statements: res.rows },
        makeProvenance({
          as_of_date: sourceText(res.rows[0]?.period_end),
          fiscal_basis: period === "quarterly" ? "QTR" : "FY",
          accounting_basis:
            reporting === "standalone" ? "STANDALONE" : "CONSOLIDATED",
        }),
        warnings,
      );
    }

    case "get_ratio_trends": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const years = clampCap(args.years, 5, 10, warnings, "years");
      const basis =
        String(args.basis || "consolidated").toLowerCase() === "standalone"
          ? "standalone"
          : "consolidated";
      const res = await queryResearch(
        `SELECT fs.period_end::text, fs.period_name, fs.reporting_type, fs.opm_percent,
                CASE WHEN (fs.equity_capital + fs.reserves) > 0
                  THEN ROUND((fs.net_profit / (fs.equity_capital + fs.reserves)) * 100, 2)
                  ELSE NULL END AS roe_percent,
                CASE WHEN (fs.equity_capital + fs.reserves + fs.borrowings) > 0
                  THEN ROUND((((fs.operating_profit - COALESCE(fs.depreciation, 0) + COALESCE(fs.other_income, 0))
                    / (fs.equity_capital + fs.reserves + fs.borrowings)) * 100)::numeric, 2)
                  ELSE NULL END AS roce_percent,
                CASE WHEN (fs.equity_capital + fs.reserves) > 0
                  THEN ROUND(fs.borrowings / (fs.equity_capital + fs.reserves), 2)
                  ELSE NULL END AS debt_to_equity,
                CASE WHEN fs.net_profit > 0
                  THEN ROUND(fs.cf_operating / fs.net_profit, 2)
                  ELSE NULL END AS cfo_to_pat
         FROM financial_statements fs
         JOIN companies c ON c.id = fs.company_id
         WHERE c.symbol = $1 AND fs.statement_type = 'annual' AND fs.reporting_type = $2
         ORDER BY fs.period_end DESC
         LIMIT $3`,
        [sym, basis, years],
      );
      if (res.rows.length === 0)
        return errResult(
          toolName,
          "NOT_FOUND",
          `No annual ${basis} ratio history found for '${sym}'.`,
        );
      return okResult(
        toolName,
        { symbol: sym, basis, ratios: res.rows },
        makeProvenance({
          as_of_date: String(res.rows[0]?.period_end),
          fiscal_basis: "FY",
          accounting_basis:
            basis === "standalone" ? "STANDALONE" : "CONSOLIDATED",
          unit: "PERCENT",
        }),
        warnings,
      );
    }

    case "get_shareholding_pattern": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const quarters = clampCap(args.quarters, 8, 8, warnings, "quarters");
      const res = await queryResearch(
        `SELECT sp.quarter_end::text, sp.quarter_name, sp.promoter_holding, sp.promoter_pledged,
                sp.fii_holding, sp.dii_holding, sp.government_holding, sp.public_total_holding,
                sp.public_non_institutional_holding, sp.public_ownership_conflict, sp.ownership_evidence, sp.legacy_reported
         FROM shareholding_patterns_resolved sp
         JOIN companies c ON c.id = sp.company_id
         WHERE c.symbol = $1
         ORDER BY sp.quarter_end DESC
         LIMIT $2`,
        [sym, quarters],
      );
      if (res.rows.length === 0)
        return errResult(
          toolName,
          "NOT_FOUND",
          `No shareholding pattern found for '${sym}'.`,
        );
      warnings.push({
        code: "UNVERIFIED_LEGACY",
        message:
          "Legacy reported values have not been verified per measure; use only evidence-backed values. Total public and its subsets are not additive.",
      });
      return okResult(
        toolName,
        { symbol: sym, quarters: res.rows },
        makeProvenance({
          as_of_date: String(res.rows[0]?.quarter_end),
          fiscal_basis: "QTR",
          unit: "PERCENT",
          source:
            "Per-measure ownership evidence; legacy reported values unverified",
        }),
        warnings,
      );
    }

    case "compare_peers": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const limit = clampCap(args.limit, 4, 6, warnings, "limit");
      const explicitPeers = Array.isArray(args.peer_symbols)
        ? args.peer_symbols
            .map((s: unknown) =>
              String(s || "")
                .trim()
                .toUpperCase(),
            )
            .filter(Boolean)
            .slice(0, limit)
        : [];
      let rows: any[] = [];
      if (explicitPeers.length > 0) {
        const allSyms = Array.from(new Set([sym, ...explicitPeers])).slice(
          0,
          limit,
        );
        const r = await queryResearch(
          `SELECT symbol, name, sector, current_price, market_cap, pe_ratio, price_to_book, roe, roce, debt_to_equity, opm_percent
           FROM mv_company_ttm_ratios WHERE symbol = ANY($1::text[]) ORDER BY market_cap DESC NULLS LAST`,
          [allSyms],
        );
        rows = r.rows;
      } else {
        const base = await queryResearch<{ sector: string }>(
          `SELECT sector FROM companies WHERE symbol = $1 LIMIT 1`,
          [sym],
        );
        if (base.rows.length === 0)
          return errResult(
            toolName,
            "NOT_FOUND",
            `Company '${sym}' not found.`,
          );
        const r = await queryResearch(
          `SELECT symbol, name, sector, current_price, market_cap, pe_ratio, price_to_book, roe, roce, debt_to_equity, opm_percent
           FROM mv_company_ttm_ratios
           WHERE sector = $1
           ORDER BY CASE WHEN symbol = $2 THEN 0 ELSE 1 END, market_cap DESC NULLS LAST
           LIMIT $3`,
          [base.rows[0]!.sector, sym, limit],
        );
        rows = r.rows;
      }
      return okResult(
        toolName,
        { primary: sym, peers: rows },
        makeProvenance({ unit: "RATIO" }),
        warnings,
      );
    }

    case "get_corporate_actions": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      if (!sym)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: symbol",
        );
      const years = clampCap(args.years, 5, 5, warnings, "years");
      const res = await queryResearch(
        `SELECT ca.action_type, ca.ex_date::text, ca.record_date::text, ca.adjustment_factor, ca.description
         FROM corporate_actions ca
         JOIN companies c ON c.id = ca.company_id
         WHERE c.symbol = $1 AND ca.ex_date >= CURRENT_DATE - ($2::int * INTERVAL '1 year')
         ORDER BY ca.ex_date DESC
         LIMIT 51`,
        [sym, years],
      );
      const truncated = res.rows.length > 50;
      const actions = truncated ? res.rows.slice(0, 50) : res.rows;
      if (truncated) {
        warnings.push({
          code: "ROW_CAP_APPLIED",
          message:
            "Returned latest 50 corporate actions; additional older records exist.",
        });
      }
      return okResult(
        toolName,
        { symbol: sym, years, actions, truncated },
        makeProvenance({ unit: "COUNT" }),
        warnings,
      );
    }

    case "search_filings_and_concalls": {
      const sym = String(args.symbol || "")
        .trim()
        .toUpperCase();
      const q = String(args.query || "").trim();
      if (!sym || !q)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameters: symbol and query",
        );
      if (q.length > 160)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Filing search is limited to 160 characters.",
        );
      const limit = clampCap(args.limit, 5, 5, warnings, "limit");
      const res = await queryResearch(
        `WITH query AS (SELECT plainto_tsquery('simple', $2) AS phrase)
         SELECT df.category, df.title, df.date::text, df.url, to_jsonb(df)->>'source' AS source,
                COALESCE(chunks.as_of::text, to_jsonb(df)->>'as_of', df.date::text) AS as_of,
                chunks.ordinal,
                ts_headline('simple', chunks.body, query.phrase,
                  'StartSel=[[match]], StopSel=[[/match]], MaxFragments=1, MinWords=10, MaxWords=40') AS snippet
         FROM documents_and_filings df
         JOIN companies c ON c.id = df.company_id
         CROSS JOIN query
         LEFT JOIN mcp_filing_chunks chunks ON chunks.filing_id = df.id
           AND to_tsvector('simple', chunks.body) @@ query.phrase
         WHERE c.symbol = $1 AND (chunks.filing_id IS NOT NULL OR strpos(lower(df.title), lower($2)) > 0)
         ORDER BY (chunks.filing_id IS NOT NULL) DESC, df.date DESC, df.id DESC, chunks.ordinal ASC
         LIMIT $3`,
        [sym, q, limit * 2],
      );
      const covRes = await queryResearch<{
        total_documents: number;
        indexed_documents: number;
      }>(
        `SELECT COUNT(DISTINCT df.id)::int AS total_documents,
                COUNT(DISTINCT chunks.filing_id)::int AS indexed_documents
         FROM documents_and_filings df
         JOIN companies c ON c.id = df.company_id
         LEFT JOIN mcp_filing_chunks chunks ON chunks.filing_id = df.id
         WHERE c.symbol = $1`,
        [sym],
      );
      const covRow = covRes.rows[0] ?? {
        total_documents: 0,
        indexed_documents: 0,
      };
      const seenKeys = new Set<string>();
      const filings: Array<{
        category: unknown;
        title: string;
        date: unknown;
        url: string | null;
        match_kind: "text" | "title";
        excerpt: string | null;
        citation: {
          url: string | null;
          chunk: unknown;
          source: unknown;
          as_of_date: unknown;
        };
        untrusted_source_text: true;
      }> = [];
      for (const row of res.rows) {
        const cleanTitle = sanitizeFilingText(sourceText(row.title) ?? "");
        const cleanUrl = publicCitationUrl(row.url);
        const dedupKey = `${String(row.category ?? "")}|${String(row.date ?? "")}|${cleanUrl ?? cleanTitle.toLowerCase()}`;
        if (seenKeys.has(dedupKey)) continue;
        seenKeys.add(dedupKey);
        filings.push({
          category: row.category,
          title: cleanTitle,
          date: row.date,
          url: cleanUrl,
          match_kind: row.ordinal === null ? "title" : "text",
          excerpt:
            typeof row.snippet === "string"
              ? sanitizeFilingText(row.snippet.replace(/\[\[\/?match\]\]/g, ""))
              : null,
          citation: {
            url: cleanUrl,
            chunk: row.ordinal,
            source: row.source,
            as_of_date: row.as_of,
          },
          untrusted_source_text: true,
        });
        if (filings.length >= limit) break;
      }
      if (filings.some((row) => row.match_kind === "title")) {
        warnings.push({
          code: "TITLE_ONLY",
          message: "A title matched without a matching indexed text excerpt.",
        });
      }
      if (filings.length === 0) {
        warnings.push({
          code: "NO_FILING_MATCH",
          message:
            "No indexed text or title matched; metadata-only records may still exist.",
        });
      }
      return okResult(
        toolName,
        {
          symbol: sym,
          query: q,
          filings,
          coverage: {
            total_documents: Number(covRow.total_documents ?? 0),
            indexed_documents: Number(covRow.indexed_documents ?? 0),
            metadata_only_documents: Math.max(
              0,
              Number(covRow.total_documents ?? 0) -
                Number(covRow.indexed_documents ?? 0),
            ),
          },
        },
        makeProvenance({
          unit: "COUNT",
          as_of_date: sourceText(filings[0]?.citation.as_of_date),
        }),
        warnings,
      );
    }

    case "get_market_pulse": {
      const segment = String(args.segment || "").trim();
      const indexSymbol = String(args.index || "NIFTY 50").trim();
      const asOfDate = args.as_of ? String(args.as_of).trim() : null;
      const cacheKey = `mcp:evidence-v2:pulse:${segment || "ALL"}:${indexSymbol.toUpperCase()}:${asOfDate || "current"}`;
      const cached = await cache.get<McpToolSuccess<unknown>>(cacheKey);
      if (cached) return cached;

      const [sectorsRes, marketContext] = await Promise.all([
        queryResearch(
          `SELECT sector, COUNT(*)::int AS companies,
                  ROUND(SUM(market_cap)::numeric, 0) AS total_mcap_cr,
                  ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY pe_ratio) FILTER (WHERE pe_ratio > 0 AND pe_ratio <= 250))::numeric, 2) AS median_pe,
                  ROUND((PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY roe) FILTER (WHERE roe BETWEEN -100 AND 150))::numeric, 2) AS median_roe
           FROM mv_company_ttm_ratios
           WHERE market_cap > 0 ${segment ? "AND sector ILIKE $1" : ""}
           GROUP BY sector
           ORDER BY total_mcap_cr DESC NULLS LAST
           LIMIT 15`,
          segment ? [`%${segment}%`] : [],
        ),
        getMarketContext({ indexSymbol, asOfDate }),
      ]);
      const out = okResult(
        toolName,
        {
          segment: segment || "ALL",
          sectors: sectorsRes.rows,
          market_context: marketContext,
        },
        makeProvenance({
          unit: "INR_CR",
          as_of_date: marketContext.indiaVix.latest?.obs_date ?? null,
        }),
        warnings,
      );
      await cache.set(cacheKey, out, mcpCacheTtl());
      return out;
    }

    case "explain_metric_formula": {
      const key = String(args.metric_key || "")
        .trim()
        .toLowerCase();
      if (!key)
        return errResult(
          toolName,
          "INVALID_INPUT",
          "Missing required parameter: metric_key",
        );
      const wl = METRIC_WHITELIST[key];
      const def =
        METRIC_DEFINITIONS[key] ||
        METRIC_DEFINITIONS[wl?.canonicalColumn || ""];
      if (!wl && !def) {
        return errResult(toolName, "NOT_FOUND", `Unknown metric_key '${key}'.`);
      }
      return okResult(
        toolName,
        {
          metric_key: key,
          display_name: wl?.displayName || key,
          canonical_column: wl?.canonicalColumn || key,
          formula: def?.formula || wl?.canonicalColumn || key,
          definition: def?.definition || wl?.description || "",
          unit: def?.unit || "RATIO",
        },
        makeProvenance({
          unit: def?.unit || "RATIO",
          source: "Indiscreener Deterministic Formula Engine",
        }),
        warnings,
      );
    }
  }
}
