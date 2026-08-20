import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FundOverlapXRay } from "../FundOverlapXRay";

describe("FundOverlapXRay Component", () => {
  it("renders with default preset and displays overlap percentage", () => {
    render(<FundOverlapXRay />);
    expect(screen.getByText("🔬 Mutual Fund Portfolio Overlap X-Ray")).toBeInTheDocument();
    expect(screen.getByText("Parag Parikh Flexi Cap Fund")).toBeInTheDocument();
    expect(screen.getByText("HDFC Flexi Cap Fund")).toBeInTheDocument();
    expect(screen.getByText("28.4%")).toBeInTheDocument();
    expect(screen.getByText(/Moderate Overlap/i)).toBeInTheDocument();
  });

  it("switches to small cap pair preset on button click", () => {
    render(<FundOverlapXRay />);
    const smallCapBtn = screen.getByText("Small Cap Pair");
    fireEvent.click(smallCapBtn);
    expect(screen.getByText("Nippon India Small Cap Fund")).toBeInTheDocument();
    expect(screen.getByText("Quant Small Cap Fund")).toBeInTheDocument();
    expect(screen.getByText("14.2%")).toBeInTheDocument();
    expect(screen.getByText(/Low Overlap/i)).toBeInTheDocument();
  });
});
