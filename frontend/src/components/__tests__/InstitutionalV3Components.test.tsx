import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ReverseDcfCalculator } from "../ReverseDcfCalculator";
import { ForensicRedFlagRadar } from "../ForensicRedFlagRadar";

describe("ReverseDcfCalculator Component", () => {
  it("renders market price, priced-in implied growth, and sensitivity sliders", () => {
    render(
      <ReverseDcfCalculator
        symbol="TCS"
        name="Tata Consultancy Services Ltd"
        cmp={4250}
        freeCashFlowCr={45000}
        sharesOutstandingCr={361}
        historical3yGrowth={14.2}
      />
    );

    expect(screen.getByText("Reverse DCF Valuation Engine")).toBeInTheDocument();
    expect(screen.getByText("Market-Implied FCF Growth Rate")).toBeInTheDocument();
    expect(screen.getByText(/What 10-year Free Cash Flow growth is/i)).toBeInTheDocument();
    expect(screen.getByText("Priced-In 10Y FCF Growth")).toBeInTheDocument();
    expect(screen.getByText("Assumed Cost of Capital (WACC)")).toBeInTheDocument();
    expect(screen.getByText("Adjust Valuation Parameters")).toBeInTheDocument();
  });

  it("updates implied growth when discount rate slider changes", () => {
    render(
      <ReverseDcfCalculator
        symbol="INFY"
        name="Infosys Ltd"
        cmp={1850}
        freeCashFlowCr={22000}
        sharesOutstandingCr={415}
        historical3yGrowth={11.0}
      />
    );

    const discountSlider = screen.getAllByRole("slider")[0];
    fireEvent.change(discountSlider, { target: { value: "13" } });

    expect(screen.getAllByText("13%").length).toBeGreaterThan(0);
  });
});

describe("ForensicRedFlagRadar Component", () => {
  it("renders forensic governance health score and diagnostic checks", () => {
    render(
      <ForensicRedFlagRadar
        symbol="TCS"
        name="Tata Consultancy Services Ltd"
        threeYearCumulativeOcfCr={125000}
        threeYearCumulativePatCr={120000}
        contingentLiabilitiesCr={5000}
        netWorthCr={100000}
        promoterPledgePct={0}
        promoterHoldingPct={72.3}
        workingCapitalDays={42}
        altmanZScore={12.4}
        piotroskiScore={9}
      />
    );

    expect(screen.getByText("Forensic Governance & Earnings Radar")).toBeInTheDocument();
    expect(screen.getByText("Forensic Health Scorecard")).toBeInTheDocument();
    expect(screen.getByText("Pristine Governance")).toBeInTheDocument();
    expect(screen.getByText(/Cash Flow vs Net Profit/i)).toBeInTheDocument();
    expect(screen.getByText(/Promoter Pledged Shares/i)).toBeInTheDocument();
  });

  it("filters checks when watchout tab is clicked", () => {
    render(
      <ForensicRedFlagRadar
        symbol="RISKY"
        name="High Risk Corp"
        threeYearCumulativeOcfCr={200}
        threeYearCumulativePatCr={1000}
        contingentLiabilitiesCr={800}
        netWorthCr={1000}
        promoterPledgePct={45}
        promoterHoldingPct={51}
        workingCapitalDays={180}
        altmanZScore={1.2}
        piotroskiScore={3}
      />
    );

    expect(screen.getByText("High Risk Red Flags")).toBeInTheDocument();

    const watchoutTab = screen.getByRole("button", { name: /Watchouts/i });
    fireEvent.click(watchoutTab);

    expect(screen.getAllByText(/High Red Flag/i).length).toBeGreaterThan(0);
  });
});
