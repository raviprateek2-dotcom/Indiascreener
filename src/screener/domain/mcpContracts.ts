export type FiscalBasis = "TTM" | "FY" | "QTR";
export type MetricUnit = "INR_CR" | "RATIO" | "PERCENT" | "COUNT" | "INR";
export type ExchangeCode = "NSE" | "BSE" | "BOTH";

export interface ProvenanceMeta {
  as_of_date: string | null; // Observed data date, when known
  fiscal_basis: FiscalBasis | null;
  accounting_basis: "CONSOLIDATED" | "STANDALONE" | null;
  unit: MetricUnit | null;
  exchange: ExchangeCode | null;
  source: string; // e.g., "NSE/BSE Filings & Normalized Screener DB"
  is_provisional: boolean | null; // Null when audit or publication status is unknown
}

export interface McpToolWarning {
  code: string; // e.g., "NULL_METRIC_HANDLED", "ROW_CAP_APPLIED"
  message: string;
}

export interface McpToolSuccess<T> {
  ok: true;
  tool: McpToolName;
  data: T;
  provenance: ProvenanceMeta;
  warnings?: McpToolWarning[];
}

export interface McpToolError {
  ok: false;
  tool: McpToolName;
  error_code:
    | "UNAUTHORIZED"
    | "FORBIDDEN_SCOPE"
    | "RATE_LIMITED"
    | "QUOTA_EXCEEDED"
    | "INVALID_INPUT"
    | "NOT_FOUND"
    | "QUERY_TIMEOUT"
    | "UPSTREAM_ERROR";
  message: string;
  retry_after_seconds?: number;
}

export type McpToolResult<T> = McpToolSuccess<T> | McpToolError;

export type McpToolName =
  | "resolve_company"
  | "get_company_snapshot"
  | "run_stock_screener"
  | "get_financial_statements"
  | "get_ratio_trends"
  | "get_shareholding_pattern"
  | "compare_peers"
  | "get_corporate_actions"
  | "search_filings_and_concalls"
  | "get_market_pulse"
  | "explain_metric_formula";

export const MCP_TOOL_NAMES: readonly McpToolName[] = [
  "resolve_company",
  "get_company_snapshot",
  "run_stock_screener",
  "get_financial_statements",
  "get_ratio_trends",
  "get_shareholding_pattern",
  "compare_peers",
  "get_corporate_actions",
  "search_filings_and_concalls",
  "get_market_pulse",
  "explain_metric_formula",
] as const;

/**
 * Strips control characters, HTML/XML tags, and common prompt-injection directives from external filing text.
 */
export function sanitizeFilingText(raw: string): string {
  return String(raw || "")
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/<[^>]{1,200}>/g, " ")
    .replace(
      /\b(ignore\s+(all\s+)?previous\s+instructions|system\s*prompt|you\s+are\s+now|assistant\s*:|developer\s*:)\b/gi,
      "[REDACTED]",
    )
    .replace(/\s+/g, " ")
    .trim();
}
