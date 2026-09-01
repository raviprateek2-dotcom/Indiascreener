"use client";

import { useState } from "react";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";

export interface EpsRevisionQuarter {
  period: string; // e.g. "Q1 FY26", "Q2 FY26", "FY26E", "FY27E"
  currentEps: number;
  eps30d: number;
  eps60d: number;
  eps90d: number;
  change90dPct: number;
  consensusRevenueCr: number;
  targetPriceMedian: number;
}

export interface AnalystRevisionSummary {
  totalAnalysts: number;
  buyCount: number;
  holdCount: number;
  sellCount: number;
  upgradesLast30d: number;
  downgradesLast30d: number;
  currentCmp: number;
  consensusTargetPrice: number;
  medianUpsidePct: number;
  revisionSentiment: "Strong Upgrades" | "Mild Upgrades" | "Neutral" | "Mild Downgrades" | "Sharp Downgrades";
  periods: EpsRevisionQuarter[];
}

interface AnalystRevisionDriftProps {
  symbol: string;
  companyName: string;
  summary?: AnalystRevisionSummary;
  className?: string;
}

const DEFAULT_MOCK_SUMMARY: AnalystRevisionSummary = {
  totalAnalysts: 34,
  buyCount: 26,
  holdCount: 6,
  sellCount: 2,
  upgradesLast30d: 8,
  downgradesLast30d: 1,
  currentCmp: 1450.0,
  consensusTargetPrice: 1720.0,
  medianUpsidePct: 18.6,
  revisionSentiment: "Strong Upgrades",
  periods: [
    {
      period: "Q2 FY26",
      currentEps: 16.4,
      eps30d: 16.1,
      eps60d: 15.8,
      eps90d: 15.2,
      change90dPct: 7.89,
      consensusRevenueCr: 41200,
      targetPriceMedian: 1680,
    },
    {
      period: "Q3 FY26",
      currentEps: 17.2,
      eps30d: 16.8,
      eps60d: 16.3,
      eps90d: 15.9,
      change90dPct: 8.18,
      consensusRevenueCr: 42800,
      targetPriceMedian: 1710,
    },
    {
      period: "FY26E",
      currentEps: 68.5,
      eps30d: 66.8,
      eps60d: 64.9,
      eps90d: 63.2,
      change90dPct: 8.39,
      consensusRevenueCr: 168500,
      targetPriceMedian: 1720,
    },
    {
      period: "FY27E",
      currentEps: 79.4,
      eps30d: 77.2,
      eps60d: 75.0,
      eps90d: 73.1,
      change90dPct: 8.62,
      consensusRevenueCr: 191200,
      targetPriceMedian: 1950,
    },
  ],
};

