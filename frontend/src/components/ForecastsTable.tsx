"use client";

import React from "react";
import type { ForecastsResponse } from "@/lib/types";
import { formatCurrency, formatDate } from "@/lib/format";

interface ForecastsTableProps {
  forecastsData: ForecastsResponse | null | undefined;
}

export function ForecastsTable({ forecastsData }: ForecastsTableProps) {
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

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-6"
      data-testid="forecasts-table"
    >
      <div>
        <h3 className="text-base font-bold text-text-primary">
          Forward Financial Forecasts & Estimates
        </h3>
        <p className="text-xs text-text-secondary mt-0.5">
          Consensus projections from equity research analysts
        </p>
      </div>

      <div className="flex flex-col gap-6">
        {forecastsData.forecasts.map((group, idx) => (
          <div key={`${group.measure_code}-${group.period_type}-${idx}`} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-primary uppercase tracking-wide">
                {group.measure_name || group.measure_code} ({group.period_type} {group.data_type})
              </span>
              {group.as_of_date && (
                <span className="text-[11px] text-text-tertiary">
                  As of {formatDate(group.as_of_date)}
                </span>
              )}
            </div>

            <div className="overflow-x-auto rounded-lg border border-border/70">
              <table className="w-full text-left text-xs">
                <thead className="bg-base/80 border-b border-border/70 text-text-secondary">
                  <tr>
                    <th className="py-2.5 px-3 font-semibold">Period / FY</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Mean Estimate</th>
                    <th className="py-2.5 px-3 font-semibold text-right">High</th>
                    <th className="py-2.5 px-3 font-semibold text-right">Low</th>
                    <th className="py-2.5 px-3 font-semibold text-right"># Analysts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50 bg-surface">
                  {group.periods.map((p, pIdx) => (
                    <tr key={pIdx} className="hover:bg-base/30 transition-colors">
                      <td className="py-2.5 px-3 font-medium text-text-primary">
                        {p.fiscal_year ? `FY${p.fiscal_year}` : p.period_label || "—"}
                        {p.period_label && p.fiscal_year && ` (${p.period_label})`}
                      </td>
                      <td className="py-2.5 px-3 font-bold text-text-primary text-right">
                        {p.mean_value !== null ? formatCurrency(p.mean_value) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-gain text-right">
                        {p.high_value !== null ? formatCurrency(p.high_value) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-loss text-right">
                        {p.low_value !== null ? formatCurrency(p.low_value) : "—"}
                      </td>
                      <td className="py-2.5 px-3 text-text-secondary text-right">
                        {p.num_estimates !== null ? p.num_estimates : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* CLAUDE.md rule 4: forecast data needs its own disclaimer, beyond
          the page-level informational one — the previous footnote here
          never said "not investment advice." */}
      <div className="text-[11px] text-text-tertiary border-t border-border/50 pt-2.5">
        These are third-party analyst estimates compiled from institutional brokers, not IndiScreener&apos;s own analysis. They do not constitute investment advice and are subject to periodic revision.
      </div>
    </div>
  );
}
