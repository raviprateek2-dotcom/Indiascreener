"use client";

import React from "react";
import { Delta } from "@/components/Delta";
import { MetricExplainer } from "./MetricExplainer";

export interface MetricCardProps {
  label: string;
  value: React.ReactNode;
  delta?: number | null;
  deltaPeriod?: string;
  metricKey?: string;
  subtitle?: React.ReactNode;
  icon?: React.ReactNode;
  sparkline?: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export function MetricCard({
  label,
  value,
  delta,
  deltaPeriod = "vs prev period",
  metricKey,
  subtitle,
  icon,
  sparkline,
  className = "",
  onClick,
}: MetricCardProps) {
  const isInteractive = Boolean(onClick);

  return (
    <div
      onClick={onClick}
      className={`relative flex flex-col justify-between p-4 rounded-lg border border-border/80 bg-surface shadow-xs transition-all duration-200 ${
        isInteractive
          ? "cursor-pointer hover:border-accent hover:shadow-md hover:-translate-y-0.5 active:scale-[0.99]"
          : "hover:border-text-secondary/40"
      } ${className}`.trim()}
    >
      {/* Top row: Label & Info / Icon */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-xs font-semibold text-text-secondary truncate">
            {label}
          </span>
          {metricKey && (
            <MetricExplainer
              metricKey={metricKey}
              label={label}
              showLabel={false}
            />
          )}
        </div>
        {icon && <div className="text-text-secondary/70 shrink-0">{icon}</div>}
      </div>

      {/* Main value */}
      <div className="flex items-baseline justify-between gap-2 my-1">
        <div className="font-sans text-xl sm:text-2xl font-bold tracking-tight text-text-primary tabular-nums">
          {value != null ? value : "—"}
        </div>
        {delta != null && (
          <div className="shrink-0 text-xs font-semibold">
            <Delta value={delta} />
          </div>
        )}
      </div>

      {/* Bottom row: Subtitle, delta period, or sparkline */}
      {(subtitle || (delta != null && deltaPeriod) || sparkline) && (
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-border/40 mt-1.5 text-[11px] text-text-muted">
          <div className="truncate">
            {subtitle || (delta != null ? deltaPeriod : null)}
          </div>
          {sparkline && <div className="shrink-0">{sparkline}</div>}
        </div>
      )}
    </div>
  );
}
