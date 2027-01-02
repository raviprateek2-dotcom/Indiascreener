export type TokenType =
  | "WORD"
  | "NUMBER"
  | "STRING"
  | "AND"
  | "OR"
  | "NOT"
  | "OP_COMP"
  | "OP_ARITH"
  | "LPAREN"
  | "RPAREN"
  | "EOF";

export interface Token {
  type: TokenType;
  value: string;
  position: number;
}

export class FormulaLexer {
  private pos = 0;
  private length: number;

  constructor(private input: string) {
    this.length = input.length;
  }

  tokenize(): Token[] {
    const tokens: Token[] = [];
    while (this.pos < this.length) {
      this.skipWhitespace();
      if (this.pos >= this.length) break;

      const ch = this.input[this.pos];
      if (!ch) break;
      const startPos = this.pos;

      // Check parentheses
      if (ch === "(") {
        tokens.push({ type: "LPAREN", value: "(", position: startPos });
        this.pos++;
        continue;
      }
      if (ch === ")") {
        tokens.push({ type: "RPAREN", value: ")", position: startPos });
        this.pos++;
        continue;
      }

      // Check comparisons
      if (ch === ">" || ch === "<" || ch === "=" || ch === "!") {
        let op = ch;
        this.pos++;
        if (this.pos < this.length && this.input[this.pos] === "=") {
          op += "=";
          this.pos++;
        }
        tokens.push({ type: "OP_COMP", value: op, position: startPos });
        continue;
      }

      // Check arithmetic
      if (ch === "+" || ch === "-" || ch === "*" || ch === "/") {
        tokens.push({ type: "OP_ARITH", value: ch, position: startPos });
        this.pos++;
        continue;
      }

      // Check quoted string
      if (ch === "'" || ch === '"') {
        const quote = ch;
        this.pos++;
        let strVal = "";
        while (this.pos < this.length && this.input[this.pos] !== quote) {
          strVal += this.input[this.pos];
          this.pos++;
        }
        if (this.pos < this.length && this.input[this.pos] === quote) {
          this.pos++; // consume quote
        } else {
          throw new Error(
            `Unterminated string literal starting at position ${startPos}`,
          );
        }
        tokens.push({ type: "STRING", value: strVal, position: startPos });
        continue;
      }

      // Check numbers (or alphanumeric metric tokens like 5yrs, 3yr, 52w)
      const nextCh = this.input[this.pos + 1];
      if (
        this.isDigit(ch) ||
        (ch === "." && nextCh !== undefined && this.isDigit(nextCh))
      ) {
        let numStr = "";
        while (this.pos < this.length) {
          const curr = this.input[this.pos];
          if (!curr || (!this.isDigit(curr) && curr !== ".")) break;
          numStr += curr;
          this.pos++;
        }
        const trailing = this.input[this.pos];
        if (!numStr.includes(".") && trailing && this.isAlpha(trailing)) {
          let word = numStr;
          while (this.pos < this.length) {
            const curr = this.input[this.pos];
            if (
              !curr ||
              (!this.isAlphaNumeric(curr) && curr !== "_" && curr !== "/")
            )
              break;
            word += curr;
            this.pos++;
          }
          tokens.push({ type: "WORD", value: word, position: startPos });
        } else {
          tokens.push({ type: "NUMBER", value: numStr, position: startPos });
        }
        continue;
      }

      // Single word
      if (this.isAlpha(ch)) {
        let word = "";
        while (this.pos < this.length) {
          const curr = this.input[this.pos];
          if (
            !curr ||
            (!this.isAlphaNumeric(curr) && curr !== "_" && curr !== "/")
          )
            break;
          word += curr;
          this.pos++;
        }

        const upper = word.toUpperCase();
        if (upper === "AND") {
          tokens.push({ type: "AND", value: "AND", position: startPos });
        } else if (upper === "OR") {
          tokens.push({ type: "OR", value: "OR", position: startPos });
        } else if (upper === "NOT") {
          tokens.push({ type: "NOT", value: "NOT", position: startPos });
        } else {
          tokens.push({ type: "WORD", value: word, position: startPos });
        }
        continue;
      }

      throw new Error(`Unexpected character '${ch}' at position ${this.pos}`);
    }

    tokens.push({ type: "EOF", value: "", position: this.pos });
    return tokens;
  }

  private skipWhitespace() {
    while (this.pos < this.length) {
      const ch = this.input[this.pos];
      if (!ch || !/\s/.test(ch)) break;
      this.pos++;
    }
  }

  private isDigit(ch: string): boolean {
    return ch >= "0" && ch <= "9";
  }

  private isAlpha(ch: string): boolean {
    return (ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z");
  }

  private isAlphaNumeric(ch: string): boolean {
    return this.isAlpha(ch) || this.isDigit(ch);
  }
}
