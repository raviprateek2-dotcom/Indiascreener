import { describe, expect, it } from "vitest";
import { compileFormulaToSQL } from "../../src/screener/formula/compiler.js";

describe("WS6: 200-query screener correctness & fuzz suite", () => {
  const fields = [
    "Market Capitalization",
    "Return on capital employed",
    "Return on equity",
    "Price to Earning",
    "Debt to equity",
    "OPM",
    "Dividend yield",
    "Current price",
    "ROCE",
    "ROE",
  ];
  const ops = [">", "<", ">=", "<=", "="];
  const vals = [5, 10, 15, 25, 50, 100, 500, 1000, 5000];

  it("compiles 150 valid single and multi-clause AST queries safely with parameterized SQL", () => {
    let compiledCount = 0;
    for (let i = 0; i < 150; i++) {
      const f1 = fields[i % fields.length]!;
      const f2 = fields[(i + 3) % fields.length]!;
      const op1 = ops[i % ops.length]!;
      const op2 = ops[(i + 2) % ops.length]!;
      const v1 = vals[i % vals.length]!;
      const v2 = vals[(i + 4) % vals.length]!;
      const connector = i % 3 === 0 ? "OR" : "AND";
      const formula =
        i % 5 === 0
          ? `(${f1} + 0) ${op1} ${v1} ${connector} ${f2} ${op2} ${v2}`
          : `${f1} ${op1} ${v1} ${connector} ${f2} ${op2} ${v2}`;

      const res = compileFormulaToSQL(formula, {
        limit: 25,
        offset: (i % 4) * 25,
      });
      expect(res.sql).toContain("WHERE");
      expect(res.params.length).toBeGreaterThanOrEqual(4);
      expect(res.whereClause).not.toMatch(/;\s*DROP/i);
      compiledCount++;
    }
    expect(compiledCount).toBe(150);
  });

  it("rejects 50 malformed, unwhitelisted, and SQL-injection fuzz queries cleanly", () => {
    const fuzzInputs = [
      "",
      "   ",
      "ROCE >",
      "> 10",
      "((ROCE > 10)",
      "ROCE > 10))",
      "UNKNOWN_METRIC > 10",
      "ROCE > 10; DROP TABLE companies;--",
      "1=1 OR password_hash IS NOT NULL",
      "ROCE > NaN",
      "ROCE > Infinity",
    ];
    for (let i = fuzzInputs.length; i < 50; i++) {
      fuzzInputs.push(`BadField_${i} > ${i} AND (${"x".repeat((i % 10) + 1)})`);
    }
    expect(fuzzInputs.length).toBe(50);

    for (const bad of fuzzInputs) {
      expect(() => compileFormulaToSQL(bad)).toThrow();
    }
  });
});
