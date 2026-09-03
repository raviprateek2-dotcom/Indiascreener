"use client";

import React from "react";
import { SUPPLY_CHAIN_CHOKEPOINTS } from "@/lib/globalMarketsData";
import { Ship } from "lucide-react";
import { MaritimeCorridorSchematic } from "./MaritimeCorridorSchematic";

export const SupplyChainChokepointsTracker: React.FC = () => {
  return (
    <div className="space-y-6">
      {/* Visual Shipping Lane Reroute Comparison */}
      <MaritimeCorridorSchematic />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <Ship className="h-3.5 w-3.5" />
              <span>Pillar 10 • Maritime Supply Chains & Trade Chokepoints</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Critical Global Shipping Corridors & India Freight Risks
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Tracking geopolitical and operational status across the Red Sea, Strait of Hormuz, Malacca, and Panama Canal.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {SUPPLY_CHAIN_CHOKEPOINTS.map((cp) => {
            const isDisrupted = cp.currentStatus.includes("DISRUPTED") || cp.currentStatus.includes("RISK");
            const isCongested = cp.currentStatus.includes("CONGESTED");

            return (
              <div
                key={cp.name}
                className={`rounded-xl border p-4 space-y-3 flex flex-col justify-between ${
                  isDisrupted
                    ? "border-loss/40 bg-loss/[0.03]"
                    : isCongested
                    ? "border-warning/40 bg-warning/[0.03]"
                    : "border-surface-border/80 bg-surface-bg-subtle/30"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-surface-text-primary">{cp.name}</h4>
                      <div className="text-[11px] text-surface-text-muted mt-0.5">Location: {cp.location}</div>
                    </div>

                    <span
                      className={`text-[10px] font-extrabold uppercase px-2 py-0.5 rounded-full ${
                        isDisrupted
                          ? "bg-loss/10 text-loss border border-loss/20"
                          : isCongested
                          ? "bg-warning/10 text-warning border border-warning/20"
                          : "bg-gain/10 text-gain border border-gain/20"
                      }`}
                    >
                      {cp.currentStatus}
                    </span>
                  </div>

                  <div className="mt-3 p-2.5 rounded-lg bg-surface-bg-card border border-surface-border/60 text-xs text-surface-text-secondary space-y-1">
                    <div className="flex items-center justify-between font-semibold text-[11px]">
                      <span className="text-surface-text-muted">Global Maritime Trade Share:</span>
                      <strong className="text-surface-text-primary">{cp.globalMaritimeTradeSharePct}%</strong>
                    </div>
                    <p className="text-[11px] text-surface-text-secondary pt-1 border-t border-surface-border/40">
                      <strong className="text-surface-text-primary">Freight Impact:</strong> {cp.freightImpactEstimate}
                    </p>
                  </div>
                </div>

                <div className="pt-2 text-xs text-surface-text-muted">
                  Affected Indian Sectors:{" "}
                  <strong className="text-surface-text-secondary">{cp.affectedIndianSectors.join(", ")}</strong>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
