"use client";

import React from "react";
import { Ship, Navigation, AlertTriangle } from "lucide-react";

export const MaritimeCorridorSchematic: React.FC = () => {
  return (
    <div
      data-testid="maritime-corridor-schematic"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-surface-border pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Ship className="h-3.5 w-3.5" />
            <span>Maritime Logistics & Geopolitical Chokepoints</span>
          </div>
          <h4 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Maritime Shipping Route Comparison: Suez Canal vs Cape of Good Hope
          </h4>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-2xl leading-relaxed">
            Comparing geopolitical rerouting distance, container freight rate surges, and exporter working capital drag across the Red Sea and Africa.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-loss bg-loss/10 px-3 py-1.5 rounded-xl border border-loss/30 flex items-center gap-1.5 shadow-sm">
            <AlertTriangle className="h-3.5 w-3.5 animate-pulse" />
            <span>Red Sea Chokepoint: High Risk (+14 Days Delay)</span>
          </span>
        </div>
      </div>

      {/* Visual SVG Route & Transit Comparison */}
      <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/50 p-5 space-y-5">
        {/* Visual Route Schematics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Route 1: Suez Canal */}
          <div className="p-4 rounded-xl border border-loss/40 bg-loss/[0.04] space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Navigation className="h-4 w-4 text-loss" />
                <span className="text-sm font-bold text-surface-text-primary">Direct Suez Canal Corridor</span>
              </div>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-loss/15 text-loss border border-loss/30">
                BLOCKED / HIGH RISK
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Transit Distance:</span>
                <span className="font-extrabold text-surface-text-primary font-mono">6,500 Nautical Miles</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Transit Duration:</span>
                <span className="font-extrabold text-surface-text-primary font-mono">18 - 22 Days</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">FEU Container Freight:</span>
                <span className="font-extrabold text-surface-text-primary font-mono">~$1,850 / FEU</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Insurance War Risk:</span>
                <span className="font-extrabold text-loss font-mono">+1.2% Surcharge</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-surface-border/50 text-[11px] text-surface-text-muted">
              Vulnerable Indian Sectors: <strong className="text-loss">Basmati Rice, Auto Components, Chemicals</strong>
            </div>
          </div>

          {/* Route 2: Cape of Good Hope */}
          <div className="p-4 rounded-xl border border-warning/40 bg-warning/[0.04] space-y-3 relative overflow-hidden">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Ship className="h-4 w-4 text-warning" />
                <span className="text-sm font-bold text-surface-text-primary">Cape of Good Hope Reroute</span>
              </div>
              <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-warning/15 text-warning border border-warning/30">
                ACTIVE ALTERNATIVE
              </span>
            </div>

            <div className="space-y-2 pt-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Transit Distance:</span>
                <span className="font-extrabold text-warning font-mono">10,800 NM (+66%)</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Transit Duration:</span>
                <span className="font-extrabold text-warning font-mono">32 - 36 Days (+14d)</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">FEU Container Freight:</span>
                <span className="font-extrabold text-warning font-mono">~$4,200 / FEU (+127%)</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-surface-text-muted">Bunker Fuel Drag:</span>
                <span className="font-extrabold text-warning font-mono">+40% Fuel Consumption</span>
              </div>
            </div>

            <div className="mt-3 pt-3 border-t border-surface-border/50 text-[11px] text-surface-text-muted">
              Beneficiary Logistics: <strong className="text-warning">Container Lines (SCI), Air Cargo Forwarders</strong>
            </div>
          </div>
        </div>

        {/* Visual Transit Distance & Duration Comparison Progress Bar */}
        <div className="p-4 rounded-xl border border-surface-border bg-surface-bg-card space-y-3">
          <div className="text-xs font-bold text-surface-text-primary flex items-center justify-between">
            <span>Route Transit Duration Drag Comparison</span>
            <span className="text-loss font-mono font-extrabold">+14 Days Working Capital Expansion</span>
          </div>

          <div className="space-y-2">
            <div>
              <div className="flex items-center justify-between text-[11px] text-surface-text-muted mb-1">
                <span>Standard Suez Route Baseline</span>
                <span className="font-mono">20 Days</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-bg-subtle overflow-hidden border border-surface-border/60">
                <div className="h-full bg-surface-text-muted" style={{ width: "55%" }} />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[11px] text-warning mb-1 font-bold">
                <span>Circum-Africa Transit Delay (+70%)</span>
                <span className="font-mono">34 Days (+14d)</span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-bg-subtle overflow-hidden border border-surface-border/60">
                <div className="h-full bg-warning" style={{ width: "95%" }} />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
