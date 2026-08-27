"use client";

import React, { useState } from "react";
import type { ForecastsResponse } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/format";

interface ForecastsTableProps {
  forecastsData: ForecastsResponse | null | undefined;
}

export function ForecastsTable({ forecastsData }: ForecastsTableProps) {
  const [selectedMetricIndex, setSelectedMetricIndex] = useState(0);

  if (!forecastsData || !forecastsData.forecasts || forecastsData.forecasts.length === 0) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-5 text-center text-sm text-text-secondary"
        data-testid="forecasts-empty"
      >
        <p className="font-medium text-text-primary mb-1">Financial Forecasts</p>
        <p className="text-xs">No forward earnings estimates available for this company.</p>
      </div>
    );
  }

  const activeGroup = forecastsData.forecasts[selectedMetricIndex] || forecastsData.forecasts[0];

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-5 shadow-xs"
      data-testid="forecasts-table"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-accent" />
            <h3 className="text-base font-bold text-text-primary">
              Forward Financial Forecasts &amp; Consensus Estimates
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Institutional broker consensus estimates and forward earnings trajectory
          </p>
        </div>

        {activeGroup.as_of_date && (
          <span className="text-[11px] font-mono text-text-secondary px-2 py-0.5 rounded bg-surface-muted border border-border">
            As of {formatDate(activeGroup.as_of_date)}
          </span>
        )}
      </div>

      {/* Metric Selector Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {forecastsData.forecasts.map((group, idx) => {
          const isSelected = idx === selectedMetricIndex;
          const label = group.measure_name || group.measure_code;
          return (
            <button
              key={`${group.measure_code}-${idx}`}
              type="button"
              onClick={() => setSelectedMetricIndex(idx)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all press-scale flex items-center gap-1.5 ${
                isSelected
                  ? "bg-accent text-accent-contrast shadow-xs"
                  : "bg-surface-muted text-text-secondary hover:text-text-primary hover:bg-elevated border border-border/70"
              }`}
            >
              <span>{label}</span>
              <span className="text-[10px] opacity-75 uppercase">({group.period_type})</span>
            </button>
          );
        })}
      </div>

      {/* Visual Forward Trajectory Cards for Selected Metric */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
        {activeGroup.periods.map((p, pIdx) => {
          const isEPS = activeGroup.measure_code.toUpperCase().includes("EPS");
          const formatVal = (v: number | null) => {
            if (v === null) return "—";
            return isEPS ? `₹${v.toFixed(2)}` : formatCurrency(v);
          };

          return (
            <div
              key={pIdx}
              className="rounded-lg border border-border bg-surface-muted/30 p-3.5 flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-accent">
                  {p.fiscal_year ? `FY${p.fiscal_year}E` : p.period_label || `Period ${pIdx + 1}`}
                </span>
                <span className="text-[10px] font-medium text-text-secondary bg-surface px-2 py-0.5 rounded border border-border">
                  {p.num_estimates !== null ? `${p.num_estimates} Analysts` : "Consensus"}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-text-secondary">Mean Estimate</span>
                <div className="text-base sm:text-lg font-mono font-bold text-text-primary">
                  {formatVal(p.mean_value)}
                </div>
              </div>

              {/* High / Low Range Spread */}
              <div className="flex items-center justify-between text-[11px] pt-1.5 border-t border-border/50">
                <div className="flex items-center gap-1">
                  <span className="text-text-secondary">Low:</span>
                  <span className="font-mono font-bold text-loss-strong">{formatVal(p.low_value)}</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="text-text-secondary">High:</span>
                  <span className="font-mono font-bold text-gain-strong">{formatVal(p.high_value)}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Compact Estimates Table */}
      <div className="overflow-x-auto rounded-lg border border-border/80">
        <table className="w-full text-left text-xs">
          <thead className="bg-surface-muted border-b border-border/80 text-text-secondary">
            <tr>
              <th scope="col" className="py-2.5 px-3 font-semibold uppercase">Period / Fiscal Year</th>
              <th scope="col" className="py-2.5 px-3 font-semibold text-right uppercase">Consensus Mean</th>
              <th scope="col" className="py-2.5 px-3 font-semibold text-right uppercase">Bull Case (High)</th>
              <th scope="col" className="py-2.5 px-3 font-semibold text-right uppercase">Bear Case (Low)</th>
              <th scope="col" className="py-2.5 px-3 font-semibold text-right uppercase">Brokers</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 bg-surface">
            {activeGroup.periods.map((p, pIdx) => {
              const isEPS = activeGroup.measure_code.toUpperCase().includes("EPS");
              const formatVal = (v: number | null) => {
                if (v === null) return "—";
                return isEPS ? `₹${v.toFixed(2)}` : formatCurrency(v);
              };

              return (
                <tr key={pIdx} className="hover:bg-base/30 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-text-primary">
                    {p.fiscal_year ? `FY${p.fiscal_year} Forecast` : p.period_label || "—"}
                  </td>
                  <td className="py-2.5 px-3 font-mono font-bold text-text-primary text-right">
                    {formatVal(p.mean_value)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-gain-strong text-right">
                    {formatVal(p.high_value)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-loss-strong text-right">
                    {formatVal(p.low_value)}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-text-secondary text-right">
                    {p.num_estimates !== null ? p.num_estimates : "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="text-[11px] text-text-secondary border-t border-border/50 pt-2.5 leading-relaxed">
        Third-party broker forecasts compiled from institutional research houses, not IndiScreener&apos;s proprietary estimates. Provided strictly for analytical benchmarking and does not constitute investment advice.
      </div>
    </div>
  );
}

