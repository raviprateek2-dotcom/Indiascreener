"use client";

import React from "react";
import { GlobalMegaThemeItem } from "@/lib/globalMarketsTypes";
import { Globe, Layers, Sparkles } from "lucide-react";

interface MegaThemeValueChainFlowProps {
  theme: GlobalMegaThemeItem;
}

export const MegaThemeValueChainFlow: React.FC<MegaThemeValueChainFlowProps> = ({ theme }) => {
  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-surface-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-brand-primary" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            3-Tier Global Value Chain Transmission Flow
          </h4>
        </div>
        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-bg-subtle text-surface-text-secondary border border-surface-border">
          Global $\to$ India Listed Proxy
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 relative">
        {/* Tier 1: Upstream Enablers */}
        <div className="p-3.5 rounded-lg border border-surface-border bg-surface-bg-subtle/40 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-surface-text-muted uppercase">
            <span>1. Upstream Global Enablers</span>
            <Globe className="h-3.5 w-3.5 text-accent" />
          </div>
          <div className="space-y-1.5">
            {theme.globalMarketLeaders.slice(0, 2).map((l) => (
              <div key={l.ticker} className="p-2 rounded bg-surface-bg-card border border-surface-border text-xs flex justify-between">
                <span className="font-bold text-surface-text-primary">{l.name}</span>
                <span className="text-[10px] text-surface-text-muted">({l.country})</span>
              </div>
            ))}
          </div>
        </div>

        {/* Tier 2: Midstream Hyperscalers / Core Processors */}
        <div className="p-3.5 rounded-lg border border-surface-border bg-surface-bg-subtle/40 space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-surface-text-muted uppercase">
            <span>2. Midstream Infrastructure</span>
            <Layers className="h-3.5 w-3.5 text-brand-primary" />
          </div>
          <div className="p-2.5 rounded bg-surface-bg-card border border-surface-border text-xs leading-relaxed text-surface-text-secondary">
            {theme.catalystDescription}
          </div>
        </div>

        {/* Tier 3: Downstream Indian Listed Beneficiaries */}
        <div className="p-3.5 rounded-lg border border-brand-primary/40 bg-brand-primary/[0.03] space-y-2">
          <div className="flex items-center justify-between text-xs font-bold text-brand-primary uppercase">
            <span>3. Downstream Indian Proxies</span>
            <Sparkles className="h-3.5 w-3.5" />
          </div>
          <div className="space-y-1.5">
            {theme.indianListedWinners.slice(0, 2).map((w) => (
              <div key={w.symbol} className="p-2 rounded bg-surface-bg-card border border-surface-border text-xs flex justify-between items-center">
                <div>
                  <span className="font-extrabold text-brand-primary">{w.symbol}</span>
                  <div className="text-[10px] text-surface-text-muted truncate max-w-[120px]">{w.valueChainRole}</div>
                </div>
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-gain/10 text-gain">
                  PROXIED
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