export function AnalystRevisionDrift({
  symbol,
  companyName,
  summary = DEFAULT_MOCK_SUMMARY,
  className = "",
}: AnalystRevisionDriftProps) {
  const [activeHorizon, setActiveHorizon] = useState<"90D" | "60D" | "30D">("90D");

  const sentimentColor =
    summary.revisionSentiment.includes("Upgrade")
      ? "text-gain border-gain/30 bg-gain/10"
      : summary.revisionSentiment.includes("Downgrade")
        ? "text-loss border-loss/30 bg-loss/10"
        : "text-text-secondary border-border bg-surface";

  return (
    <section
      aria-labelledby="analyst-revision-drift-heading"
      className={`flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 ${className}`}
    >
      {/* Header & Sentiment Badge */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3
              id="analyst-revision-drift-heading"
              className="font-display text-card-heading text-text-primary"
            >
              90-Day Earnings Revision Drift & Consensus Trajectory
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-caption font-semibold ${sentimentColor}`}
            >
              {summary.revisionSentiment}
            </span>
          </div>
          <p className="mt-1 text-caption text-text-secondary">
            Tracking consensus forward EPS and revenue estimate drift across {summary.totalAnalysts} institutional brokerages covering {companyName} ({symbol}).
          </p>
        </div>

        {/* Horizon Tabs */}
        <div className="flex items-center gap-1 rounded-lg border border-border bg-elevated/40 p-1">
          {(["90D", "60D", "30D"] as const).map((horizon) => (
            <button
              key={horizon}
              type="button"
              onClick={() => setActiveHorizon(horizon)}
              className={`rounded px-2.5 py-1 text-caption font-medium transition-colors ${
                activeHorizon === horizon
                  ? "bg-accent text-accent-contrast shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {horizon} Drift
            </button>
          ))}
        </div>
      </div>

      {/* Institutional Consensus Summary KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Consensus Target Price
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-subheading font-bold text-text-primary">
              {formatCurrency(summary.consensusTargetPrice)}
            </span>
            <span
              className={`text-caption font-semibold ${
                summary.medianUpsidePct >= 0 ? "text-gain" : "text-loss"
              }`}
            >
              {summary.medianUpsidePct >= 0 ? "+" : ""}
              {formatPercent(summary.medianUpsidePct)}
            </span>
          </div>
          <span className="text-micro text-text-secondary">
            CMP: {formatCurrency(summary.currentCmp)}
          </span>
        </div>

        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Brokerage Ratings Split
          </span>
          <div className="mt-1 flex items-center gap-1.5 font-display text-subheading font-bold text-text-primary">
            <span className="text-gain">{summary.buyCount} Buy</span>
            <span className="text-text-secondary font-normal">/</span>
            <span className="text-accent">{summary.holdCount} Hold</span>
            <span className="text-text-secondary font-normal">/</span>
            <span className="text-loss">{summary.sellCount} Sell</span>
          </div>
          <span className="text-micro text-text-secondary">
            {summary.totalAnalysts} Analysts Tracking
          </span>
        </div>

        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Last 30-Day Upgrades
          </span>
          <div className="mt-1 font-display text-subheading font-bold text-gain">
            +{summary.upgradesLast30d} Upgrades
          </div>
          <span className="text-micro text-text-secondary">
            Upward EPS Revisions
          </span>
        </div>

        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Last 30-Day Downgrades
          </span>
          <div className="mt-1 font-display text-subheading font-bold text-loss">
            {summary.downgradesLast30d} Downgrades
          </div>
          <span className="text-micro text-text-secondary">
            Estimate Cuts
          </span>
        </div>
      </div>

      {/* Detailed EPS Revision Trajectory Table */}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="w-full text-left text-body">
          <thead className="border-b border-border bg-elevated/40 text-caption font-semibold text-text-secondary uppercase tracking-wider">
            <tr>
              <th scope="col" className="p-3">Period</th>
              <th scope="col" className="p-3 text-right">Current Consensus EPS</th>
              <th scope="col" className="p-3 text-right">30 Days Ago</th>
              <th scope="col" className="p-3 text-right">60 Days Ago</th>
              <th scope="col" className="p-3 text-right">90 Days Ago</th>
              <th scope="col" className="p-3 text-right">90D Revision Drift</th>
              <th scope="col" className="p-3 text-right">Consensus Rev (Cr)</th>
              <th scope="col" className="p-3 text-right">Target Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {summary.periods.map((row) => (
              <tr key={row.period} className="hover:bg-elevated/30 transition-colors">
                <td className="p-3 font-semibold text-text-primary">{row.period}</td>
                <td className="p-3 text-right font-bold text-accent">
                  ₹{formatRatio(row.currentEps, 2)}
                </td>
                <td className="p-3 text-right text-text-secondary">
                  ₹{formatRatio(row.eps30d, 2)}
                </td>
                <td className="p-3 text-right text-text-secondary">
                  ₹{formatRatio(row.eps60d, 2)}
                </td>
                <td className="p-3 text-right text-text-secondary">
                  ₹{formatRatio(row.eps90d, 2)}
                </td>
                <td className="p-3 text-right">
                  <span
                    className={`inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold text-caption ${
                      row.change90dPct >= 0
                        ? "bg-gain/10 text-gain"
                        : "bg-loss/10 text-loss"
                    }`}
                  >
                    {row.change90dPct >= 0 ? "▲ +" : "▼ "}
                    {formatPercent(row.change90dPct)}
                  </span>
                </td>
                <td className="p-3 text-right font-medium text-text-primary">
                  ₹{row.consensusRevenueCr.toLocaleString("en-IN")} Cr
                </td>
                <td className="p-3 text-right font-semibold text-text-primary">
                  {formatCurrency(row.targetPriceMedian)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Institutional Explanatory Footnote */}
      <div className="rounded-lg border border-border bg-elevated/20 p-3 text-caption text-text-secondary">
        <p>
          <strong className="text-text-primary">Institutional Alpha Context:</strong> Academic research shows that companies experiencing consecutive positive earnings estimate revisions (trailing 90-day consensus EPS change &gt; +5%) exhibit significant post-earnings announcement drift (PEAD) and forward price momentum.
        </p>
      </div>
    </section>
  );
}
