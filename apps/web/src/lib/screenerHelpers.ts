import { SCREENER_4Q_PROFILES } from "./screener4q";

export function screenerSelection(mode: string | null, formula: string | null) {
  const selected = SCREENER_4Q_PROFILES.find((profile) => profile.id === mode);
  const profile =
    selected ??
    SCREENER_4Q_PROFILES.find((item) => item.id === "mature_investor")!;
  return {
    profile,
    formula: formula || profile.defaultFormula,
    hasSelection: Boolean(formula || selected),
  };
}

export const SEARCH_ALIASES: Record<string, string> = {
  RIL: "RELIANCE",
  HUL: "HINDUNILVR",
  "L&T": "LT",
  HDFC: "HDFCBANK",
  SBI: "SBIN",
  INFOSYS: "INFY",
  AIRTEL: "BHARTIARTL",
};

export function normalizeSearchQuery(query: string): string {
  const trimmed = query.trim();
  if (!trimmed) return "";
  return SEARCH_ALIASES[trimmed.toUpperCase()] || trimmed;
}

export function validateFormulaSyntax(formula: string): string | null {
  const f = formula.trim();
  if (!f) return "Enter a screening formula.";
  let depth = 0;
  for (const ch of f) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth < 0) return 'Unmatched closing parenthesis ")".';
  }
  if (depth !== 0) return 'Unclosed "(" parenthesis.';
  if (!/(>=|<=|>|<|=)/.test(f))
    return "Include a comparison operator (>, <, >=, <=, =).";
  return null;
}

export function relaxFormulaThreshold(formula: string): string {
  const match = formula.match(/([<>]=?)\s*(\d+(?:\.\d+)?)/);
  if (!match) return formula;
  const op = match[1]!;
  const num = Number(match[2]);
  const relaxed = op.startsWith(">")
    ? Math.max(0, Math.round(num * 0.6))
    : Math.round(num * 1.5);
  return formula.replace(match[0], `${op} ${relaxed}`);
}
