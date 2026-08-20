import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FactorBubbleMatrix, type BubblePoint } from "../FactorBubbleMatrix";

describe("FactorBubbleMatrix Component", () => {
  const samplePoints: BubblePoint[] = [
    {
      symbol: "TCS",
      name: "Tata Consultancy Services",
      pe: 28.5,
      roce: 45.2,
      marketCap: 1450000,
      price: 3950,
      debtToEquity: 0.05,
      sector: "Information Technology",
    },
    {
      symbol: "INFY",
      name: "Infosys Ltd",
      pe: 24.2,
      roce: 38.4,
      marketCap: 720000,
      price: 1720,
      debtToEquity: 0.08,
      sector: "Information Technology",
    },
  ];

  it("renders scatter matrix with bubbles and axes", () => {
    render(<FactorBubbleMatrix data={samplePoints} />);
    expect(screen.getByText("🎯 2D Factor Bubble Matrix Visualizer")).toBeInTheDocument();
    expect(screen.getByText(/2 plotted/i)).toBeInTheDocument();
    expect(screen.getByText("★ BEST VALUE & HIGH ROCE QUADRANT")).toBeInTheDocument();
    expect(screen.getByText("TCS")).toBeInTheDocument();
    expect(screen.getByText("INFY")).toBeInTheDocument();
  });

  it("allows changing X and Y axis metric selectors", () => {
    render(<FactorBubbleMatrix data={samplePoints} />);
    const xAxisSelect = screen.getByDisplayValue(/P\/E Ratio/i);
    fireEvent.change(xAxisSelect, { target: { value: "debtToEquity" } });
    expect(screen.getByDisplayValue(/Debt to Equity/i)).toBeInTheDocument();
  });
});
