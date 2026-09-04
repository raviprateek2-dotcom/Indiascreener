import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import {
  GLOBAL_COUNTRIES,
  GLOBAL_SUMMARY_METRICS,
  INDIA_TRANSMISSION_SHOCKS,
  GLOBAL_MEGA_THEMES,
} from "@/lib/globalMarketsData";

import { GlobalMoneyFlowDiagram } from "@/components/global/GlobalMoneyFlowDiagram";
import { WorldMarketSizeBar } from "@/components/global/WorldMarketSizeBar";
import { GlobalMacroCycleClockDial } from "@/components/global/GlobalMacroCycleClockDial";
import { GlobalValuationScatterPlot } from "@/components/global/GlobalValuationScatterPlot";
import { CrossAssetHeatmapMatrix } from "@/components/global/CrossAssetHeatmapMatrix";
import { TransmissionWaterfallDiagram } from "@/components/global/TransmissionWaterfallDiagram";
import { IndiaTransmissionEngine } from "@/components/global/IndiaTransmissionEngine";
import { MegaThemeValueChainFlow } from "@/components/global/MegaThemeValueChainFlow";
import { GlobalMegaThemesDeck } from "@/components/global/GlobalMegaThemesDeck";
import { GlobalFxCarryRadar } from "@/components/global/GlobalFxCarryRadar";
import { GlobalYieldSpreadVisualizer } from "@/components/global/GlobalYieldSpreadVisualizer";
import { GlobalCrisisDrawdownChart } from "@/components/global/GlobalCrisisDrawdownChart";
import { GlobalCrisisSimulator } from "@/components/global/GlobalCrisisSimulator";
import { MaritimeCorridorSchematic } from "@/components/global/MaritimeCorridorSchematic";
import { SupplyChainChokepointsTracker } from "@/components/global/SupplyChainChokepointsTracker";
import { BuffettSpectrumBar } from "@/components/global/BuffettSpectrumBar";

import { GlobalIndicesTickerBar } from "@/components/global/GlobalIndicesTickerBar";
import { WorldMarketMap } from "@/components/global/WorldMarketMap";

