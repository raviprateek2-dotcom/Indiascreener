import { describe, it, expect } from "vitest";
import { FormulaLexer } from "../../src/screener/formula/lexer.js";
import {
  FormulaParser,
  MAX_AST_DEPTH,
} from "../../src/screener/formula/parser.js";
import { compileFormulaToSQL } from "../../src/screener/formula/compiler.js";

describe("Screener Formula Lexer & Parser", () => {
  it("tokenizes simple comparison formula", () => {
    const lexer = new FormulaLexer("ROCE > 20 AND Debt to equity < 0.5");
    const tokens = lexer.tokenize();
    expect(tokens.map((t) => t.type)).toEqual([
      "WORD",
      "OP_COMP",
      "NUMBER",
      "AND",
      "WORD",
      "WORD",
      "WORD",
      "OP_COMP",
      "NUMBER",
      "EOF",
    ]);
  });

  it("parses multi-clause financial expressions with correct AST precedence", () => {
    const formula =
      "ROCE > 20 AND Return on equity > 15 OR Debt to equity < 0.2";
    const query = compileFormulaToSQL(formula);
    expect(query.whereClause).toBe(
      "(((roce > $1) AND (roe > $2)) OR (debt_to_equity < $3))",
    );
    expect(query.params.slice(0, 3)).toEqual([20, 15, 0.2]);
  });

  it("compiles formulas with parentheses for grouping", () => {
    const formula =
      "(ROCE > 20 OR Return on equity > 18) AND Debt to equity < 0.5";
    const query = compileFormulaToSQL(formula);
    expect(query.whereClause).toBe(
      "(((roce > $1) OR (roe > $2)) AND (debt_to_equity < $3))",
    );
    expect(query.params.slice(0, 3)).toEqual([20, 18, 0.5]);
  });

  it("leaves unavailable numeric facts unknown under comparisons and negation", () => {
    const { whereClause } = compileFormulaToSQL(
      "NOT (Return on equity > 10) AND Debt to equity < 0.5",
    );
    expect(whereClause).toBe("((NOT (roe > $1)) AND (debt_to_equity < $2))");
  });

  it("rejects unknown financial metrics to prevent arbitrary column access", () => {
    expect(() => {
      compileFormulaToSQL("UNKNOWN_METRIC > 100");
    }).toThrow(/Unknown financial metric/);
  });

  it("rejects SQL injection attempts in formula input", () => {
    expect(() => {
      compileFormulaToSQL("ROCE > 20; DROP TABLE companies;--");
    }).toThrow(/Unexpected character/);
  });

  it("rejects deeply nested expressions exceeding safety limits", () => {
    let deepFormula = "ROCE > 1";
    for (let i = 0; i < MAX_AST_DEPTH + 2; i++) {
      deepFormula = `(${deepFormula} AND ROCE > ${i})`;
    }
    expect(() => {
      compileFormulaToSQL(deepFormula);
    }).toThrow(/exceeded maximum allowed depth/);
  });

  it("compiles alphanumeric horizon metrics like Sales growth 5yrs and Profit growth 3yr", () => {
    const compiled = compileFormulaToSQL(
      "Sales growth 5yrs > 15 AND Profit growth 3yr > 10 AND ROCE > 22",
    );
    expect(compiled.whereClause).toContain("sales_growth_5yr");
    expect(compiled.whereClause).toContain("profit_growth_3yr");
    expect(compiled.whereClause).toContain("roce");
  });

  it("compiles technical screening metrics joined from company_technicals", () => {
    const compiled = compileFormulaToSQL(
      "RSI14 > 50 AND SMA50 > 0 AND Technical History Days >= 50",
    );
    expect(compiled.whereClause).toContain("ct.rsi_14");
    expect(compiled.whereClause).toContain("ct.sma_50");
    expect(compiled.whereClause).toContain("ct.session_count");
    expect(compiled.sql).toContain("LEFT JOIN company_technicals ct");
  });
});
