"use client";

import React from "react";
import { IndiaTransmissionShock } from "@/lib/globalMarketsTypes";
import { ArrowRight, Zap } from "lucide-react";

interface TransmissionWaterfallDiagramProps {
  shock: IndiaTransmissionShock;
}

export const TransmissionWaterfallDiagram: React.FC<TransmissionWaterfallDiagramProps> = ({ shock }) => {
  // 5 Step Sequential Cascade Nodes
  const steps = [
    {
      stepNumber: 1,
      title: "Global Trigger",
      description: shock.globalTrigger,
      sentiment: "NEUTRAL",
    },
    {
      stepNumber: 2,
      title: "Transmission Elasticity",
      description: shock.elasticityMetric,
      sentiment: shock.sentimentForIndia === "BULLISH" ? "GAIN" : "LOSS",
    },
    {
      stepNumber: 3,
      title: "Macro Mechanism",
      description: shock.transmissionMechanism,
      sentiment: "NEUTRAL",
    },
    {
      stepNumber: 4,
      title: "Indian Listed Proxies",
      description: `Winners: ${shock.beneficiaryStocks.map((s) => s.symbol).join(", ")}`,
      sentiment: "GAIN",
    },
    {
      stepNumber: 5,
      title: "Vulnerable Equities",
      description: `Vulnerable: ${shock.vulnerableStocks.map((s) => s.symbol).join(", ")}`,
      sentiment: "LOSS",
    },
  ];

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-4 sm:p-5 space-y-4">
      <div className="flex items-center justify-between border-b border-surface-border/60 pb-3">
        <div className="flex items-center gap-2">
          <Zap className="h-4 w-4 text-brand-primary" />
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Transmission Cascade Waterfall Flow
          </h4>
        </div>
        <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-surface-bg-subtle border border-surface-border text-surface-text-secondary">
          Sequential Impact Model
        </span>
      </div>

      {/* 5-Step Visual Flow */}
      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
        {steps.map((s, idx) => (
          <div
            key={s.stepNumber}
            className={`rounded-lg border p-3 flex flex-col justify-between relative ${
              s.sentiment === "GAIN"
                ? "border-gain/30 bg-gain/[0.03]"
                : s.sentiment === "LOSS"
                ? "border-loss/30 bg-loss/[0.03]"
                : "border-surface-border bg-surface-bg-subtle/40"
            }`}
          >
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-surface-bg-card border border-surface-border text-surface-text-muted">
                  0{s.stepNumber}
                </span>
                {idx < steps.length - 1 && (
                  <ArrowRight className="hidden sm:block h-3.5 w-3.5 text-surface-text-muted/60 absolute -right-3 top-1/2 -translate-y-1/2 z-10" />
                )}
              </div>
              <div className="text-xs font-bold text-surface-text-primary">{s.title}</div>
              <p className="text-[11px] text-surface-text-secondary mt-1 line-clamp-3 leading-relaxed">
                {s.description}
              </p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
