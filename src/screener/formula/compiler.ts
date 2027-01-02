import { FormulaLexer } from "./lexer.js";
import { FormulaParser } from "./parser.js";
import type { ASTNode, ASTVisitor } from "./ast.js";
import {
  BinaryOpNode,
  UnaryOpNode,
  MetricNode,
  NumberNode,
  StringNode,
} from "./ast.js";
import { METRIC_WHITELIST } from "./metrics.js";

export type SqlParam = string | number | boolean | null;

export interface CompiledQuery {
  whereClause: string;
  sql: string;
  countSql: string;
  params: SqlParam[];
}

export class ParameterizedSQLCompiler implements ASTVisitor<string> {
  private params: SqlParam[] = [];

  constructor(private paramOffset = 1) {}

  compile(node: ASTNode): { whereClause: string; params: SqlParam[] } {
    this.params = [];
    const whereClause = node.accept(this);
    return {
      whereClause,
      params: this.params,
    };
  }

  visitBinaryOp(node: BinaryOpNode): string {
    const leftSql = node.left.accept(this);
    const rightSql = node.right.accept(this);

    let op = node.operator as string;
    if (op === "AND" || op === "OR") {
      return `(${leftSql} ${op} ${rightSql})`;
    }

    if (op === "=") {
      op = "=";
    } else if (op === "!=") {
      op = "!=";
    }

    return `(${leftSql} ${op} ${rightSql})`;
  }

  visitUnaryOp(node: UnaryOpNode): string {
    const operandSql = node.operand.accept(this);
    if (node.operator === "NOT") {
      return `(NOT ${operandSql})`;
    }
    if (node.operator === "-") {
      return `(-${operandSql})`;
    }
    throw new Error(`Unsupported unary operator '${node.operator}'`);
  }

  visitMetric(node: MetricNode): string {
    // Defense-in-depth: Ensure the column name is strictly among whitelisted columns
    const allowedColumns = new Set(
      Object.values(METRIC_WHITELIST).map((m) => m.canonicalColumn),
    );
    if (!allowedColumns.has(node.canonicalColumn)) {
      throw new Error(
        `Security validation failure: Unauthorized column '${node.canonicalColumn}'`,
      );
    }

    // SQL comparisons preserve unknown values instead of treating missing metrics as zero.
    return node.canonicalColumn;
  }

  visitNumber(node: NumberNode): string {
    const paramIdx = this.paramOffset + this.params.length;
    this.params.push(Number(node.value));
    return `$${paramIdx}`;
  }

  visitString(node: StringNode): string {
    const paramIdx = this.paramOffset + this.params.length;
    this.params.push(node.value);
    return `$${paramIdx}`;
  }
}

export interface CompileOptions {
  limit?: number;
  offset?: number;
  sortBy?: string;
  sortOrder?: "ASC" | "DESC";
}

export function compileFormulaToSQL(
  formula: string,
  options: CompileOptions = {},
): CompiledQuery {
  const lexer = new FormulaLexer(formula);
  const tokens = lexer.tokenize();
  const parser = new FormulaParser(tokens);
  const ast = parser.parse();

  const compiler = new ParameterizedSQLCompiler(1);
  const { whereClause, params } = compiler.compile(ast);

  // Validate sort column against whitelist
  const allowedColumns = new Set(
    Object.values(METRIC_WHITELIST).map((m) => m.canonicalColumn),
  );
  allowedColumns.add("market_cap");
  allowedColumns.add("current_price");
  allowedColumns.add("name");
  allowedColumns.add("symbol");

  let sortCol = "market_cap";
  if (options.sortBy && allowedColumns.has(options.sortBy.toLowerCase())) {
    sortCol = options.sortBy.toLowerCase();
  }

  const sortOrder = options.sortOrder === "ASC" ? "ASC" : "DESC";

  const limitParamIdx = params.length + 1;
  const offsetParamIdx = params.length + 2;

  const limit = options.limit !== undefined ? Math.min(options.limit, 100) : 50;
  const offset = options.offset !== undefined ? Math.max(options.offset, 0) : 0;

  const usesTechnicals = whereClause.includes("ct.");
  const fromClause = usesTechnicals
    ? "FROM mv_company_ttm_ratios LEFT JOIN company_technicals ct ON ct.company_id = mv_company_ttm_ratios.company_id"
    : "FROM mv_company_ttm_ratios";
  const techSelect = usesTechnicals
    ? `, ct.rsi_14, ct.sma_50, ct.sma_200, ct.return_1d_pct, ct.return_1m_pct, ct.session_count AS tech_session_count, ct.as_of_date AS tech_as_of_date, ct.price_series_type`
    : "";

  const countSql = `SELECT COUNT(*) as total ${fromClause} WHERE ${whereClause};`;

  const sql = `
    SELECT
      mv_company_ttm_ratios.company_id, symbol, name, sector, industry, current_price, market_cap,
      pe_ratio, price_to_book, book_value, roce, roe, opm_percent,
      roe_profit_basis, roe_profit_period_end, roe_equity_period_end, reporting_basis,
      debt_to_equity, total_debt, interest_coverage, sales_growth_3yr,
      sales_growth_5yr, profit_growth_3yr, profit_growth_5yr, dividend_yield,
      ev_to_ebitda, peg_ratio, ttm_sales, ttm_net_profit, ttm_eps${techSelect}
    ${fromClause}
    WHERE ${whereClause}
    ORDER BY ${sortCol} ${sortOrder} NULLS LAST, symbol ASC
    LIMIT $${limitParamIdx} OFFSET $${offsetParamIdx};
  `;

  return {
    whereClause,
    sql,
    countSql,
    params: [...params, limit, offset],
  };
}
