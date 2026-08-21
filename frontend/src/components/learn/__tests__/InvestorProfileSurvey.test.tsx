import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { InvestorProfileSurvey } from "../InvestorProfileSurvey";

describe("InvestorProfileSurvey", () => {
  it("renders the initial survey question and step indicator", () => {
    render(<InvestorProfileSurvey />);

    expect(screen.getByText("Investor Risk & Strategy Archetype Survey")).toBeInTheDocument();
    expect(screen.getByText("Step 1 of 5")).toBeInTheDocument();
    expect(screen.getByText(/What is your primary investment time horizon/i)).toBeInTheDocument();
  });

  it("progresses through all questions and outputs archetype result with asset allocation", () => {
    render(<InvestorProfileSurvey />);

    // Answer Q1
    fireEvent.click(screen.getByText(/3 to 7 years \(Core Compounding\)/i));

    // Answer Q2
    fireEvent.click(screen.getByText(/Hold patiently according to my long-term thesis/i));

    // Answer Q3
    fireEvent.click(screen.getByText(/High long-term capital compounding/i));

    // Answer Q4
    fireEvent.click(screen.getByText(/I dissect 10-year financials: DuPont ROE/i));

    // Answer Q5
    fireEvent.click(screen.getByText(/40% to 60% in high-growth Mid & Small-Caps/i));

    // Check Results view
    expect(screen.getByText("Recommended Allocation")).toBeInTheDocument();
    expect(screen.getByText("Recommended Learning Track")).toBeInTheDocument();
    expect(screen.getByText("Tailored Screening Query")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /↺ Retake Survey/i })).toBeInTheDocument();
  });
});
