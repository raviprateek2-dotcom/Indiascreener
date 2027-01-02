import { describe, it, expect } from "vitest";
import {
  parseIndianApiPayload,
  verifyIndianApiIdentity,
} from "../../src/screener/ingestion/indianApiSync.js";

function registerIndianAPIPayloadParserCases1() {
  it("parses INC/BAL/CAS financial maps, shareholding split, and recentNews", () => {
    const sample = {
      companyName: "State Bank of India",
      industry: "Public Sector Bank",
      companyProfile: {
        companyDescription:
          "State Bank of India is the largest public sector bank in India with nationwide branches.",
      },
      financials: [
        {
          Type: "Annual",
          FiscalYear: "2026",
          EndDate: "2026-03-31",
          stockFinancialMap: {
            INC: [
              { displayName: "Total Revenue", value: "514933" },
              { displayName: "Operating Income", value: "125000" },
              { displayName: "Net Income", value: "85168" },
              { displayName: "Diluted EPS", value: "90.24" },
            ],
            BAL: [{ displayName: "Total Assets", value: "8321176" }],
            CAS: [
              { displayName: "Cash from Operating Activities", value: "45484" },
            ],
          },
        },
        {
          Type: "Interim",
          FiscalYear: "2027",
          EndDate: "2026-09-30",
          stockFinancialMap: {
            INC: [
              { displayName: "Total Revenue", value: "141073" },
              { displayName: "Net Income", value: "25741" },
              { displayName: "Diluted EPS", value: "27.47" },
            ],
            BAL: [],
            CAS: [],
          },
        },
      ],
      shareholding: [
        {
          categoryName: "Promoters",
          categories: [{ holdingDate: "2026-09-30", percentage: "55.45" }],
        },
        {
          categoryName: "FII",
          categories: [{ holdingDate: "2026-09-30", percentage: "11.07" }],
        },
        {
          categoryName: "DII",
          categories: [{ holdingDate: "2026-09-30", percentage: "26.34" }],
        },
        {
          categoryName: "Public",
          categories: [{ holdingDate: "2026-09-30", percentage: "7.14" }],
        },
      ],
      recentNews: [
        {
          headline: "SBI Q2 FY27 results announced",
          date: "2026-11-05",
          url: "https://example.com/sbin-q2",
        },
      ],
    };

    const parsed = parseIndianApiPayload(sample);
    expect(parsed.industry).toBe("Public Sector Bank");
    expect(parsed.annuals).toHaveLength(1);
    expect(parsed.annuals[0]!.sales).toBe(514933);
    expect(parsed.annuals[0]!.netProfit).toBe(85168);
    expect(parsed.annuals[0]!.writableBasis).toBeNull();
    expect(parsed.annuals[0]!.periodProfit).toBeNull();
    expect(parsed.annuals[0]!.totalAssets).toBe(8321176);
    expect(parsed.quarterlies).toHaveLength(1);
    expect(parsed.quarterlies[0]!.periodEnd).toBe("2026-09-30");
    expect(parsed.shareholding).toHaveLength(1);
    expect(parsed.shareholding[0]!.fii).toBe(11.07);
    expect(parsed.shareholding[0]!.dii).toBe(26.34);
    expect(parsed.news).toHaveLength(1);
  });

  it("requires a declared basis, INR-crore units and total period profit before a statement can be written", () => {
    const statement = {
      Type: "Annual",
      EndDate: "2026-03-31",
      ReportingType: "Standalone",
      Currency: "INR",
      Unit: "crore",
      stockFinancialMap: {
        INC: [
          { key: "TotalRevenue", value: 100 },
          { key: "OperatingExpense", value: 50 },
          { key: "OperatingProfit", value: 50 },
          { key: "PBT", value: 45 },
          { key: "NetIncome", value: 30 },
          { key: "ProfitLossForPeriod", value: 35 },
          { key: "EPS", value: 2 },
        ],
      },
    };
    const parsed = parseIndianApiPayload({
      financials: [statement, { ...statement, Unit: "million" }],
    });
    expect(parsed.annuals[0]).toMatchObject({
      writableBasis: "standalone",
      periodProfit: 35,
      netProfit: 30,
    });
    expect(parsed.annuals[1]!.writableBasis).toBeNull();
  });

  it("does not promote ambiguous balance-sheet or weighted-average shares into the company master", () => {
    const parsed = parseIndianApiPayload({
      financials: [
        {
          Type: "Annual",
          EndDate: "2026-03-31",
          stockFinancialMap: {
            BAL: [
              {
                displayName: "Total Common Shares Outstanding",
                value: "4000000",
              },
              {
                displayName: "Diluted Weighted Average Shares",
                value: "6000000",
              },
            ],
          },
        },
      ],
    });
    expect(parsed).not.toHaveProperty("sharesOutstanding");
  });
}

function registerIndianAPIPayloadParserCases2() {
  it("validates NSE, BSE-only, and ISIN identity and rejects mismatches", () => {
    expect(() =>
      verifyIndianApiIdentity(
        { nse_symbol: "TCS", bse_code: "532540", isin: "INE467B01029" },
        "TCS",
        {
          companyProfile: {
            exchangeCodeNse: "TCS",
            exchangeCodeBse: "532540",
            isInId: "INE467B01029",
          },
        },
      ),
    ).not.toThrow();

    expect(() =>
      verifyIndianApiIdentity(
        { nse_symbol: null, bse_code: "506854", isin: "INE639B01023" },
        "TANFACIND",
        {
          companyProfile: {
            exchangeCodeNse: null,
            exchangeCodeBse: "506854",
            isInId: "INE639B01023",
          },
        },
      ),
    ).not.toThrow();

    expect(() =>
      verifyIndianApiIdentity(
        { nse_symbol: null, bse_code: "506854", isin: "INE639B01023" },
        "TANFACIND",
        {
          companyProfile: {
            exchangeCodeNse: null,
            exchangeCodeBse: "999999",
            isInId: "INE639B01023",
          },
        },
      ),
    ).toThrow(/BSE code/);

    expect(() =>
      verifyIndianApiIdentity(
        { nse_symbol: "TCS", bse_code: "532540", isin: "INE467B01029" },
        "TCS",
        { companyProfile: { exchangeCodeNse: "TCS", isInId: "INE000000000" } },
      ),
    ).toThrow(/ISIN/);
  });
}

describe("IndianAPI payload parser", () => {
  registerIndianAPIPayloadParserCases1();
  registerIndianAPIPayloadParserCases2();
});
