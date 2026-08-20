"use client";

import React from "react";
import type { TargetPriceData } from "@/lib/types";
import { formatCurrency, formatDate, formatUpsidePct } from "@/lib/format";

interface TargetPriceSectionProps {
  targetPrice: TargetPriceData | null | undefined;
  cmp?: number | null;
}

export function TargetPriceSection({ targetPrice, cmp }: TargetPriceSectionProps) {
  if (!targetPrice || (targetPrice.target_mean === null && targetPrice.target_high === null)) {
    return (
      <div
        className="rounded-xl border border-border bg-surface p-5 text-center text-sm text-text-secondary"
        data-testid="target-price-empty"
      >
        <p className="font-medium text-text-primary mb-1">Price Target</p>
        <p className="text-xs">No analyst target price estimates available for this company.</p>
      </div>
    );
  }

  const mean = targetPrice.target_mean !== null && targetPrice.target_mean !== undefined ? Number(targetPrice.target_mean) : null;
  const high = targetPrice.target_high !== null && targetPrice.target_high !== undefined ? Number(targetPrice.target_high) : null;
  const low = targetPrice.target_low !== null && targetPrice.target_low !== undefined ? Number(targetPrice.target_low) : null;
  const median = targetPrice.target_median !== null && targetPrice.target_median !== undefined ? Number(targetPrice.target_median) : null;
  const numEstimates = targetPrice.target_num_estimates !== null && targetPrice.target_num_estimates !== undefined ? Number(targetPrice.target_num_estimates) : null;
  const upsidePct = targetPrice.upside_pct !== null && targetPrice.upside_pct !== undefined ? Number(targetPrice.upside_pct) : null;
  const cmpNum = cmp !== null && cmp !== undefined ? Number(cmp) : null;

  const isPositiveUpside = upsidePct !== null && upsidePct > 0;
  const isNegativeUpside = upsidePct !== null && upsidePct < 0;

  return (
    <div
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-5"
      data-testid="target-price-section"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Analyst Price Targets
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            12-month forward price consensus {targetPrice.date ? `· ${formatDate(targetPrice.date)}` : ""}
          </p>
        </div>

        {upsidePct !== null && (
          <div
            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold border ${
              isPositiveUpside
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : isNegativeUpside
                ? "bg-rose-500/10 text-rose-400 border-rose-500/30"
                : "bg-slate-500/10 text-slate-400 border-slate-500/30"
            }`}
          >
            Upside: {formatUpsidePct(upsidePct)}
          </div>
        )}
      </div>

      {/* Target Price Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-border/70 bg-base/50 p-3.5 flex flex-col">
          <span className="text-xs text-text-secondary">Mean Target</span>
          <span className="text-lg font-bold text-text-primary mt-1">
            {formatCurrency(mean)}
          </span>
          {cmpNum && mean && (
            <span className="text-[11px] text-text-tertiary mt-0.5">
              vs CMP {formatCurrency(cmpNum)}
            </span>
          )}
        </div>

        <div className="rounded-lg border border-border/70 bg-base/50 p-3.5 flex flex-col">
          <span className="text-xs text-text-secondary">High Target</span>
          <span className="text-lg font-bold text-emerald-400 mt-1">
            {formatCurrency(high)}
          </span>
          {cmpNum && high && (
            <span className="text-[11px] text-emerald-500/80 mt-0.5">
              +{(((high - cmpNum) / cmpNum) * 100).toFixed(1)}% max upside
            </span>
          )}
        </div>

        <div className="rounded-lg border border-border/70 bg-base/50 p-3.5 flex flex-col">
          <span className="text-xs text-text-secondary">Low Target</span>
          <span className="text-lg font-bold text-rose-400 mt-1">
            {formatCurrency(low)}
          </span>
          {cmpNum && low && (
            <span className="text-[11px] text-rose-500/80 mt-0.5">
              {(((low - cmpNum) / cmpNum) * 100).toFixed(1)}% downside
            </span>
          )}
        </div>

        <div className="rounded-lg border border-border/70 bg-base/50 p-3.5 flex flex-col">
          <span className="text-xs text-text-secondary">Median Target</span>
          <span className="text-lg font-bold text-text-primary mt-1">
            {formatCurrency(median)}
          </span>
          {numEstimates !== null && (
            <span className="text-[11px] text-text-tertiary mt-0.5">
              {numEstimates} estimate{numEstimates === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>

      {/* Target Price Range Bar (if both low and high are present) */}
      {low !== null && high !== null && high > low && (
        <div className="flex flex-col gap-2 pt-1">
          <div className="flex justify-between text-xs text-text-secondary">
            <span>Low: {formatCurrency(low)}</span>
            {mean !== null && <span className="font-semibold text-text-primary">Mean: {formatCurrency(mean)}</span>}
            <span>High: {formatCurrency(high)}</span>
          </div>

          <div className="relative h-3 w-full rounded-full bg-base overflow-hidden border border-border/50">
            {/* Background gradient from low to high */}
            <div className="absolute inset-0 bg-gradient-to-r from-rose-500/30 via-amber-400/30 to-emerald-500/30" />

            {/* Mean marker */}
            {mean !== null && (
              <div
                style={{
                  left: `${Math.max(0, Math.min(100, ((mean - low) / (high - low)) * 100))}%`,
                }}
                className="absolute top-0 bottom-0 w-1 bg-text-primary -translate-x-1/2 z-10"
                title={`Mean: ${formatCurrency(mean)}`}
              />
            )}

            {/* CMP marker if within or near range */}
            {cmpNum && (
              <div
                style={{
                  left: `${Math.max(0, Math.min(100, ((cmpNum - low) / (high - low)) * 100))}%`,
                }}
                className="absolute top-0 bottom-0 w-1 bg-accent -translate-x-1/2 z-10"
                title={`Current Price: ${formatCurrency(cmpNum)}`}
              />
            )}
          </div>

          <div className="flex justify-between text-[11px] text-text-tertiary">
            <span className="flex items-center gap-1">
              <span className="inline-block w-2 h-2 bg-text-primary rounded-sm" /> Mean Target
            </span>
            {cmpNum && (
              <span className="flex items-center gap-1 text-accent">
                <span className="inline-block w-2 h-2 bg-accent rounded-sm" /> Current Price ({formatCurrency(cmpNum)})
              </span>
            )}
          </div>
        </div>
      )}

      {/* Target Price Disclaimer note */}
      <div className="text-[11px] text-text-tertiary border-t border-border/50 pt-2.5">
        <span>
          Price targets are third-party analyst estimates compiled from institutional brokers. They do not constitute investment advice.
        </span>
      </div>
    </div>
  );
}
