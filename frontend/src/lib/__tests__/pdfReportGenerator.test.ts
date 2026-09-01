import { describe, expect, it } from "vitest";
import { compileInstitutionalReportData } from "../pdfReportGenerator";
import { makeCompany } from "@/test/fixtures";

describe("pdfReportGenerator", () => {
  it("compiles institutional report data across all 4 pages", () => {
    const company = makeCompany();
    const data = compileInstitutionalReportData(company);

    // Page 1 assertions
    expect(data.page1.symbol).toBe(company.symbol);
    expect(data.page1.name).toBe(company.name);
    expect(data.page1.peRatio).toBeDefined();
    expect(data.page1.roe).toBeDefined();
    expect(data.page1.verdictSummary).toContain(company.symbol);

    // Page 2 assertions
    expect(data.page2.annualStatements.length).toBeGreaterThan(0);
    expect(data.page2.dupontDecomposition.impliedRoe).toBeDefined();
    expect(data.page2.dupontDecomposition.driver).toBeDefined();

    // Page 3 assertions
    expect(data.page3.promoterPct).toBeDefined();
    expect(data.page3.fiiPct).toBeDefined();
    expect(data.page3.institutionalTrend).toBeDefined();

    // Page 4 assertions
    expect(data.page4.forensicChecklist.length).toBeGreaterThan(0);
    expect(data.page4.sebiDisclaimer).toContain("SEBI");
    expect(data.page4.generatedAt).toBeDefined();
  });

  it("handles missing optional forensics, valuation, and forecasts gracefully", () => {
    const company = makeCompany();
    const data = compileInstitutionalReportData(company, null, null, null, null);

    expect(data.page1.piotroskiScore).toBeDefined();
    expect(data.page1.qvgmGrades.quality).toBeDefined();
    expect(data.page4.peerMatrix).toBeDefined();
  });
});
