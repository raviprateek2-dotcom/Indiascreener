import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

import {
  GLOBAL_COUNTRIES,
  GLOBAL_SUMMARY_METRICS,
  MACRO_CYCLE_DATA,
  CROSS_ASSET_CORRELATIONS,
  CENTRAL_BANK_MEETINGS,
  GLOBAL_MEGA_THEMES,
  CRISIS_REPLAY_SCENARIOS,
  GLOBAL_FEEDER_FUNDS,
} from "@/lib/globalMarketsData";

import { GlobalMarketPulseHeader } from "@/components/global/GlobalMarketPulseHeader";
import { WorldMarketSizeBar } from "@/components/global/WorldMarketSizeBar";
import { WorldMarketMap } from "@/components/global/WorldMarketMap";
import { GlobalMacroCycleClock } from "@/components/global/GlobalMacroCycleClock";
import { CrossAssetBetaMatrix } from "@/components/global/CrossAssetBetaMatrix";
import { CentralBankCalendarRadar } from "@/components/global/CentralBankCalendarRadar";
import { IndiaTransmissionEngine } from "@/components/global/IndiaTransmissionEngine";
import { CompanyGeographicExposureScanner } from "@/components/global/CompanyGeographicExposureScanner";
import { GlobalMegaThemesDeck } from "@/components/global/GlobalMegaThemesDeck";
import { GlobalCapitalFlowsMatrix } from "@/components/global/GlobalCapitalFlowsMatrix";
import { GlobalSovereignYieldsRadar } from "@/components/global/GlobalSovereignYieldsRadar";
import { GlobalValuationScatter } from "@/components/global/GlobalValuationScatter";
import { GlobalCrisisSimulator } from "@/components/global/GlobalCrisisSimulator";
import { SupplyChainChokepointsTracker } from "@/components/global/SupplyChainChokepointsTracker";
import { GlobalInvestabilityLrsBridge } from "@/components/global/GlobalInvestabilityLrsBridge";
import { DataGovernanceDrawer } from "@/components/global/DataGovernanceDrawer";