describe("Global Markets Intelligence Suite — Visual Architecture & Diagrams", () => {
  describe("1. Data Integrity & Quantitative Models", () => {
    it("should have valid summary metrics and rank India #4 globally", () => {
      expect(GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion).toBeGreaterThan(100);
      expect(GLOBAL_SUMMARY_METRICS.indiaGlobalRank).toBe(4);
      expect(GLOBAL_SUMMARY_METRICS.indiaGlobalSharePct).toBeCloseTo(4.12, 1);
    });

    it("should contain 45 countries with valid market cap and indicators", () => {
      expect(GLOBAL_COUNTRIES.length).toBeGreaterThanOrEqual(45);
      const india = GLOBAL_COUNTRIES.find((c) => c.iso2 === "IN");
      expect(india).toBeDefined();
      expect(india?.marketCapUsdBillions).toBeGreaterThan(4500);
    });
  });

  describe("2. Interactive Visual Diagrams & Charts", () => {
    it("renders GlobalIndicesTickerBar with world assets and sparklines", () => {
      render(<GlobalIndicesTickerBar />);
      expect(screen.getByTestId("global-indices-ticker-bar")).toBeInTheDocument();
      expect(screen.getByText(/GIFT Nifty/i)).toBeInTheDocument();
      expect(screen.getByText(/S&P 500/i)).toBeInTheDocument();
    });

    it("renders WorldMarketMap with interactive SVG map projection", () => {
      render(<WorldMarketMap />);
      expect(screen.getByTestId("world-market-map")).toBeInTheDocument();
      expect(screen.getByText(/Sovereign Markets Matrix & Interactive World Map/i)).toBeInTheDocument();
      expect(screen.getByText(/Interactive Global Geo Map/i)).toBeInTheDocument();
    });

    it("renders GlobalMoneyFlowDiagram with multi-tier nodes", () => {
      render(<GlobalMoneyFlowDiagram />);
      expect(screen.getByText(/Global Money Flow & Liquidity Transmission Diagram/i)).toBeInTheDocument();
      expect(screen.getByText(/Tier 1 • Capital Origin/i)).toBeInTheDocument();
      expect(screen.getByText(/Tier 3 • India Entry Channel/i)).toBeInTheDocument();
    });

    it("renders GlobalMacroCycleClockDial with circular radar and momentum score", () => {
      render(<GlobalMacroCycleClockDial />);
      expect(screen.getByText(/Economic Cycle Compass Dial & Historical Trajectory/i)).toBeInTheDocument();
      expect(screen.getByText(/Cycle Momentum Score: \+24/i)).toBeInTheDocument();
    });

    it("renders GlobalValuationScatterPlot 2D matrix", () => {
      render(<GlobalValuationScatterPlot />);
      expect(screen.getByText(/Sovereign Valuation vs GDP Growth 2D Scatter Chart/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Sweet Spot/i)[0]).toBeInTheDocument();
    });

    it("renders TransmissionWaterfallDiagram with 5 sequential steps", () => {
      render(<TransmissionWaterfallDiagram shock={INDIA_TRANSMISSION_SHOCKS[0]} />);
      expect(screen.getByText(/Transmission Cascade Waterfall Flow/i)).toBeInTheDocument();
      expect(screen.getByText(/Global Trigger/i)).toBeInTheDocument();
      expect(screen.getByText(/Indian Listed Proxies/i)).toBeInTheDocument();
    });

    it("renders GlobalCrisisDrawdownChart and path trajectories", () => {
      render(<GlobalCrisisDrawdownChart />);
      expect(screen.getByText(/Drawdown & Recovery Trajectory Curve/i)).toBeInTheDocument();
      expect(screen.getByText(/Full Recovery/i)).toBeInTheDocument();
    });

    it("renders CrossAssetHeatmapMatrix and switches timeframes", () => {
      render(<CrossAssetHeatmapMatrix />);
      expect(screen.getByText(/Cross-Asset Correlation Intensity Heatmap/i)).toBeInTheDocument();
      
      const btn30 = screen.getByText("30D Rolling");
      fireEvent.click(btn30);
      expect(screen.getAllByText(/30D Corr:/i)[0]).toBeInTheDocument();
    });

    it("renders GlobalYieldSpreadVisualizer with term structures", () => {
      render(<GlobalYieldSpreadVisualizer />);
      expect(screen.getByText(/Sovereign Yield Curve Slopes & Inversion Tracker/i)).toBeInTheDocument();
      expect(screen.getByText(/India 10Y-2Y Spread/i)).toBeInTheDocument();
    });

    it("renders GlobalFxCarryRadar with spot and carry yield spread", () => {
      render(<GlobalFxCarryRadar />);
      expect(screen.getByText(/Foreign Exchange \(FX\) Relative Strength & Carry-Trade Yield Radar/i)).toBeInTheDocument();
      expect(screen.getByText(/JPY Carry Spread/i)).toBeInTheDocument();
    });

    it("renders MegaThemeValueChainFlow with 3 tiers", () => {
      render(<MegaThemeValueChainFlow theme={GLOBAL_MEGA_THEMES[0]} />);
      expect(screen.getByText(/3-Tier Global Value Chain Transmission Flow/i)).toBeInTheDocument();
      expect(screen.getByText(/1. Upstream Global Enablers/i)).toBeInTheDocument();
    });

    it("renders MaritimeCorridorSchematic with route comparisons", () => {
      render(<MaritimeCorridorSchematic />);
      expect(screen.getByText(/Maritime Shipping Route Comparison/i)).toBeInTheDocument();
      expect(screen.getByText(/Direct Suez Canal Corridor/i)).toBeInTheDocument();
      expect(screen.getByText(/Cape of Good Hope Reroute/i)).toBeInTheDocument();
    });

    it("renders BuffettSpectrumBar with valuation distribution zones", () => {
      render(<BuffettSpectrumBar />);
      expect(screen.getByText(/Buffett Indicator Global Valuation Spectrum/i)).toBeInTheDocument();
      expect(screen.getByText(/Undervalued \(<75%\)/i)).toBeInTheDocument();
    });
  });

  describe("3. Pillar Modules Integration", () => {
    it("renders WorldMarketSizeBar with embedded Buffett spectrum", () => {
      render(<WorldMarketSizeBar />);
      expect(screen.getByText(/World Equity Market Capitalization Distribution/i)).toBeInTheDocument();
      expect(screen.getByText(/Buffett Indicator Global Valuation Spectrum/i)).toBeInTheDocument();
    });

    it("renders IndiaTransmissionEngine with embedded waterfall", () => {
      render(<IndiaTransmissionEngine />);
      expect(screen.getByText(/India Macro Shock Transmission Simulator/i)).toBeInTheDocument();
      expect(screen.getByText(/Transmission Cascade Waterfall Flow/i)).toBeInTheDocument();
    });

    it("renders GlobalMegaThemesDeck with embedded value chains", () => {
      render(<GlobalMegaThemesDeck />);
      expect(screen.getByText(/Global Mega-Themes & Domestic Listed Beneficiaries/i)).toBeInTheDocument();
      expect(screen.getByText(/3-Tier Global Value Chain Transmission Flow/i)).toBeInTheDocument();
    });

    it("renders GlobalCrisisSimulator with embedded drawdown trajectory", () => {
      render(<GlobalCrisisSimulator />);
      expect(screen.getByText(/Global Shock Replay Matrix & India Decoupling/i)).toBeInTheDocument();
      expect(screen.getByText(/Drawdown & Recovery Trajectory Curve/i)).toBeInTheDocument();
    });

    it("renders SupplyChainChokepointsTracker with embedded route schematic", () => {
      render(<SupplyChainChokepointsTracker />);
      expect(screen.getByText(/Critical Global Shipping Corridors & India Freight Risks/i)).toBeInTheDocument();
      expect(screen.getByText(/Maritime Shipping Route Comparison/i)).toBeInTheDocument();
    });
  });
});
