import { describe, expect, it } from "vitest";
import { isResearchQuestion } from "../src/lib/research-entry";

describe("home research entry", () => {
  it.each(["TCS", "HDFC Bank", "M&M", "Tata Consultancy Services"])(
    "keeps %s in ticker search",
    (input) => {
      expect(isResearchQuestion(input)).toBe(false);
    },
  );

  it.each([
    "Compare HDFC Bank and ICICI Bank",
    "TCS operating margin?",
    "Show Reliance ROE over five years",
  ])("opens a workspace draft for %s", (input) =>
    expect(isResearchQuestion(input)).toBe(true),
  );
});
