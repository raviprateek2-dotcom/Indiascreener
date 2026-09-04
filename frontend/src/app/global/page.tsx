"use client";

import React, { useState } from "react";
import { GlobalIndicesTickerBar } from "@/components/global/GlobalIndicesTickerBar";
import { GlobalMarketPulseHeader } from "@/components/global/GlobalMarketPulseHeader";
import { GlobalMoneyFlowDiagram } from "@/components/global/GlobalMoneyFlowDiagram";
import { WorldMarketSizeBar } from "@/components/global/WorldMarketSizeBar";
import { WorldMarketMap } from "@/components/global/WorldMarketMap";
import { GlobalValuationScatterPlot } from "@/components/global/GlobalValuationScatterPlot";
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

export default function GlobalMarketsPage() {
  const [isGovernanceOpen, setIsGovernanceOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<"all" | "flows" | "macro" | "transmission" | "equities" | "risks">("all");

  return (
    <div className="min-h-screen bg-surface-bg-base text-surface-text-primary pb-24">
      {/* Sticky Global Pulse Ticker Tape */}
      <GlobalIndicesTickerBar />

      {/* Top Header */}
      <GlobalMarketPulseHeader onOpenGovernance={() => setIsGovernanceOpen(true)} />

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-10">
        {/* Navigation jump pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none border-b border-surface-border/60">
          <span className="text-xs font-bold text-surface-text-muted uppercase tracking-wider shrink-0 mr-2">
            Intelligence View:
          </span>
          <button
            onClick={() => setActiveTab("all")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "all"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            Full Intelligence Terminal
          </button>
          <button
            onClick={() => setActiveTab("flows")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "flows"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            Money Flow & Capital Scale
          </button>
          <button
            onClick={() => setActiveTab("macro")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "macro"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            Macro Radar & Central Banks
          </button>
          <button
            onClick={() => setActiveTab("transmission")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "transmission"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            India Shocks & Cross-Asset Beta
          </button>
          <button
            onClick={() => setActiveTab("equities")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "equities"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            Screener & 2D Valuations
          </button>
          <button
            onClick={() => setActiveTab("risks")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-colors ${
              activeTab === "risks"
                ? "bg-brand-primary text-white"
                : "bg-surface-bg-card border border-surface-border text-surface-text-secondary hover:text-surface-text-primary"
            }`}
          >
            Crisis Replays & Supply Chains
          </button>
        </div>

        {/* 1. Master Money Flow & Capital Scale */}
        {(activeTab === "all" || activeTab === "flows") && (
          <>
            <GlobalMoneyFlowDiagram />
            <WorldMarketSizeBar />
          </>
        )}

        {/* 2. Macro Compass & Sovereign Matrix */}
        {(activeTab === "all" || activeTab === "macro") && (
          <>
            <GlobalMacroCycleClock />
            <CentralBankCalendarRadar />
            <WorldMarketMap />
            <GlobalSovereignYieldsRadar />
          </>
        )}

        {/* 3. India Shock Transmission & Cross-Asset Beta */}
        {(activeTab === "all" || activeTab === "transmission") && (
          <>
            <IndiaTransmissionEngine />
            <CrossAssetBetaMatrix />
            <GlobalCapitalFlowsMatrix />
          </>
        )}

        {/* 4. Equities, 2D Scatter Matrix & Mega-Themes */}
        {(activeTab === "all" || activeTab === "equities") && (
          <>
            <GlobalValuationScatterPlot />
            <CompanyGeographicExposureScanner />
            <GlobalMegaThemesDeck />
            <GlobalValuationScatter />
            <GlobalInvestabilityLrsBridge />
          </>
        )}

        {/* 5. Crisis Replays & Maritime Corridors */}
        {(activeTab === "all" || activeTab === "risks") && (
          <>
            <GlobalCrisisSimulator />
            <SupplyChainChokepointsTracker />
          </>
        )}
      </main>

      {/* Institutional Provenance Drawer */}
      <DataGovernanceDrawer
        isOpen={isGovernanceOpen}
        onClose={() => setIsGovernanceOpen(false)}
      />
    </div>
  );
}
