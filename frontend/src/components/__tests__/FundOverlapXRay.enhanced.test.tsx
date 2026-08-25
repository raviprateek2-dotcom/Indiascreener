import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { FundOverlapXRay } from "../FundOverlapXRay";

describe("FundOverlapXRay Enhanced Component", () => {
  it("renders default flexi-cap pair and displays overlap score", () => {
    render(<FundOverlapXRay />);

    expect(screen.getByText(/Mutual Fund Portfolio Overlap & Factor X-Ray/i)).toBeInTheDocument();
    expect(screen.getAllByText("Parag Parikh Flexi Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("HDFC Flexi Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("28.4%")).toBeInTheDocument();
    expect(screen.getByText("Moderate Overlap (20–40%)")).toBeInTheDocument();
  });

  it("switches to Small Cap and Index presets and updates allocations", () => {
    render(<FundOverlapXRay />);

    // Switch to Small Cap Pair
    const smallCapBtn = screen.getByRole("button", { name: "Small Cap" });
    fireEvent.click(smallCapBtn);

    expect(screen.getAllByText("Nippon India Small Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("Quant Small Cap Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("14.2%")).toBeInTheDocument();
    expect(screen.getByText("Low Overlap (<20%)")).toBeInTheDocument();

    // Switch to Index Pair
    const indexBtn = screen.getByRole("button", { name: "Index" });
    fireEvent.click(indexBtn);

    expect(screen.getAllByText("UTI Nifty 50 Index Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText("HDFC Nifty 50 Index Fund").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("98.5%")).toBeInTheDocument();
    expect(screen.getByText("High Overlap (>40%)")).toBeInTheDocument();
  });

  it("links common stock holdings with canonical stock slugs", () => {
    render(<FundOverlapXRay />);

    const hdfcBankLink = screen.getByRole("link", { name: "HDFCBANK" });
    expect(hdfcBankLink).toHaveAttribute("href", "/stocks/HDFCBANK-hdfc-bank-ltd");
  });

  it("renders cap tier allocation cards for both funds", () => {
    render(<FundOverlapXRay />);

    // Parag Parikh Flexi Cap allocation: 68.5% Large Cap, 20.5% Cash/Debt
    expect(screen.getByText("68.5%")).toBeInTheDocument();
    expect(screen.getByText("20.5%")).toBeInTheDocument();

    // HDFC Flexi Cap allocation: 74.2% Large Cap, 16.8% Mid Cap
    expect(screen.getByText("74.2%")).toBeInTheDocument();
    expect(screen.getByText("16.8%")).toBeInTheDocument();
  });

  it("triggers CSV export download", () => {
    render(<FundOverlapXRay />);

    const exportBtn = screen.getByRole("button", { name: /Export CSV/i });
    expect(exportBtn).toBeInTheDocument();

    const appendChildSpy = vi.spyOn(document.body, "appendChild");
    fireEvent.click(exportBtn);
    expect(appendChildSpy).toHaveBeenCalled();
  });
});
