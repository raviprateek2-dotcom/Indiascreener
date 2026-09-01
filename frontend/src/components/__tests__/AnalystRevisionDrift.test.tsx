import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnalystRevisionDrift } from "../AnalystRevisionDrift";

describe("AnalystRevisionDrift Component", () => {
  it("renders header, sentiment badge, consensus target, and brokerage split", () => {
    render(<AnalystRevisionDrift symbol="INFY" companyName="Infosys Ltd" />);

    expect(
      screen.getByRole("heading", {
        name: /90-Day Earnings Revision Drift & Consensus Trajectory/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Strong Upgrades")).toBeInTheDocument();
    expect(screen.getByText(/Consensus Target Price/i)).toBeInTheDocument();
    expect(screen.getByText(/Brokerage Ratings Split/i)).toBeInTheDocument();
    expect(screen.getByText("26 Buy")).toBeInTheDocument();
  });

  it("renders detailed EPS revision table with period rows", () => {
    render(<AnalystRevisionDrift symbol="INFY" companyName="Infosys Ltd" />);

    expect(screen.getByText("Q2 FY26")).toBeInTheDocument();
    expect(screen.getByText("Q3 FY26")).toBeInTheDocument();
    expect(screen.getByText("FY26E")).toBeInTheDocument();
    expect(screen.getByText("FY27E")).toBeInTheDocument();
  });

  it("switches horizon buttons when clicked", () => {
    render(<AnalystRevisionDrift symbol="INFY" companyName="Infosys Ltd" />);

    const sixtyBtn = screen.getByRole("button", { name: "60D Drift" });
    fireEvent.click(sixtyBtn);
    expect(sixtyBtn).toHaveClass("bg-accent");

    const thirtyBtn = screen.getByRole("button", { name: "30D Drift" });
    fireEvent.click(thirtyBtn);
    expect(thirtyBtn).toHaveClass("bg-accent");
  });
});
