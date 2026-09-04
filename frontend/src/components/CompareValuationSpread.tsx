"use client";

import React, { useState } from "react";
import Link from "next/link";
import { createStockSlug } from "@/lib/slugify";
import { formatIndianCurrencyScaled } from "@/lib/format";
import type { CompareRow } from "@/lib/types";

interface CompareValuationSpreadProps {
  companies: CompareRow[];
}

type MultipleKey = "pe" | "ptb" | "roce" | "roe" | "debt_to_equity" | "market_cap";

const MULTIPLES: { key: MultipleKey; label: string; unit: string; description: string }[] = [
  { key: "pe", label: "Price to Earnings (P/E)", unit: "x", description: "Market valuation multiple paid per ₹1 of annual net profit" },
  { key: "ptb", label: "Price to Book (P/B)", unit: "x", description: "Valuation premium paid relative to tangible book net worth" },
  { key: "roce", label: "Return on Capital (ROCE)", unit: "%", description: "Operating profitability and capital efficiency deployed" },
  { key: "roe", label: "Return on Equity (ROE)", unit: "%", description: "Net profit generated per ₹100 of shareholders' equity" },
  { key: "debt_to_equity", label: "Debt to Equity (D/E)", unit: "x", description: "Financial leverage and debt load relative to net worth" },
  { key: "market_cap", label: "Market Capitalisation", unit: "Cr", description: "Total market value of all outstanding equity shares" },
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

  const validValues = companies
    .map((c) => c[activeMultiple])
    .filter((v): v is number => typeof v === "number" && !isNaN(v));

  const sortedValues = [...validValues].sort((a, b) => a - b);
  const medianVal =
    sortedValues.length > 0 ? sortedValues[Math.floor(sortedValues.length / 2)] : null;

  const maxVal = Math.max(...validValues, 1);

  const formatValue = (v: number | null | undefined) => {
    if (typeof v !== "number") return "—";
    if (activeMultiple === "market_cap") return formatIndianCurrencyScaled(v);
    return `${v.toFixed(1)}${activeDef.unit}`;
  };

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-6 shadow-sm"
      data-testid="compare-valuation-spread"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-accent" />
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              Peer Valuation & Fundamental Spread Studio
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            {activeDef.description}
          </p>
        </div>

        {/* Multiple Selector Tabs */}
        <div className="flex flex-wrap gap-1 bg-surface-muted/30 p-1 rounded-lg border border-border">
          {MULTIPLES.map((m) => {
            const isSelected = m.key === activeMultiple;
            const shortLabel =
              m.key === "pe"
                ? "P/E"
                : m.key === "ptb"
                  ? "P/B"
                  : m.key === "debt_to_equity"
                    ? "D/E"
                    : m.key === "market_cap"
                      ? "M-Cap"
                      : m.key.toUpperCase();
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

      {/* Comparative Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {companies.map((comp) => {
          const val = comp[activeMultiple];
          const heightPct = typeof val === "number" && maxVal > 0 ? Math.max(12, (val / maxVal) * 100) : 0;
          const devFromMedian =
            typeof val === "number" && medianVal !== null && medianVal > 0
              ? ((val - medianVal) / medianVal) * 100
              : null;

          return (
            <div
              key={comp.symbol}
              className="p-4 rounded-xl border border-border bg-surface-muted/20 flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between">
                <Link
                  href={`/stocks/${createStockSlug(comp.symbol, comp.name)}`}
                  className="font-bold text-text-primary text-sm hover:text-accent transition-colors underline decoration-border hover:decoration-accent"
                >
                  {comp.symbol}
                </Link>
                <span className="text-[11px] text-text-secondary truncate max-w-[130px]">{comp.name}</span>
              </div>

              {/* Visual Relative Height Bar */}
              <div className="h-16 w-full bg-surface-muted/40 rounded-lg p-1.5 flex flex-col justify-end relative overflow-hidden">
                {medianVal !== null && (
                  <div
                    style={{ bottom: `${typeof medianVal === "number" && maxVal > 0 ? (medianVal / maxVal) * 100 : 50}%` }}
                    className="absolute left-0 right-0 border-b border-dashed border-text-secondary/40 pointer-events-none z-10"
                    title={`Peer Median: ${formatValue(medianVal)}`}
                  />
                )}
                <div
                  style={{ height: `${heightPct}%` }}
                  className="w-full bg-accent/80 rounded transition-all duration-300 shadow-[0_0_8px_rgba(var(--color-accent),0.25)]"
                />
              </div>

              <div className="flex items-baseline justify-between">
                <span className="text-xs text-text-secondary">{activeDef.label}</span>
                <span className="text-base sm:text-lg font-bold font-mono text-text-primary">
                  {formatValue(val)}
                </span>
              </div>

              {devFromMedian !== null && (
                <div className="pt-2 border-t border-border/50 flex items-center justify-between text-[11px] font-mono">
                  <span className="text-text-secondary">vs Peer Median:</span>
                  <span
                    className={`font-bold ${
                      Math.abs(devFromMedian) < 2
                        ? "text-text-secondary"
                        : devFromMedian > 0
                          ? "text-gain"
                          : "text-loss"
                    }`}
                  >
                    {devFromMedian >= 0 ? `+${devFromMedian.toFixed(1)}%` : `${devFromMedian.toFixed(1)}%`}
                  </span>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Spread Interpretation Banner */}
      {typeof valA === "number" && typeof valB === "number" && (
        <div className="p-4 rounded-xl border border-accent/30 bg-accent/5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="text-base select-none">⚖️</span>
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
          <span className="text-[11px] font-semibold font-mono text-text-secondary bg-surface px-2.5 py-1 rounded border border-border">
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
