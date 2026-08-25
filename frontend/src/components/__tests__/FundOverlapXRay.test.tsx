import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FundOverlapXRay } from "../FundOverlapXRay";

describe("FundOverlapXRay Component", () => {
  it("renders with default preset and displays overlap percentage", () => {
    render(<FundOverlapXRay />);
    expect(screen.getByText(/Mutual Fund Portfolio Overlap/i)).toBeInTheDocument();
    expect(screen.getAllByText("Parag Parikh Flexi Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("HDFC Flexi Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("28.4%")).toBeInTheDocument();
    expect(screen.getByText(/Moderate Overlap/i)).toBeInTheDocument();
  });

  it("switches to small cap pair preset on button click", () => {
    render(<FundOverlapXRay />);
    const smallCapBtn = screen.getByRole("button", { name: "Small Cap" });
    fireEvent.click(smallCapBtn);
    expect(screen.getAllByText("Nippon India Small Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Quant Small Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("14.2%")).toBeInTheDocument();
    expect(screen.getByText(/Low Overlap/i)).toBeInTheDocument();
  });
});
