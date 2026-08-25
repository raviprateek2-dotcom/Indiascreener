import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { FinancialHealthSummary } from "../FinancialHealthSummary";
import type { FinancialHealth } from "@/lib/types";

describe("FinancialHealthSummary Component", () => {
  it("renders strengths, risk watchouts, and clean governance badge", () => {
    const health: FinancialHealth = {
      symbol: "RELIANCE",
      pros: [
        "Company has delivered a high Return on Equity (ROE) of 24.5%.",
        "Company is virtually debt-free with a Debt-to-Equity ratio of 0.00x.",
      ],
      cons: [
        "Return on Equity (ROE) is currently modest at 8.5%.",
      ],
    };

    render(<FinancialHealthSummary health={health} />);

    expect(screen.getByTestId("financial-health-summary")).toBeInTheDocument();
    expect(
      screen.getByText("Accounting Health & Governance Quality Radar")
    ).toBeInTheDocument();
    expect(screen.getByText("Clean Governance & Solvency")).toBeInTheDocument();
    expect(screen.getByText(/Financial Strengths & Catalysts/i)).toBeInTheDocument();
    expect(screen.getByText(/2 Factors/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Watchout/i)).toBeInTheDocument();
    expect(
      screen.getByText("Company has delivered a high Return on Equity (ROE) of 24.5%.")
    ).toBeInTheDocument();
  });

  it("renders governance watchout badge when pledge or encumbrance is present in cons", () => {
    const health: FinancialHealth = {
      symbol: "XYZ",
      pros: ["High institutional backing: FIIs & DIIs hold 35%."],
      cons: ["High promoter pledge of 28.5% indicates elevated encumbrance risk."],
    };

    render(<FinancialHealthSummary health={health} />);

    expect(
      screen.getByText("Governance Watchouts Flagged")
    ).toBeInTheDocument();
  });

  it("returns null when pros and cons are both empty", () => {
    const health: FinancialHealth = {
      symbol: "EMPTY",
      pros: [],
      cons: [],
    };

    const { container } = render(<FinancialHealthSummary health={health} />);
    expect(container.firstChild).toBeNull();
  });
});
