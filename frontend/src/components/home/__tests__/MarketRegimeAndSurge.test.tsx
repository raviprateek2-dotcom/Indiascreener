import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarketRegimeGauge } from "../MarketRegimeGauge";
import { VolumeSurgeBreakouts } from "../VolumeSurgeBreakouts";

describe("MarketRegimeGauge Component", () => {
  it("renders with default props and computes regime score", () => {
    render(<MarketRegimeGauge vix={12.5} advances={180} declines={70} fiiNetCr={2100} />);
    expect(screen.getByText("⚡ Market Regime & Sentiment Dial")).toBeInTheDocument();
    expect(screen.getByText(/India VIX \(30%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Market Breadth \(25%\)/i)).toBeInTheDocument();
    expect(screen.getByText(/FII Net Flow \(25%\)/i)).toBeInTheDocument();
  });

  it("toggles mathematical formula explanation", () => {
    render(<MarketRegimeGauge />);
    const toggleBtn = screen.getByText("How it's calculated");
    fireEvent.click(toggleBtn);
    expect(screen.getByText(/Mathematical Formulation:/i)).toBeInTheDocument();
  });
});

describe("VolumeSurgeBreakouts Component", () => {
  it("renders volume surge cards with tickers and volume multipliers", () => {
    render(<VolumeSurgeBreakouts />);
    expect(screen.getByText(/🔥 Smart-Money Volume Surge Breakouts/i)).toBeInTheDocument();
    expect(screen.getByText("BEL")).toBeInTheDocument();
    expect(screen.getByText("HAL")).toBeInTheDocument();
    expect(screen.getByText(/4.2x Vol/i)).toBeInTheDocument();
  });
});
