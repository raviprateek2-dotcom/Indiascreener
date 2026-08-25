"use client";

import React, { useState } from "react";
import type { CompareRow } from "@/lib/types";

interface CompareValuationSpreadProps {
  companies: CompareRow[];
}

type MultipleKey = "pe" | "ptb" | "roce" | "roe";

const MULTIPLES: { key: MultipleKey; label: string; unit: string; description: string }[] = [
  { key: "pe", label: "Price to Earnings (P/E)", unit: "x", description: "Market valuation multiple paid per ₹1 of annual net profit" },
  { key: "ptb", label: "Price to Book (P/B)", unit: "x", description: "Valuation premium paid relative to tangible book net worth" },
  { key: "roce", label: "Return on Capital (ROCE)", unit: "%", description: "Operating profitability and capital efficiency deployed" },
  { key: "roe", label: "Return on Equity (ROE)", unit: "%", description: "Net profit generated per ₹100 of shareholders' equity" },
];

export function CompareValuationSpread({ companies }: CompareValuationSpreadProps) {
  const [activeMultiple, setActiveMultiple] = useState<MultipleKey>("pe");

  if (!companies || companies.length < 2) return null;

  const activeDef = MULTIPLES.find((m) => m.key === activeMultiple) || MULTIPLES[0];
  const compA = companies[0];
  const compB = companies[1];

  const valA = compA[activeMultiple] ?? 0;
  const valB = compB[activeMultiple] ?? 0;
  const spread = valA - valB;
  const spreadPct = valB > 0 ? (spread / valB) * 100 : 0;

  const maxVal = Math.max(...companies.map((c) => c[activeMultiple] ?? 0), 1);

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-5 shadow-sm"
      data-testid="compare-valuation-spread"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 pb-3">
        <div>
          <h3 className="text-sm font-bold text-text-primary tracking-tight">
            Valuation Multiple &amp; Fundamental Spread Analysis
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            {activeDef.description}
          </p>
        </div>

        {/* Multiple Selector Tabs */}
        <div className="flex flex-wrap gap-1 bg-surface-muted/30 p-1 rounded-lg border border-border">
          {MULTIPLES.map((m) => {
            const isSelected = m.key === activeMultiple;
            const shortLabel = m.key === "pe" ? "P/E Ratio" : m.key === "ptb" ? "P/B Ratio" : m.key.toUpperCase();
            return (
              <button
                key={m.key}
                type="button"
                onClick={() => setActiveMultiple(m.key)}
                className={`rounded px-2.5 py-1 text-xs font-semibold uppercase transition-all press-scale ${
                  isSelected
                    ? "bg-elevated text-accent font-bold shadow-sm"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Comparative Metric Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {companies.map((comp) => {
          const val = comp[activeMultiple];
          const heightPct = typeof val === "number" && maxVal > 0 ? Math.max(10, (val / maxVal) * 100) : 0;

          return (
            <div
              key={comp.symbol}
              className="p-4 rounded-xl border border-border bg-surface-muted/20 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-text-primary text-sm">{comp.symbol}</span>
                <span className="text-[11px] text-text-secondary truncate max-w-[120px]">{comp.name}</span>
              </div>

              {/* Visual Relative Height Bar */}
              <div className="h-16 w-full bg-surface-muted/40 rounded-lg p-1 flex flex-col justify-end">
                <div
                  style={{ height: `${heightPct}%` }}
                  className="w-full bg-accent/80 rounded transition-all duration-300"
                />
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xs text-text-secondary">{activeDef.label}</span>
                <span className="text-lg font-bold font-mono text-text-primary">
                  {typeof val === "number" ? `${val.toFixed(1)}${activeDef.unit}` : "—"}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Spread Interpretation Banner */}
      {typeof valA === "number" && typeof valB === "number" && (
        <div className="p-3.5 rounded-lg border border-accent/30 bg-accent/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-base">⚖️</span>
            <div>
              <span className="font-bold text-text-primary">
                {compA.symbol} vs {compB.symbol} Multiple Spread:
              </span>{" "}
              <span className="font-mono font-bold text-accent">
                {spread >= 0 ? `+${spread.toFixed(1)}${activeDef.unit}` : `${spread.toFixed(1)}${activeDef.unit}`}
              </span>
              <span className="text-text-secondary ml-1">
                ({compA.symbol} is trading at a {Math.abs(spreadPct).toFixed(1)}% {spread >= 0 ? "premium" : "discount"} relative to {compB.symbol})
              </span>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-text-secondary bg-surface px-2.5 py-1 rounded border border-border">
            {Math.abs(spreadPct) < 10
              ? "Parity / Close Range"
              : spread > 0
                ? `${compA.symbol} Multiple Premium`
                : `${compB.symbol} Multiple Premium`}
          </span>
        </div>
      )}
    </div>
  );
}
