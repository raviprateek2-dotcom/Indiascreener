import { describe, expect, it } from "vitest";
import { caseStudyLesson } from "../src/lib/caseStudyLessons";

type Study = Parameters<typeof caseStudyLesson>[0];
const chart = {
  kind: "bars",
  title: "Example sales",
  unit: "INR_CR",
  note: "Figures use the same period.",
  entries: [
    { label: "Parts", value: 25 },
    { label: "Service", value: 12 },
  ],
} as const;
const block = {
  id: "example",
  title: "Example",
  summary: "",
  metrics: [],
  bullets: [],
};

function study(symbol: string, through: string, withChart = true): Study {
  return {
    symbol,
    companyName: symbol,
    asOfDate: through,
    source: "EXAMPLE",
    accountingBasis: "CONSOLIDATED",
    content: {
      briefingThrough: through,
      executiveSnapshot: [],
      disclaimer: "Fixture",
      blocks: {
        coreThesis: block,
        valueChain: {
          ...block,
          figures: withChart ? [{ ...chart, entries: [...chart.entries] }] : [],
        },
        unitEconomics: block,
        cashEngine: block,
        competitiveMoat: block,
        thesisBreakers: block,
      },
    },
  };
}

describe("case study lessons", () => {
  it("derives a chart-reading lesson without changing the source order", () => {
    const record = study("EXAMPLE", "2026-03-31");
    const lesson = caseStudyLesson(record);
    expect(lesson?.choices[lesson.answer]?.label).toBe(
      "Parts has the higher value",
    );
    expect(
      record.content.blocks.valueChain.figures?.[0]?.entries.map(
        (entry) => entry.label,
      ),
    ).toEqual(["Parts", "Service"]);
  });

  it("requires the matching report and period for editorial lessons", () => {
    const record = study("ABB", "2026-09-30", false);
    expect(caseStudyLesson(record)).toBeUndefined();
    record.content.blocks.unitEconomics.sources = [
      {
        title: "ABB results",
        url: "https://example.test/pressreleaseq32026signed.pdf",
      },
    ];
    expect(caseStudyLesson(record)?.chapter).toBe("challenges");
    record.content.briefingThrough = "2027-03-31";
    expect(caseStudyLesson(record)).toBeUndefined();
  });
});
