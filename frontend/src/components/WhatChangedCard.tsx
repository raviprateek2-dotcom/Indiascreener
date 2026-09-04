"use client";

import React, { useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
  Clock,
  ArrowRight,
} from "lucide-react";
import type { WhatChangedResponse, MaterialChange } from "@/lib/types";

interface WhatChangedCardProps {
  data: WhatChangedResponse | null;
  symbol: string;
}

export function WhatChangedCard({ data, symbol }: WhatChangedCardProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!data || !data.has_sufficient_data || data.material_changes.length === 0) {
    return (
      <div
        data-testid="what-changed-empty"
        className="rounded-xl border border-surface-border bg-surface p-4 sm:p-5 shadow-xs"
      >
        <div className="flex items-center gap-2.5 text-xs text-surface-text-muted">
          <Clock className="w-4 h-4 shrink-0 text-accent" />
          <span>
            <strong>What Changed?</strong> Comparative financial delta analysis requires at least two reported annual
            filings for {symbol}.
          </span>
        </div>
      </div>
    );
  }

  const toggleExpand = (id: string) => {
    setExpandedId((prev) => (prev === id ? null : id));
  };

  const trajectoryBadge = () => {
    switch (data.overall_trajectory) {
      case "IMPROVING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-gain/10 text-gain border border-gain/20">
            <TrendingUp className="w-3 h-3" /> Net Improving Trajectory
          </span>
        );
      case "DETERIORATING":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-loss/10 text-loss border border-loss/20">
            <TrendingDown className="w-3 h-3" /> Net Cautionary Trajectory
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-surface-bg-subtle text-surface-text-secondary border border-surface-border">
            <Info className="w-3 h-3" /> Balanced Financial Trajectory
          </span>
        );
    }
  };

  return (
    <section
      data-testid="what-changed-card"
      aria-label="What Changed In This Business?"
      className="rounded-2xl border border-surface-border bg-surface shadow-xs overflow-hidden"
    >
      {/* Header bar */}
      <div className="p-4 sm:p-5 border-b border-surface-border/80 bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent border border-accent/20">
            <Clock className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-display text-base sm:text-lg font-bold text-surface-text-primary tracking-tight">
                What Changed?
              </h2>
              <span className="text-[11px] font-mono text-surface-text-muted px-2 py-0.5 rounded bg-surface-bg-subtle border border-surface-border">
                {data.as_of_period} vs {data.previous_period}
              </span>
            </div>
            <p className="text-xs text-surface-text-muted mt-0.5">
              Deterministic period-over-period financial shifts and their strategic consequences.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">{trajectoryBadge()}</div>
      </div>

      {/* Changes list */}
      <div className="divide-y divide-surface-border/60">
        {data.material_changes.map((item: MaterialChange, idx: number) => {
          const isExpanded = expandedId === item.id;
          const isPositive = item.impact === "POSITIVE";
          const isWarning = item.impact === "WARNING";
          const isNegative = item.impact === "NEGATIVE";

          return (
            <div
              key={item.id}
              className={`p-4 sm:p-5 transition-colors ${
                isExpanded ? "bg-surface-elevated/30" : "hover:bg-surface-elevated/10"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  {/* Priority number & status icon */}
                  <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
                    <span className="text-[10px] font-mono font-bold text-surface-text-muted">
                      #{idx + 1}
                    </span>
                    {isPositive ? (
                      <CheckCircle2 className="w-4 h-4 text-gain" />
                    ) : isWarning ? (
                      <AlertTriangle className="w-4 h-4 text-warning" />
                    ) : isNegative ? (
                      <TrendingDown className="w-4 h-4 text-loss" />
                    ) : (
                      <Info className="w-4 h-4 text-surface-text-muted" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <h3 className="text-sm sm:text-base font-semibold text-surface-text-primary">
                        {item.title}
                      </h3>
                      <span
                        className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                          isPositive
                            ? "bg-gain/10 text-gain border border-gain/20"
                            : isWarning
                            ? "bg-warning/10 text-warning border border-warning/20"
                            : "bg-loss/10 text-loss border border-loss/20"
                        }`}
                      >
                        {item.impact}
                      </span>
                    </div>

                    <p className="text-xs sm:text-sm font-mono text-surface-text-secondary">
                      {item.metric_shift}
                    </p>

                    {/* Value Pill Comparison */}
                    {item.t0_value && item.t1_value && (
                      <div className="flex items-center gap-2 mt-2 text-[11px] font-mono text-surface-text-muted">
                        <span className="px-2 py-0.5 rounded bg-surface-bg-subtle border border-surface-border">
                          {item.t1_label ?? "Prior"}: {item.t1_value}
                        </span>
                        <ArrowRight className="w-3 h-3 text-surface-text-muted shrink-0" />
                        <span className="px-2 py-0.5 rounded bg-surface-bg-subtle border border-surface-border font-semibold text-surface-text-primary">
                          {item.t0_label ?? "Latest"}: {item.t0_value}
                        </span>
                      </div>
                    )}

                    {/* Why It Matters Drawer */}
                    {isExpanded && (
                      <div className="mt-3 p-3 sm:p-3.5 rounded-xl border border-surface-border bg-surface-bg-subtle/80 animate-fade-in">
                        <div className="flex items-start gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-accent shrink-0 mt-0.5">
                            Why it matters:
                          </span>
                          <p className="text-xs text-surface-text-secondary leading-relaxed">
                            {item.why_it_matters}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Expand / Collapse Button */}
                <button
                  type="button"
                  onClick={() => toggleExpand(item.id)}
                  aria-expanded={isExpanded}
                  className="shrink-0 p-1.5 rounded-lg border border-surface-border bg-surface text-surface-text-muted hover:text-surface-text-primary hover:bg-surface-elevated transition-colors"
                  aria-label={isExpanded ? "Collapse explanation" : "Expand explanation"}
                >
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
