"use client";

import React from "react";
import { GLOBAL_SUMMARY_METRICS } from "@/lib/globalMarketsData";
import { Globe, ShieldCheck, Activity } from "lucide-react";

interface GlobalMarketPulseHeaderProps {
  onOpenGovernance?: () => void;
}

export const GlobalMarketPulseHeader: React.FC<GlobalMarketPulseHeaderProps> = ({ onOpenGovernance }) => {
  return (
    <div className="border-b border-surface-border bg-surface-bg-card/70 backdrop-blur-md pt-8 pb-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-brand-primary/10 text-brand-primary border border-brand-primary/20">
              <Globe className="h-3.5 w-3.5" />
              <span>GLOBAL MARKETS INTELLIGENCE FOR INDIAN INVESTORS</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-surface-text-primary">
              Global Markets & India Transmission Engine
            </h1>
            <p className="text-sm text-surface-text-secondary max-w-3xl leading-relaxed">
              Understand the world. Understand the money. Understand India. Real-time institutional synthesis across 45 sovereign markets, central bank rate odds, cross-asset correlations, macro shocks, and listed Indian beneficiaries.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              onClick={onOpenGovernance}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-surface-bg-subtle border border-surface-border text-surface-text-secondary hover:text-surface-text-primary hover:border-brand-primary transition-colors"
            >
              <ShieldCheck className="h-4 w-4 text-brand-primary" />
              <span>Institutional Provenance</span>
            </button>
          </div>
        </div>

        {/* Global Vital Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-3.5">
            <div className="text-[10px] font-bold text-surface-text-muted uppercase tracking-wider">
              Global Equity Scale
            </div>
            <div className="text-lg font-extrabold text-surface-text-primary mt-1">
              ${GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion}T
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              ₹{(GLOBAL_SUMMARY_METRICS.totalWorldMarketCapInrLakhCrores / 1000).toFixed(1)}k Lakh Cr
            </div>
          </div>

          <div className="rounded-xl border border-brand-primary/40 bg-brand-primary/[0.03] p-3.5">
            <div className="text-[10px] font-bold text-brand-primary uppercase tracking-wider">
              India Global Share
            </div>
            <div className="text-lg font-extrabold text-brand-primary mt-1">
              {GLOBAL_SUMMARY_METRICS.indiaGlobalSharePct}%
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              Rank #{GLOBAL_SUMMARY_METRICS.indiaGlobalRank} ($4.88T)
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-3.5">
            <div className="text-[10px] font-bold text-surface-text-muted uppercase tracking-wider">
              Developed Markets
            </div>
            <div className="text-lg font-extrabold text-accent mt-1">
              {GLOBAL_SUMMARY_METRICS.developedMarketSharePct}%
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              $80.7 Trillion Universe
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-3.5">
            <div className="text-[10px] font-bold text-surface-text-muted uppercase tracking-wider">
              Emerging Markets
            </div>
            <div className="text-lg font-extrabold text-gain mt-1">
              {GLOBAL_SUMMARY_METRICS.emergingMarketSharePct}%
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              $32.4 Trillion Universe
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-3.5">
            <div className="text-[10px] font-bold text-surface-text-muted uppercase tracking-wider">
              India Buffett Indicator
            </div>
            <div className="text-lg font-extrabold text-warning mt-1">
              {GLOBAL_SUMMARY_METRICS.indiaBuffettIndicatorPct}%
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              World Avg: {GLOBAL_SUMMARY_METRICS.worldBuffettIndicatorPct}%
            </div>
          </div>

          <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-3.5">
            <div className="text-[10px] font-bold text-surface-text-muted uppercase tracking-wider">
              Current Macro Regime
            </div>
            <div className="text-xs font-bold text-gain mt-1.5 flex items-center gap-1">
              <Activity className="h-3 w-3 shrink-0" />
              <span className="truncate">{GLOBAL_SUMMARY_METRICS.activeMarketRegime}</span>
            </div>
            <div className="text-[11px] text-surface-text-muted mt-0.5">
              Cycle: Trend Growth
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
