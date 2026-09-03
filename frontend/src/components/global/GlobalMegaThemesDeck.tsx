"use client";

import React, { useState } from "react";
import { GLOBAL_MEGA_THEMES } from "@/lib/globalMarketsData";
import { Sparkles, Globe } from "lucide-react";
import { MegaThemeValueChainFlow } from "./MegaThemeValueChainFlow";

export const GlobalMegaThemesDeck: React.FC = () => {
  const [selectedThemeId, setSelectedThemeId] = useState<string>(GLOBAL_MEGA_THEMES[0]?.id || "genai_infrastructure");

  const activeTheme = GLOBAL_MEGA_THEMES.find((t) => t.id === selectedThemeId) || GLOBAL_MEGA_THEMES[0];

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Sparkles className="h-3.5 w-3.5" />
            <span>Pillar 8 • 8 Secular Global Mega-Themes & Indian Equities</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Global Mega-Themes & Domestic Listed Beneficiaries
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Mapping structural shifts (AI compute, defense rearmament, energy transition, GLP-1, nuclear) to Indian listed proxy winners.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {GLOBAL_MEGA_THEMES.map((theme) => {
          const isSelected = theme.id === selectedThemeId;

          return (
            <button
              key={theme.id}
              onClick={() => setSelectedThemeId(theme.id)}
              className={`p-3.5 rounded-xl border text-left transition-all flex flex-col justify-between ${
                isSelected
                  ? "border-brand-primary bg-brand-primary/10 shadow-sm ring-2 ring-brand-primary/40 text-surface-text-primary"
                  : "border-surface-border/80 bg-surface-bg-subtle/40 hover:bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              <div>
                <div className="text-xs font-bold leading-snug line-clamp-2">{theme.title}</div>
              </div>
              <div className="mt-3 pt-2 border-t border-surface-border/50 flex items-center justify-between text-[11px]">
                <span className="text-surface-text-muted">TAM: ${theme.globalMarketSizeUsdTrillions}T</span>
                <span className="font-bold text-gain">+{theme.cagrExpectationPct}% CAGR</span>
              </div>
            </button>
          );
        })}
      </div>

      {activeTheme && (
        <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-subtle/50 p-6 space-y-6 animate-in fade-in-50 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border/60 pb-4">
            <div>
              <div className="text-xs font-bold text-brand-primary uppercase tracking-wider">
                Active Mega-Theme Analysis
              </div>
              <h3 className="text-xl font-bold text-surface-text-primary mt-0.5">{activeTheme.title}</h3>
              <p className="text-xs text-surface-text-secondary mt-1 leading-relaxed">
                {activeTheme.catalystDescription}
              </p>
            </div>

            <div className="shrink-0 flex items-center gap-3">
              <div className="text-right">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Global TAM</div>
                <div className="text-lg font-extrabold text-surface-text-primary">${activeTheme.globalMarketSizeUsdTrillions} Trillion</div>
              </div>
              <div className="text-right pl-3 border-l border-surface-border">
                <div className="text-[10px] text-surface-text-muted uppercase font-bold">Projected CAGR</div>
                <div className="text-lg font-extrabold text-gain">+{activeTheme.cagrExpectationPct}%</div>
              </div>
            </div>
          </div>

          {/* 3-Tier Value Chain Flowchart */}
          <MegaThemeValueChainFlow theme={activeTheme} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-surface-text-muted uppercase tracking-wider">
                <Globe className="h-3.5 w-3.5 text-accent" /> Global Market Leaders & Bellwethers
              </div>
              <div className="space-y-2">
                {activeTheme.globalMarketLeaders.map((leader) => (
                  <div
                    key={leader.ticker}
                    className="p-2.5 rounded-lg border border-surface-border/60 bg-surface-bg-subtle/30 flex items-center justify-between"
                  >
                    <div>
                      <span className="text-xs font-bold text-surface-text-primary">{leader.name}</span>
                      <span className="text-[11px] text-surface-text-muted ml-2">({leader.ticker})</span>
                    </div>
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-surface-bg-subtle text-surface-text-secondary border border-surface-border/60">
                      {leader.country}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-brand-primary/30 bg-brand-primary/[0.02] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-brand-primary uppercase tracking-wider">
                <Sparkles className="h-3.5 w-3.5" /> Indian Listed Proxy Winners
              </div>
              <div className="space-y-2">
                {activeTheme.indianListedWinners.map((winner) => (
                  <div
                    key={winner.symbol}
                    className="p-3 rounded-lg border border-surface-border bg-surface-bg-card space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold text-brand-primary">{winner.symbol}</span>
                        <span className="text-xs text-surface-text-primary font-medium">{winner.name}</span>
                      </div>
                      <span className="text-[10px] font-bold text-gain bg-gain/10 px-1.5 py-0.5 rounded">
                        PROXIED
                      </span>
                    </div>
                    <div className="text-[11px] text-surface-text-secondary">
                      <strong className="text-surface-text-primary">Role:</strong> {winner.valueChainRole}
                    </div>
                    <div className="text-[11px] text-surface-text-muted">
                      <strong className="text-surface-text-primary">Upside Catalyst:</strong> {winner.upsideDriver}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
