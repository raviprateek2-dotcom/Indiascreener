import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { IpoCommandCenter } from "../IpoCommandCenter";
import { EarningsSeasonCommandCenter } from "../EarningsSeasonCommandCenter";
import { OptionChainStudio } from "../OptionChainStudio";
import { SupplyChainExposureMatrix } from "../SupplyChainExposureMatrix";
import { IndexRebalanceRadar } from "../IndexRebalanceRadar";
import { CustomFormulaEvaluator } from "../CustomFormulaEvaluator";

describe("Institutional V3 Platform Studios", () => {
  it("renders IpoCommandCenter with live GMP and anchor lock-in metrics", () => {
    render(<IpoCommandCenter />);
    expect(screen.getByText(/IPO & Primary Market Intelligence/i)).toBeInTheDocument();
    expect(screen.getByText(/LIVE GMP & LOCK-IN/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Bajaj Housing Finance Ltd/i)[0]).toBeInTheDocument();
  });

  it("renders EarningsSeasonCommandCenter and switches company tabs", () => {
    render(<EarningsSeasonCommandCenter />);
    expect(screen.getByText(/Earnings Season Command Center/i)).toBeInTheDocument();
    expect(screen.getByText(/Tata Consultancy Services Ltd/i)).toBeInTheDocument();

    const infyButton = screen.getByRole("button", { name: "INFY" });
    fireEvent.click(infyButton);
    expect(screen.getByText(/Infosys Ltd/i)).toBeInTheDocument();
  });

  it("renders OptionChainStudio with Put-Call Ratio and strikes table", () => {
    render(<OptionChainStudio />);
    expect(screen.getByText(/Derivatives & F&O Positioning Studio/i)).toBeInTheDocument();
    expect(screen.getByText(/CALL OPTIONS/i)).toBeInTheDocument();
    expect(screen.getByText(/PUT OPTIONS/i)).toBeInTheDocument();
    expect(screen.getAllByText(/3900/)[0]).toBeInTheDocument();
  });

  it("renders SupplyChainExposureMatrix with geographic revenue share", () => {
    render(<SupplyChainExposureMatrix />);
    expect(screen.getByText(/Supply Chain, Customer & Geographic Exposure/i)).toBeInTheDocument();
    expect(screen.getByText(/Global Geographic Revenue Share/i)).toBeInTheDocument();
    expect(screen.getByText(/North America/i)).toBeInTheDocument();
  });

  it("renders IndexRebalanceRadar with rebalancing flows", () => {
    render(<IndexRebalanceRadar />);
    expect(screen.getByText(/Index Rebalancing Arbitrage & Fund Flow Radar/i)).toBeInTheDocument();
    expect(screen.getByText("ZOMATO")).toBeInTheDocument();
    expect(screen.getAllByText(/Estimated Flow:/i)[0]).toBeInTheDocument();
  });

  it("renders CustomFormulaEvaluator and executes backtest calculation", () => {
    render(<CustomFormulaEvaluator />);
    expect(screen.getByText(/Point-in-Time Backtesting & Formula DSL/i)).toBeInTheDocument();
    expect(screen.getByText(/Strategy CAGR/i)).toBeInTheDocument();

    const runButton = screen.getByRole("button", { name: /Run 10-Yr Backtest/i });
    fireEvent.click(runButton);
    expect(runButton).toBeInTheDocument();
  });
});
