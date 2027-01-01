export const RESEARCH_PATH = "/research";

export const RESEARCH_STARTERS = [
  {
    label: "Compare HDFC Bank and ICICI Bank",
    question: "Compare HDFC Bank and ICICI Bank on ROE and valuation.",
  },
  {
    label: "Find a TCS filing",
    question: "What did TCS say about operating margin in its latest filing?",
  },
  {
    label: "Chart Reliance profitability",
    question: "Show Reliance ROE over the last five years.",
  },
];

const DRAFT_KEY = "indiscreener_ask_draft";

export function readResearchDraft() {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeResearchDraft(value: string) {
  try {
    if (value) sessionStorage.setItem(DRAFT_KEY, value);
    else sessionStorage.removeItem(DRAFT_KEY);
  } catch {
    // The composer still works when storage is unavailable.
  }
}

export function isResearchQuestion(value: string) {
  const text = value.trim();
  return (
    /\?$/.test(text) ||
    /^(compare|explain|show|summari[sz]e|analyse|analyze|find|what|which|how|why|when|did|does|is|are)\b\s+\S+\s+\S+/i.test(
      text,
    )
  );
}
