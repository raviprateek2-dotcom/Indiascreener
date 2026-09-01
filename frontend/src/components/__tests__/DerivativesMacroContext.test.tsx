import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DerivativesMacroContext } from "../DerivativesMacroContext";

describe("DerivativesMacroContext Component", () => {
  it("renders header, OI build-up badge, PCR, and Max Pain for FO stock", () => {
    render(<DerivativesMacroContext symbol="INFY" companyName="Infosys Ltd" />);

    expect(
      screen.getByRole("heading", {
        name: /F&O Open Interest & Institutional Derivatives Sentiment/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Long Build-Up")).toBeInTheDocument();
    expect(screen.getByText("NSE F&O Active")).toBeInTheDocument();
    expect(screen.getByText(/PCR \(Open Interest\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Max Pain Strike/i)).toBeInTheDocument();
  });

  it("renders strike-wise Open Interest distribution rows", () => {
    render(<DerivativesMacroContext symbol="INFY" companyName="Infosys Ltd" />);

    expect(
      screen.getByText(/Strike-Wise Call vs Put Open Interest Distribution/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText("₹1460").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("₹1500")).toBeInTheDocument();
  });

  it("renders fallback message for non-FO eligible stocks", () => {
    render(
      <DerivativesMacroContext
        symbol="SMESTOCK"
        companyName="Small Tech Ltd"
        data={{
          isFoEligible: false,
          spotPrice: 200,
          futuresPrice: 200,
          futuresBasis: 0,
          pcrVolume: 0,
          pcrOi: 0,
          maxPainStrike: 0,
          distanceToMaxPainPct: 0,
          oiBuildUpType: "Neutral",
          totalFuturesOiLakhs: 0,
          futuresOiChangePct: 0,
          rolloverPct: 0,
          rollover3mAvgPct: 0,
          lotSize: 0,
          expiryDate: "2026-09-24",
          strikes: [],
        }}
      />,
    );

    expect(
      screen.getByText(/is currently not part of the NSE F&O/i),
    ).toBeInTheDocument();
  });
});
