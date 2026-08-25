import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { ShareholdingTrend } from "../ShareholdingTrend";
import { ThemeProvider } from "../ThemeProvider";
import type { Shareholding } from "@/lib/types";

function renderWithTheme(ui: React.ReactElement) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

const mockMultiQuarterShareholding: Shareholding = {
  promoter_pledge_flagged: true,
  promoter_pledge_flag_threshold_pct: 20.0,
  trend: [
    {
      as_of_date: "2023-06-30",
      promoter_pct: 55.0,
      fii_pct: 18.0,
      dii_pct: 12.0,
      public_pct: 15.0,
      promoter_pledge_pct: 2.5,
    },
    {
      as_of_date: "2023-09-30",
      promoter_pct: 55.0,
      fii_pct: 18.5,
      dii_pct: 12.5,
      public_pct: 14.0,
      promoter_pledge_pct: 2.0,
    },
    {
      as_of_date: "2023-12-31",
      promoter_pct: 54.8,
      fii_pct: 19.0,
      dii_pct: 13.0,
      public_pct: 13.2,
      promoter_pledge_pct: 1.8,
    },
    {
      as_of_date: "2024-03-31",
      promoter_pct: 54.5,
      fii_pct: 19.8,
      dii_pct: 13.5,
      public_pct: 12.2,
      promoter_pledge_pct: 1.5,
    },
    {
      as_of_date: "2024-06-30",
      promoter_pct: 54.0,
      fii_pct: 20.5,
      dii_pct: 14.0,
      public_pct: 11.5,
      promoter_pledge_pct: 1.0,
    },
  ],
};

describe("ShareholdingTrend Enhanced Component", () => {
  it("renders multi-quarter shareholding studio and sequential QoQ deltas", () => {
    renderWithTheme(<ShareholdingTrend shareholding={mockMultiQuarterShareholding} />);

    expect(screen.getByTestId("shareholding-studio")).toBeInTheDocument();
    expect(screen.getByText(/Shareholding Pattern & Institutional Ownership/i)).toBeInTheDocument();
    expect(screen.getByText(/5 Quarters Monitored/i)).toBeInTheDocument();

    // Latest FII = 20.50%, Prev = 19.80% -> +0.70% QoQ
    expect(screen.getByText("+0.70% QoQ")).toBeInTheDocument();

    // Latest DII = 14.00%, Prev = 13.50% -> +0.50% QoQ
    expect(screen.getByText("+0.50% QoQ")).toBeInTheDocument();
  });

  it("calculates trailing 4-quarter institutional accumulation accurately", () => {
    renderWithTheme(<ShareholdingTrend shareholding={mockMultiQuarterShareholding} />);

    // Trailing 4 quarters shift:
    // FII: 20.5 - 18.0 = +2.50%
    // DII: 14.0 - 12.0 = +2.00%
    // Total Institutional Delta = +4.50%
    expect(screen.getByText("+4.50%")).toBeInTheDocument();
    expect(screen.getByText("Institutional Accumulation")).toBeInTheDocument();
  });

  it("audits promoter pledge encumbrance and calculates unencumbered stake", () => {
    renderWithTheme(<ShareholdingTrend shareholding={mockMultiQuarterShareholding} />);

    // Latest promoter = 54.0%, pledge = 1.0%
    // Unencumbered = 54.0 * (1 - 0.01) = 53.46%
    expect(screen.getByText(/Promoter Pledge Encumbrance Audit/i)).toBeInTheDocument();
    expect(screen.getByText("1.00% Pledged")).toBeInTheDocument();
    expect(screen.getByText("Minimal Pledge (<5%)")).toBeInTheDocument();
    expect(screen.getByText("53.46%")).toBeInTheDocument();
  });

  it("renders chronological quarter-by-quarter history matrix table", () => {
    renderWithTheme(<ShareholdingTrend shareholding={mockMultiQuarterShareholding} />);

    expect(screen.getByText("Quarter-by-Quarter Shareholding History")).toBeInTheDocument();
    expect(screen.getAllByText("30 Jun 2024").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("31 Mar 2024").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("31 Dec 2023").length).toBeGreaterThanOrEqual(1);
  });

  it("correctly identifies high risk pledge alert when pledge > 20%", () => {
    const highPledgeData: Shareholding = {
      promoter_pledge_flagged: true,
      promoter_pledge_flag_threshold_pct: 20.0,
      trend: [
        {
          as_of_date: "2024-03-31",
          promoter_pct: 60.0,
          fii_pct: 10.0,
          dii_pct: 10.0,
          public_pct: 20.0,
          promoter_pledge_pct: 28.5,
        },
        {
          as_of_date: "2024-06-30",
          promoter_pct: 60.0,
          fii_pct: 10.0,
          dii_pct: 10.0,
          public_pct: 20.0,
          promoter_pledge_pct: 35.0,
        },
      ],
    };

    renderWithTheme(<ShareholdingTrend shareholding={highPledgeData} />);
    expect(screen.getByText("High Pledge Alert (>20%)")).toBeInTheDocument();
    expect(screen.getByText("35.00% Pledged")).toBeInTheDocument();
  });
});
