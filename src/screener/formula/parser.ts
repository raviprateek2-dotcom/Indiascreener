import type { Token } from "./lexer.js";
import type { ASTNode, BinaryOperator } from "./ast.js";
import {
  BinaryOpNode,
  UnaryOpNode,
  MetricNode,
  NumberNode,
  StringNode,
  calculateASTDepth,
  calculateASTNodeCount,
} from "./ast.js";
import { lookupMetric } from "./metrics.js";

export const MAX_AST_DEPTH = 10;
export const MAX_AST_NODES = 50;

export class FormulaParser {
  private current = 0;

  constructor(private tokens: Token[]) {}

  parse(): ASTNode {
    if (this.isAtEnd()) {
      throw new Error("Empty formula expression");
    }

    const ast = this.parseOr();

    if (!this.isAtEnd()) {
      const token = this.peek();
      throw new Error(
        `Unexpected token '${token.value}' at position ${token.position}`,
      );
    }

    // Safety guards
    const depth = calculateASTDepth(ast);
    if (depth > MAX_AST_DEPTH) {
      throw new Error(
        `Formula expression exceeded maximum allowed depth of ${MAX_AST_DEPTH} (got ${depth})`,
      );
    }

    const nodeCount = calculateASTNodeCount(ast);
    if (nodeCount > MAX_AST_NODES) {
      throw new Error(
        `Formula expression exceeded maximum allowed complexity of ${MAX_AST_NODES} nodes (got ${nodeCount})`,
      );
    }

    return ast;
  }

  private parseOr(): ASTNode {
    let expr = this.parseAnd();

    while (this.match("OR")) {
      const operator = "OR";
      const right = this.parseAnd();
      expr = new BinaryOpNode(operator, expr, right);
    }

    return expr;
  }

  private parseAnd(): ASTNode {
    let expr = this.parseNot();

    while (this.match("AND")) {
      const operator = "AND";
      const right = this.parseNot();
      expr = new BinaryOpNode(operator, expr, right);
    }

    return expr;
  }

  private parseNot(): ASTNode {
    if (this.match("NOT")) {
      const operand = this.parseNot();
      return new UnaryOpNode("NOT", operand);
    }
    return this.parseComparison();
  }

  private parseComparison(): ASTNode {
    let expr = this.parseAdditive();

    while (this.peek().type === "OP_COMP") {
      const opToken = this.advance();
      const operator = opToken.value as BinaryOperator;
      const right = this.parseAdditive();
      expr = new BinaryOpNode(operator, expr, right);
    }

    return expr;
  }

  private parseAdditive(): ASTNode {
    let expr = this.parseMultiplicative();

    while (
      this.peek().type === "OP_ARITH" &&
      (this.peek().value === "+" || this.peek().value === "-")
    ) {
      const opToken = this.advance();
      const operator = opToken.value as BinaryOperator;
      const right = this.parseMultiplicative();
      expr = new BinaryOpNode(operator, expr, right);
    }

    return expr;
  }

  private parseMultiplicative(): ASTNode {
    let expr = this.parsePrimary();

    while (
      this.peek().type === "OP_ARITH" &&
      (this.peek().value === "*" || this.peek().value === "/")
    ) {
      const opToken = this.advance();
      const operator = opToken.value as BinaryOperator;
      const right = this.parsePrimary();
      expr = new BinaryOpNode(operator, expr, right);
    }

    return expr;
  }

  private parsePrimary(): ASTNode {
    const token = this.peek();

    if (this.match("LPAREN")) {
      const expr = this.parseOr();
      this.consume("RPAREN", "Expected ')' after grouping expression");
      return expr;
    }

    if (this.match("NUMBER")) {
      return new NumberNode(token.value);
    }

    if (this.match("STRING")) {
      return new StringNode(token.value);
    }

    if (this.peek().type === "WORD") {
      for (let len = 6; len >= 1; len--) {
        const words: string[] = [];
        let valid = true;
        for (let i = 0; i < len; i++) {
          const idx = this.current + i;
          if (idx < this.tokens.length && this.tokens[idx]?.type === "WORD") {
            const val = this.tokens[idx]?.value;
            if (val) words.push(val);
          } else {
            valid = false;
            break;
          }
        }
        if (valid && words.length > 0) {
          const combined = words.join(" ");
          const metricDef = lookupMetric(combined);
          if (metricDef) {
            this.current += len;
            return new MetricNode(
              combined,
              metricDef.canonicalColumn,
              metricDef.dataType,
            );
          }
        }
      }

      const wordToken = this.advance();
      throw new Error(
        `Unknown financial metric '${wordToken.value}'. Please use valid Screener.in metrics.`,
      );
    }

    throw new Error(
      `Unexpected token '${token.value}' at position ${token.position}`,
    );
  }

  private match(...types: string[]): boolean {
    for (const type of types) {
      if (this.check(type)) {
        this.advance();
        return true;
      }
    }
    return false;
  }

  private consume(type: string, message: string): Token {
    if (this.check(type)) return this.advance();
    const token = this.peek();
    throw new Error(`${message} at position ${token.position}`);
  }

  private check(type: string): boolean {
    if (this.isAtEnd()) return false;
    return this.peek().type === type;
  }

  private advance(): Token {
    if (!this.isAtEnd()) this.current++;
    return this.previous();
  }

  private isAtEnd(): boolean {
    return this.peek().type === "EOF";
  }

  private peek(): Token {
    const t = this.tokens[this.current];
    return t || { type: "EOF", value: "", position: 0 };
  }

  private previous(): Token {
    const t = this.tokens[this.current - 1];
    return t || { type: "EOF", value: "", position: 0 };
  }
}