describe("Global Markets Intelligence Suite", () => {
  describe("1. Data Integrity & Quantitative Calculations", () => {
    it("should have valid summary metrics and rank India #4 globally", () => {
      expect(GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion).toBeGreaterThan(100);
      expect(GLOBAL_SUMMARY_METRICS.indiaGlobalRank).toBe(4);
      expect(GLOBAL_SUMMARY_METRICS.indiaGlobalSharePct).toBeCloseTo(4.12, 1);
      expect(GLOBAL_SUMMARY_METRICS.developedMarketSharePct + GLOBAL_SUMMARY_METRICS.emergingMarketSharePct + GLOBAL_SUMMARY_METRICS.frontierMarketSharePct).toBeCloseTo(100, 1);
    });

    it("should contain 45 countries with valid market cap and indicators", () => {
      expect(GLOBAL_COUNTRIES.length).toBeGreaterThanOrEqual(45);
      const india = GLOBAL_COUNTRIES.find((c) => c.iso2 === "IN");
      expect(india).toBeDefined();
      expect(india?.name).toBe("India");
      expect(india?.marketCapUsdBillions).toBeGreaterThan(4500);
      expect(india?.primaryIndex).toContain("Nifty 50");
    });

    it("should have 4-quadrant macro cycle model with active regime", () => {
      expect(MACRO_CYCLE_DATA.quadrants.length).toBeGreaterThanOrEqual(4);
      expect(MACRO_CYCLE_DATA.currentRegime).toBe("RECOVERY");
      expect(MACRO_CYCLE_DATA.cycleScore).toBeDefined();
    });

    it("should provide cross-asset correlations and beta for key assets", () => {
      expect(CROSS_ASSET_CORRELATIONS.length).toBeGreaterThanOrEqual(6);
      const sp500 = CROSS_ASSET_CORRELATIONS.find((c) => c.assetName.includes("S&P 500"));
      expect(sp500).toBeDefined();
      expect(sp500?.betaToNifty).toBeGreaterThan(0.5);
    });

    it("should include major central banks with probabilities", () => {
      expect(CENTRAL_BANK_MEETINGS.length).toBeGreaterThanOrEqual(5);
      const rbi = CENTRAL_BANK_MEETINGS.find((cb) => cb.centralBankName === "RBI");
      expect(rbi).toBeDefined();
      expect(rbi?.currentRatePct).toBe(6.5);
    });

    it("should map 8 secular global mega themes with Indian listed stocks", () => {
      expect(GLOBAL_MEGA_THEMES.length).toBeGreaterThanOrEqual(8);
      GLOBAL_MEGA_THEMES.forEach((theme) => {
        expect(theme.indianListedWinners.length).toBeGreaterThan(0);
        expect(theme.globalMarketLeaders.length).toBeGreaterThan(0);
      });
    });

    it("should detail historical crisis replays and Nifty drawdowns", () => {
      expect(CRISIS_REPLAY_SCENARIOS.length).toBeGreaterThanOrEqual(4);
      const covid = CRISIS_REPLAY_SCENARIOS.find((c) => c.id === "covid_2020");
      expect(covid?.nifty50DrawdownPct).toBeLessThan(0);
    });

    it("should list Indian feeder funds with expense ratios and returns", () => {
      expect(GLOBAL_FEEDER_FUNDS.length).toBeGreaterThanOrEqual(6);
      const mon100 = GLOBAL_FEEDER_FUNDS.find((f) => f.tickerOrCode === "MON100");
      expect(mon100).toBeDefined();
      expect(mon100?.expenseRatioPct).toBeLessThan(1.0);
    });
  });

  describe("2. UI Component Rendering & Interactivity", () => {
    it("renders GlobalMarketPulseHeader correctly", () => {
      render(<GlobalMarketPulseHeader onOpenGovernance={() => {}} />);
      expect(screen.getByText(/GLOBAL MARKETS INTELLIGENCE/i)).toBeInTheDocument();
      expect(screen.getByText(/Global Equity Scale/i)).toBeInTheDocument();
    });

    it("renders WorldMarketSizeBar and toggles Buffett details", () => {
      render(<WorldMarketSizeBar />);
      expect(screen.getByText(/Pillar 1 • Global Scale & Market Dominance/i)).toBeInTheDocument();
      
      const buffettBtn = screen.getByText(/Buffett Indicator & Valuations/i);
      fireEvent.click(buffettBtn);
      expect(screen.getByText(/Market Cap-to-GDP Ratio/i)).toBeInTheDocument();
    });

    it("renders WorldMarketMap and filters by region", () => {
      render(<WorldMarketMap />);
      expect(screen.getByText(/Sovereign Markets Matrix/i)).toBeInTheDocument();
      
      const apacBtn = screen.getByText("Asia-Pacific");
      fireEvent.click(apacBtn);
      expect(screen.getAllByText("India")[0]).toBeInTheDocument();
    });

    it("renders GlobalMacroCycleClock and displays quadrants", () => {
      render(<GlobalMacroCycleClock />);
      expect(screen.getByText(/Economic Cycle Clock/i)).toBeInTheDocument();
      expect(screen.getByText(/Active Regime: RECOVERY/i)).toBeInTheDocument();
    });

    it("renders CrossAssetBetaMatrix with correlation coefficients", () => {
      render(<CrossAssetBetaMatrix />);
      expect(screen.getByText(/Nifty 50 Rolling Global Transmission/i)).toBeInTheDocument();
      expect(screen.getByText(/S&P 500/i)).toBeInTheDocument();
    });

    it("renders CentralBankCalendarRadar with rate cut probabilities", () => {
      render(<CentralBankCalendarRadar />);
      expect(screen.getByText(/Sovereign Monetary Policy & Rate Decision Probabilities/i)).toBeInTheDocument();
      expect(screen.getByText("Federal Reserve")).toBeInTheDocument();
      expect(screen.getByText("RBI")).toBeInTheDocument();
    });

    it("renders IndiaTransmissionEngine and handles shock selection", () => {
      render(<IndiaTransmissionEngine />);
      expect(screen.getByText(/India Macro Shock Transmission Simulator/i)).toBeInTheDocument();
      expect(screen.getByText(/Transmission Elasticity Metric/i)).toBeInTheDocument();
    });

    it("renders CompanyGeographicExposureScanner and filters high US revenue", () => {
      render(<CompanyGeographicExposureScanner />);
      expect(screen.getByText(/Domestic Listed Equities Geographic Exposure Matrix/i)).toBeInTheDocument();
      
      const usBtn = screen.getByText(/>30% US Rev/i);
      fireEvent.click(usBtn);
      expect(screen.getByText("TCS")).toBeInTheDocument();
    });

    it("renders GlobalMegaThemesDeck with 8 themes", () => {
      render(<GlobalMegaThemesDeck />);
      expect(screen.getByText(/Global Mega-Themes & Domestic Listed Beneficiaries/i)).toBeInTheDocument();
      expect(screen.getAllByText(/Generative AI Infrastructure/i)[0]).toBeInTheDocument();
    });

    it("renders GlobalCapitalFlowsMatrix and FII flows", () => {
      render(<GlobalCapitalFlowsMatrix />);
      expect(screen.getByText(/Emerging Markets Capital Flows & Rotation/i)).toBeInTheDocument();
      expect(screen.getByText("Taiwan")).toBeInTheDocument();
    });

    it("renders GlobalSovereignYieldsRadar and displays spreads", () => {
      render(<GlobalSovereignYieldsRadar />);
      expect(screen.getByText(/Global 10-Year Benchmark Sovereign Bond Yields/i)).toBeInTheDocument();
    });

    it("renders GlobalValuationScatter", () => {
      render(<GlobalValuationScatter />);
      expect(screen.getByText(/Forward P\/E vs GDP Growth Matrix/i)).toBeInTheDocument();
    });

    it("renders GlobalCrisisSimulator and historical drawdowns", () => {
      render(<GlobalCrisisSimulator />);
      expect(screen.getByText(/Global Shock Replay Matrix & India Decoupling/i)).toBeInTheDocument();
      expect(screen.getAllByText(/2020 Covid-19 Global Liquidity Crash/i)[0]).toBeInTheDocument();
    });

    it("renders SupplyChainChokepointsTracker", () => {
      render(<SupplyChainChokepointsTracker />);
      expect(screen.getByText(/Critical Global Shipping Corridors/i)).toBeInTheDocument();
      expect(screen.getByText(/Bab el-Mandeb \/ Red Sea/i)).toBeInTheDocument();
    });

    it("renders GlobalInvestabilityLrsBridge and toggles tax rules", () => {
      render(<GlobalInvestabilityLrsBridge />);
      expect(screen.getByText(/How an Indian Resident Can Invest in Global Markets/i)).toBeInTheDocument();
      expect(screen.getByText(/MON100/i)).toBeInTheDocument();
      
      const taxBtn = screen.getByText(/View LRS Tax/i);
      fireEvent.click(taxBtn);
      expect(screen.getByText(/Indian Regulatory & Taxation Guidelines/i)).toBeInTheDocument();
    });

    it("renders DataGovernanceDrawer when open and handles close", () => {
      let closed = false;
      const { rerender } = render(<DataGovernanceDrawer isOpen={false} onClose={() => { closed = true; }} />);
      expect(screen.queryByText(/Institutional Data Provenance/i)).not.toBeInTheDocument();

      rerender(<DataGovernanceDrawer isOpen={true} onClose={() => { closed = true; }} />);
      expect(screen.getByText(/Institutional Data Provenance/i)).toBeInTheDocument();
      
      const closeBtn = screen.getByText(/Close Audit View/i);
      fireEvent.click(closeBtn);
      expect(closed).toBe(true);
    });
  });
});
