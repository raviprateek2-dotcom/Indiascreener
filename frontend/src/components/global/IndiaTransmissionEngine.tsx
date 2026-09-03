"use client";

import React, { useState } from "react";
import { INDIA_TRANSMISSION_SHOCKS } from "@/lib/globalMarketsData";
import { Zap, TrendingUp, TrendingDown } from "lucide-react";
import { TransmissionWaterfallDiagram } from "./TransmissionWaterfallDiagram";

export const IndiaTransmissionEngine: React.FC = () => {
  const [selectedShockId, setSelectedShockId] = useState<string>(INDIA_TRANSMISSION_SHOCKS[0]?.id || "brent_crude_surge");

  const activeShock = INDIA_TRANSMISSION_SHOCKS.find((s) => s.id === selectedShockId) || INDIA_TRANSMISSION_SHOCKS[0];

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Zap className="h-3.5 w-3.5" />
            <span>Pillar 6 • Macro Shock Transmission Engine & Indian Stock Impact</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            India Macro Shock Transmission Simulator
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Select a global macroeconomic shock to simulate the exact transmission chain into Indian GDP, CAD, USD/INR, and specific winning vs vulnerable NSE stocks.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        {INDIA_TRANSMISSION_SHOCKS.map((shock) => {
          const isSelected = shock.id === selectedShockId;

          return (
            <button
              key={shock.id}
              onClick={() => setSelectedShockId(shock.id)}
              className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between ${
                isSelected
                  ? "border-brand-primary bg-brand-primary/10 shadow-sm ring-2 ring-brand-primary/40 text-surface-text-primary"
                  : "border-surface-border/80 bg-surface-bg-subtle/40 hover:bg-surface-bg-subtle text-surface-text-secondary"
              }`}
            >
              <div className="text-xs font-bold leading-tight line-clamp-2">{shock.title}</div>
              <div className="mt-2 text-[10px] font-extrabold uppercase px-1.5 py-0.5 rounded w-fit bg-surface-bg-card border border-surface-border/60">
                {shock.sentimentForIndia}
              </div>
            </button>
          );
        })}
      </div>

      {activeShock && (
        <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-subtle/50 p-6 space-y-6 animate-in fade-in-50 duration-200">
          <div className="border-b border-surface-border/60 pb-4">
            <div className="flex items-center gap-2 text-xs font-bold text-brand-primary uppercase tracking-wider">
              <span>Trigger: {activeShock.globalTrigger}</span>
            </div>
            <h3 className="text-xl font-bold text-surface-text-primary mt-1">
              {activeShock.title}
            </h3>
            <p className="text-xs text-surface-text-secondary mt-1 leading-relaxed">
              <strong>Macroeconomic Transmission Mechanism:</strong> {activeShock.transmissionMechanism}
            </p>
          </div>

          {/* Sequential Waterfall Diagram */}
          <TransmissionWaterfallDiagram shock={activeShock} />

          <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 space-y-1">
            <div className="text-[10px] text-surface-text-muted uppercase font-bold">Transmission Elasticity Metric</div>
            <div className="text-sm font-extrabold text-surface-text-primary">{activeShock.elasticityMetric}</div>
            <div className="text-xs text-surface-text-muted pt-1 border-t border-surface-border/40">
              Historical Precedent: {activeShock.historicalCaseStudy}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-gain/30 bg-gain/[0.03] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-gain uppercase tracking-wider">
                <TrendingUp className="h-4 w-4" /> Beneficiary Indian Sectors ({activeShock.beneficiarySectors.join(", ")})
              </div>
              <div className="space-y-2">
                {activeShock.beneficiaryStocks.map((stock) => (
                  <div
                    key={stock.symbol}
                    className="rounded-lg border border-surface-border bg-surface-bg-card p-3 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-brand-primary">{stock.symbol}</span>
                      <span className="text-xs text-surface-text-secondary">{stock.name}</span>
                    </div>
                    <div className="text-xs text-surface-text-muted mt-2">
                      <strong className="text-surface-text-primary">Rationale:</strong> {stock.rationale}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-loss/30 bg-loss/[0.03] p-4 space-y-3">
              <div className="flex items-center gap-1.5 text-xs font-bold text-loss uppercase tracking-wider">
                <TrendingDown className="h-4 w-4" /> Vulnerable Indian Sectors ({activeShock.vulnerableSectors.join(", ")})
              </div>
              <div className="space-y-2">
                {activeShock.vulnerableStocks.map((stock) => (
                  <div
                    key={stock.symbol}
                    className="rounded-lg border border-surface-border bg-surface-bg-card p-3 flex flex-col justify-between"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-loss">{stock.symbol}</span>
                      <span className="text-xs text-surface-text-secondary">{stock.name}</span>
                    </div>
                    <div className="text-xs text-surface-text-muted mt-2">
                      <strong className="text-surface-text-primary">Vulnerability:</strong> {stock.rationale}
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
