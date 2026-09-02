"use client";

import React, { useState } from "react";
import { getMetricDefinition } from "@/lib/metric-definitions";
import { Popover } from "@/components/Popover";
import { trackMetricTooltip } from "@/lib/analytics";

export interface MetricExplainerProps {
  metricKey: string;
  label?: string;
  className?: string;
  showLabel?: boolean;
}

function InfoIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

export function MetricExplainer({
  metricKey,
  label,
  className = "",
  showLabel = true,
}: MetricExplainerProps) {
  const definition = getMetricDefinition(metricKey);
  const [_isOpen, setIsOpen] = useState(false);

  const displayLabel = label || definition?.name || metricKey;

  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      trackMetricTooltip(metricKey);
    }
  };

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`.trim()}>
      {showLabel && <span className="font-medium text-text-primary">{displayLabel}</span>}
      <Popover
        trigger={
          <span
            className="inline-flex items-center justify-center p-0.5 rounded text-text-secondary/70 hover:text-accent hover:bg-surface-muted transition-colors cursor-pointer"
            title={`Understand ${displayLabel}`}
          >
            <InfoIcon />
          </span>
        }
        triggerLabel={`Financial definition and formula for ${displayLabel}`}
        onOpenChange={handleOpenChange}
      >
        <div className="flex flex-col gap-2.5 max-w-xs text-xs">
          <div className="border-b border-border/50 pb-1.5">
            <h4 className="font-display font-bold text-text-primary text-sm">
              {definition?.name || displayLabel}
            </h4>
            {definition?.category && (
              <span className="text-[10px] uppercase font-mono tracking-wider text-accent font-semibold">
                {definition.category}
              </span>
            )}
          </div>

          <p className="text-text-secondary leading-relaxed">
            {definition?.shortDef || "Key financial and quantitative performance metric."}
          </p>

          {definition?.formula && (
            <div className="rounded bg-surface-muted/90 p-2 border border-border/60">
              <span className="text-[10px] uppercase font-bold text-text-secondary block mb-0.5">
                Formula
              </span>
              <code className="font-mono text-[11px] text-text-primary break-words">
                {definition.formula}
              </code>
            </div>
          )}

          {definition?.interpretation && (
            <div>
              <span className="text-[10px] uppercase font-bold text-text-secondary block mb-0.5">
                Interpretation
              </span>
              <p className="text-text-secondary leading-normal">{definition.interpretation}</p>
            </div>
          )}

          {definition?.benchmark && (
            <div className="flex items-center gap-1.5 text-[11px] text-text-primary bg-accent/10 border border-accent/20 rounded px-2 py-1">
              <span className="font-bold text-accent">Benchmark:</span>
              <span className="text-text-primary">{definition.benchmark}</span>
            </div>
          )}

          {definition?.warning && (
            <p className="text-[11px] text-loss/90 italic">
              Note: {definition.warning}
            </p>
          )}
        </div>
      </Popover>
    </span>
  );
}
