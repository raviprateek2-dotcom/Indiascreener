"use client";

import React, { useState } from "react";
import { GLOBAL_SUMMARY_METRICS, GLOBAL_COUNTRIES } from "@/lib/globalMarketsData";
import { BarChart3, HelpCircle } from "lucide-react";
import { BuffettSpectrumBar } from "./BuffettSpectrumBar";

export const WorldMarketSizeBar: React.FC = () => {
  const [showBuffettDetails, setShowBuffettDetails] = useState(false);

  // Top 10 Sovereign Markets for distribution breakdown
  const top10Countries = [...GLOBAL_COUNTRIES]
    .sort((a, b) => b.marketCapUsdBillions - a.marketCapUsdBillions)
    .slice(0, 10);

  const otherMarketCap =
    GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion * 1000 -
    top10Countries.reduce((sum, c) => sum + c.marketCapUsdBillions, 0);

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <BarChart3 className="h-3.5 w-3.5" />
            <span>Pillar 1 • Global Scale & Market Dominance Breakdown</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            World Equity Market Capitalization Distribution
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Visualizing the \$118.4 Trillion global market universe, sovereign shares, and where India ($4.88T / #4) stands relative to major economies.
          </p>
        </div>

        <button
          onClick={() => setShowBuffettDetails(!showBuffettDetails)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            showBuffettDetails
              ? "bg-brand-primary text-white border-brand-primary"
              : "bg-surface-bg-subtle text-surface-text-secondary border-surface-border hover:text-surface-text-primary"
          }`}
        >
          <HelpCircle className="h-3.5 w-3.5" />
          {showBuffettDetails ? "Hide Buffett Indicator" : "Buffett Indicator & Valuations"}
        </button>
      </div>

      {/* Stacked Scale Bar */}
      <div className="space-y-3">
        <div className="flex items-center justify-between text-xs font-semibold text-surface-text-muted">
          <span>Global Equity Capitalization Share</span>
          <span>Total: ${GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion}T</span>
        </div>

        {/* Visual Multi-Segment Bar */}
        <div className="h-8 w-full overflow-hidden rounded-xl bg-surface-bg-subtle flex border border-surface-border/60">
          {top10Countries.map((c) => {
            const widthPct = (c.marketCapUsdBillions / (GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion * 1000)) * 100;
            const isIndia = c.iso2 === "IN";
            const isUS = c.iso2 === "US";

            return (
              <div
                key={c.iso2}
                style={{ width: `${widthPct}%` }}
                className={`h-full relative group transition-all cursor-pointer flex items-center justify-center text-[10px] font-bold text-white overflow-hidden border-r border-surface-border/40 ${
                  isIndia
                    ? "bg-brand-primary text-black"
                    : isUS
                    ? "bg-info"
                    : c.iso2 === "CN"
                    ? "bg-loss"
                    : c.iso2 === "JP"
                    ? "bg-accent"
                    : c.classification === "DEVELOPED"
                    ? "bg-surface-elevated"
                    : "bg-gain"
                }`}
                title={`${c.name}: $${(c.marketCapUsdBillions / 1000).toFixed(2)}T (${widthPct.toFixed(1)}%)`}
              >
                {widthPct > 3 && (
                  <span className="truncate px-1 select-none">
                    {c.flagEmoji} {c.iso2} {widthPct.toFixed(1)}%
                  </span>
                )}
              </div>
            );
          })}
          <div
            style={{
              width: `${
                (otherMarketCap / (GLOBAL_SUMMARY_METRICS.totalWorldMarketCapUsdTrillion * 1000)) * 100
              }%`,
            }}
            className="h-full bg-surface-bg-subtle text-surface-text-muted text-[10px] font-bold flex items-center justify-center truncate px-1"
            title={`Rest of World: $${(otherMarketCap / 1000).toFixed(2)}T`}
          >
            RoW
          </div>
        </div>

        {/* Legend */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-surface-text-secondary pt-1">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-info" />
            <span>United States ($51.5T • 43.5%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-loss" />
            <span>China ($10.4T • 8.8%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-accent" />
            <span>Japan ($6.4T • 5.4%)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-brand-primary" />
            <strong className="text-brand-primary">India ($4.88T • 4.12% • Rank #4)</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-surface-bg-subtle border border-surface-border" />
            <span>Rest of World (38.2%)</span>
          </div>
        </div>
      </div>

      {/* Embedded Buffett Spectrum Bar */}
      <BuffettSpectrumBar />

      {/* Buffett Indicator Interactive Panel */}
      {showBuffettDetails && (
        <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/60 p-5 space-y-4 animate-in fade-in-50 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-surface-border pb-3">
            <div>
              <h3 className="text-sm font-bold text-surface-text-primary">
                Buffett Indicator (Market Cap-to-GDP Ratio) Heatmap
              </h3>
              <p className="text-xs text-surface-text-secondary mt-0.5">
                Total Market Cap / Nominal GDP. &gt;100% indicates premium valuation relative to national economic output.
              </p>
            </div>
            <div className="text-right">
              <span className="text-xs font-bold text-brand-primary">India: 128.4% of GDP</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {top10Countries.slice(0, 6).map((c) => {
              const isIndia = c.iso2 === "IN";
              return (
                <div
                  key={c.iso2}
                  className={`rounded-lg p-3 border ${
                    isIndia
                      ? "border-brand-primary bg-brand-primary/10"
                      : "border-surface-border bg-surface-bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-surface-text-primary flex items-center gap-1">
                      <span>{c.flagEmoji}</span> {c.name}
                    </span>
                  </div>
                  <div className="mt-2 text-base font-extrabold text-surface-text-primary">
                    {c.marketCapToGdpPct.toFixed(1)}%
                  </div>
                  <div className="text-[10px] text-surface-text-muted mt-0.5">
                    GDP: ${(c.gdpUsdBillions / 1000).toFixed(1)}T
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
