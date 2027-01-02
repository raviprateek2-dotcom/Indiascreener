import { describe, expect, it } from "vitest";
import { parseXbrlFacts } from "../../src/screener/ingestion/xbrlFacts.js";

const ctx = (id: string, period: string) =>
  `<xbrli:context id="${id}"><xbrli:entity><xbrli:identifier scheme="test">TEST</xbrli:identifier></xbrli:entity><xbrli:period>${period}</xbrli:period></xbrli:context>`;
const dur = (start: string, end: string) =>
  `<xbrli:startDate>${start}</xbrli:startDate><xbrli:endDate>${end}</xbrli:endDate>`;
const fact = (tag: string, context: string, value: string, unit = "INR") =>
  `<f:${tag} contextRef="${context}" unitRef="${unit}">${value}</f:${tag}>`;
const wrap = (
  body: string,
) => `<xbrli:xbrl xmlns:xbrli="http://www.xbrl.org/2003/instance" xmlns:iso="http://www.xbrl.org/2003/iso4217" xmlns:f="urn:test:taxonomy" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <xbrli:unit id="INR"><xbrli:measure>iso:INR</xbrli:measure></xbrli:unit>
  <xbrli:unit id="USD"><xbrli:measure>iso:USD</xbrli:measure></xbrli:unit>
  <xbrli:unit id="EPS"><xbrli:divide><xbrli:unitNumerator><xbrli:measure>iso:INR</xbrli:measure></xbrli:unitNumerator><xbrli:unitDenominator><xbrli:measure>xbrli:shares</xbrli:measure></xbrli:unitDenominator></xbrli:divide></xbrli:unit>
  ${body}</xbrli:xbrl>`;

describe("XBRL filing evidence", () => {
  it("uses exact dates, duration, currency and the independently reported balance-sheet totals", () => {
    const xml = wrap(
      ctx("Q", dur("2025-01-01", "2025-03-31")) +
        ctx("A", dur("2024-04-01", "2025-03-31")) +
        ctx("I", "<xbrli:instant>2025-03-31</xbrli:instant>") +
        fact("RevenueFromOperations", "Q", "150000000") +
        fact("RevenueFromOperations", "A", "600000000") +
        fact("Assets", "I", "18012000000") +
        fact("EquityAndLiabilities", "I", "18012000000") +
        fact("Borrowings", "I", "0") +
        fact("EPS", "A", "12.34", "EPS"),
    );
    const parsed = parseXbrlFacts(xml)!;
    expect(
      parsed.context("2025-03-31", "quarter", "RevenueFromOperations"),
    ).toBe("Q");
    expect(
      parsed.context("2025-03-31", "annual", "RevenueFromOperations"),
    ).toBe("A");
    expect(parsed.context("2025-03-31", "instant", "Assets")).toBe("I");
    expect(parsed.fact("Assets", "I")?.toString()).toBe("18012000000");
    expect(parsed.fact("EquityAndLiabilities", "I")?.toString()).toBe(
      "18012000000",
    );
    expect(parsed.fact("Borrowings", "I")?.toString()).toBe("0");
    expect(parsed.fact("OtherLiabilities", "I")).toBeNull();
    expect(parsed.fact("EPS", "A", "eps")?.toString()).toBe("12.34");
    expect(parsed.fact("EPS", "A")).toBeNull();
    expect(
      parsed.context("2025-03-30", "annual", "RevenueFromOperations"),
    ).toBeNull();
  });
  it("rejects conflicting facts, unknown units, nil, malformed numbers and wrong durations", () => {
    const xml = wrap(
      ctx("FourD", dur("2024-10-01", "2025-03-31")) +
        fact("RevenueFromOperations", "FourD", "100") +
        fact("RevenueFromOperations", "FourD", "101") +
        fact("Assets", "FourD", "7", "USD") +
        fact("Expenses", "FourD", "12junk") +
        '<f:TaxExpense xsi:nil="true" contextRef="FourD" unitRef="INR"/>',
    );
    const parsed = parseXbrlFacts(xml)!;
    expect(parsed.fact("RevenueFromOperations", "FourD")).toBeNull();
    expect(
      parsed.context("2025-03-31", "annual", "RevenueFromOperations"),
    ).toBeNull();
    expect(parsed.fact("Assets", "FourD")).toBeNull();
    expect(parsed.fact("Expenses", "FourD")).toBeNull();
    expect(parsed.fact("TaxExpense", "FourD")).toBeNull();
    expect(
      parseXbrlFacts(
        '<!DOCTYPE x [<!ENTITY foo SYSTEM "file:///etc/passwd">]><x/>',
      ),
    ).toBeNull();
    expect(parseXbrlFacts("<bad>")).toBeNull();
  });
  it("rejects a full-year label with a valid fact but only a half-year duration", () => {
    const parsed = parseXbrlFacts(
      wrap(
        ctx("FourD", dur("2024-10-01", "2025-03-31")) +
          fact("RevenueFromOperations", "FourD", "100"),
      ),
    )!;
    expect(
      parsed.context("2025-03-31", "annual", "RevenueFromOperations"),
    ).toBeNull();
  });
});
