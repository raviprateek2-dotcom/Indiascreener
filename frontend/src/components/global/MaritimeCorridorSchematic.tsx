"use client";

import React from "react";
import { Ship, Navigation, AlertTriangle } from "lucide-react";

export const MaritimeCorridorSchematic: React.FC = () => {
  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Maritime Shipping Route Comparison: Suez Canal vs Cape of Good Hope
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Geopolitical rerouting impact on Asia-to-Europe shipping duration, container freight rates, and Indian exporter margins.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-loss bg-loss/10 px-2.5 py-1 rounded-lg border border-loss/20 flex items-center gap-1.5">
            <AlertTriangle className="h-3.5 w-3.5" />
            <span>Red Sea Route Disrupted (+12-14 Days Delay)</span>
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Route A: Traditional Suez Canal */}
        <div className="rounded-lg border border-surface-border bg-surface-bg-subtle/40 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-surface-text-muted" />
              <span className="text-xs font-bold text-surface-text-primary">Direct Suez Canal Corridor</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-loss/10 text-loss">
              HIGH RISK / DISRUPTED
            </span>
          </div>

          <div className="p-2.5 rounded bg-surface-bg-card border border-surface-border grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <div className="text-[10px] text-surface-text-muted">Transit Time</div>
              <div className="font-extrabold text-surface-text-primary mt-0.5">18-22 Days</div>
            </div>
            <div>
              <div className="text-[10px] text-surface-text-muted">Container Freight</div>
              <div className="font-extrabold text-surface-text-primary mt-0.5">~$1,850 / FEU</div>
            </div>
            <div>
              <div className="text-[10px] text-surface-text-muted">Insurance Surcharge</div>
              <div className="font-extrabold text-loss mt-0.5">+1.2% War Risk</div>
            </div>
          </div>
        </div>

        {/* Route B: Cape of Good Hope Reroute */}
        <div className="rounded-lg border border-warning/40 bg-warning/[0.03] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Ship className="h-4 w-4 text-warning" />
              <span className="text-xs font-bold text-surface-text-primary">Cape of Good Hope Reroute (Around Africa)</span>
            </div>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-warning/10 text-warning">
              ACTIVE ALTERNATIVE
            </span>
          </div>

          <div className="p-2.5 rounded bg-surface-bg-card border border-surface-border grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <div className="text-[10px] text-surface-text-muted">Transit Time</div>
              <div className="font-extrabold text-warning mt-0.5">32-36 Days (+14d)</div>
            </div>
            <div>
              <div className="text-[10px] text-surface-text-muted">Container Freight</div>
              <div className="font-extrabold text-warning mt-0.5">~$4,200 / FEU</div>
            </div>
            <div>
              <div className="text-[10px] text-surface-text-muted">Fuel & Emissions</div>
              <div className="font-extrabold text-warning mt-0.5">+40% Bunker Cost</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
