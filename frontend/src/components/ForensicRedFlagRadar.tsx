"use client";

import React, { useState } from "react";
import { ShieldCheck, AlertTriangle, CheckCircle, Info } from "lucide-react";

export interface ForensicRedFlagProps {
  symbol: string;
  name: string;
  threeYearCumulativeOcfCr: number;
  threeYearCumulativePatCr: number;
  contingentLiabilitiesCr?: number;
  netWorthCr?: number;
  promoterPledgePct?: number;
  promoterHoldingPct?: number;
  workingCapitalDays?: number;
  altmanZScore?: number;
  piotroskiScore?: number;
}

export function ForensicRedFlagRadar({
  symbol,
  name,
  threeYearCumulativeOcfCr,
  threeYearCumulativePatCr,
  contingentLiabilitiesCr = 0,
  netWorthCr = 1000,
  promoterPledgePct = 0,
  promoterHoldingPct = 65,
  workingCapitalDays = 45,
  altmanZScore = 4.2,
  piotroskiScore = 8,
}: ForensicRedFlagProps) {
  const [activeTab, setActiveTab] = useState<"all" | "flags" | "strengths">("all");

  // 1. OCF vs PAT Quality Ratio
  const ocfPatRatio =
    threeYearCumulativePatCr > 0
      ? threeYearCumulativeOcfCr / threeYearCumulativePatCr
      : 1.0;

  const isOcfStrong = ocfPatRatio >= 0.85;
  const isOcfSevereWarning = ocfPatRatio < 0.50 || threeYearCumulativeOcfCr < 0;

  // 2. Contingent Liabilities % of Net Worth
  const contingentPctOfNw = netWorthCr > 0 ? (contingentLiabilitiesCr / netWorthCr) * 100 : 0;
  const isContingentRisky = contingentPctOfNw > 25;

  // 3. Pledged Shares
  const isPledgeRisky = promoterPledgePct > 15;

  // 4. Working Capital Cycle
  const isWcStretched = workingCapitalDays > 120;

  // 5. Altman Z
  const isAltmanSafe = altmanZScore >= 3.0;

  // Composite Forensic Health Score (0 - 100)
  let healthScore = 100;
  if (isOcfSevereWarning) healthScore -= 30;
  else if (!isOcfStrong) healthScore -= 15;
  if (isContingentRisky) healthScore -= 20;
  if (isPledgeRisky) healthScore -= 20;
  if (isWcStretched) healthScore -= 15;
  if (!isAltmanSafe) healthScore -= 15;
  if (piotroskiScore < 5) healthScore -= 15;
  healthScore = Math.max(10, Math.min(100, healthScore));

  const healthTier =
    healthScore >= 80
      ? { label: "Pristine Governance", color: "text-gain-strong", bg: "bg-gain/10", border: "border-gain/30" }
      : healthScore >= 60
      ? { label: "Moderate Risk", color: "text-accent", bg: "bg-accent/10", border: "border-accent/30" }
      : { label: "High Risk Red Flags", color: "text-loss-strong", bg: "bg-loss/10", border: "border-loss/30" };

  const CHECKS = [
    {
      title: "Cash Flow vs Net Profit (3Y Cumulative)",
      description: `3Y Operating Cash Flow of ₹${threeYearCumulativeOcfCr.toLocaleString("en-IN")} Cr vs PAT of ₹${threeYearCumulativePatCr.toLocaleString("en-IN")} Cr (Conversion: ${(ocfPatRatio * 100).toFixed(0)}%).`,
      passed: isOcfStrong,
      severity: isOcfSevereWarning ? "high" : !isOcfStrong ? "medium" : "low",
      tip: isOcfStrong ? "Earnings are fully backed by hard operational cash flow." : "Operating cash lags accounting net income; check debtor days.",
    },
    {
      title: "Promoter Pledged Shares",
      description: `${promoterPledgePct.toFixed(1)}% of promoter holdings pledged (Promoter stake: ${promoterHoldingPct.toFixed(1)}%).`,
      passed: !isPledgeRisky,
      severity: isPledgeRisky ? "high" : "low",
      tip: isPledgeRisky ? "High pledging exposes the equity to margin liquidation risk during market corrections." : "Promoters have unencumbered equity stake.",
    },
    {
      title: "Contingent Liabilities Exposure",
      description: `Contingent liabilities represent ${contingentPctOfNw.toFixed(1)}% of total Net Worth (₹${contingentLiabilitiesCr.toLocaleString("en-IN")} Cr).`,
      passed: !isContingentRisky,
      severity: isContingentRisky ? "high" : "low",
      tip: isContingentRisky ? "Potential off-balance sheet legal/tax claims exceed 25% of net worth." : "Off-balance sheet obligations are comfortably low.",
    },
    {
      title: "Working Capital Cash Conversion Cycle",
      description: `Working capital cycle stands at ${workingCapitalDays} days.`,
      passed: !isWcStretched,
      severity: isWcStretched ? "medium" : "low",
      tip: isWcStretched ? "Cash is tied up in working capital longer than industry average." : "Efficient inventory and debtor turnaround.",
    },
    {
      title: "Bankruptcy Risk (Altman Z-Score)",
      description: `Altman Z-Score is ${altmanZScore.toFixed(2)} (Safe zone threshold > 3.0).`,
      passed: isAltmanSafe,
      severity: !isAltmanSafe ? "high" : "low",
      tip: isAltmanSafe ? "Company sits firmly in the Safe Zone with near-zero solvency distress." : "Grey or distress zone: high leverage and weak liquid coverage.",
    },
  ];

  const filteredChecks =
    activeTab === "flags"
      ? CHECKS.filter((c) => !c.passed)
      : activeTab === "strengths"
      ? CHECKS.filter((c) => c.passed)
      : CHECKS;

  return (
    <div className="rounded-2xl border border-border/80 bg-surface/90 backdrop-blur-md p-5 sm:p-7 shadow-lg flex flex-col gap-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-accent" />
            <span className="text-[11px] uppercase tracking-wider font-mono font-bold text-accent">
              Forensic Governance & Earnings Radar
            </span>
          </div>
          <h3 className="font-display text-lg sm:text-xl font-extrabold text-text-primary mt-1">
            Forensic Health Scorecard
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            Automated red flag detection for {name} ({symbol}) across cash conversion, pledging, and hidden claims.
          </p>
        </div>

        {/* Score Pill */}
        <div className="flex items-center gap-3 self-start sm:self-auto">
          <div className="text-right">
            <span className="text-[10px] uppercase font-mono text-text-secondary block">
              Governance Score
            </span>
            <div className="flex items-baseline justify-end gap-1">
              <span className="font-mono text-2xl font-extrabold text-text-primary">
                {healthScore}
              </span>
              <span className="text-xs text-text-secondary font-mono">/ 100</span>
            </div>
          </div>
          <div className={`px-3 py-1 rounded-xl border text-xs font-bold ${healthTier.color} ${healthTier.bg} ${healthTier.border}`}>
            {healthTier.label}
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-border/40 pb-2 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("all")}
          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
            activeTab === "all"
              ? "bg-accent text-accent-contrast font-bold"
              : "text-text-secondary hover:text-text-primary hover:bg-surface-muted"
          }`}
        >
          All Checks ({CHECKS.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("flags")}
          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
            activeTab === "flags"
              ? "bg-loss-strong text-white font-bold"
              : "text-text-secondary hover:text-text-primary hover:bg-surface-muted"
          }`}
        >
          Watchouts ({CHECKS.filter((c) => !c.passed).length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("strengths")}
          className={`px-3 py-1 rounded-lg font-medium transition-colors ${
            activeTab === "strengths"
              ? "bg-gain-strong text-white font-bold"
              : "text-text-secondary hover:text-text-primary hover:bg-surface-muted"
          }`}
        >
          Strengths ({CHECKS.filter((c) => c.passed).length})
        </button>
      </div>

      {/* Checks Grid */}
      <div className="flex flex-col gap-3">
        {filteredChecks.map((check, idx) => (
          <div
            key={idx}
            className={`p-4 rounded-xl border transition-all ${
              check.passed
                ? "bg-surface-muted/30 border-border/60"
                : check.severity === "high"
                ? "bg-loss/5 border-loss/30"
                : "bg-accent/5 border-accent/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5 shrink-0">
                {check.passed ? (
                  <CheckCircle className="h-4 w-4 text-gain-strong" />
                ) : (
                  <AlertTriangle className={`h-4 w-4 ${check.severity === "high" ? "text-loss-strong" : "text-accent"}`} />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-bold text-text-primary">{check.title}</h4>
                  <span
                    className={`text-[10px] uppercase font-mono px-2 py-0.5 rounded-full font-semibold ${
                      check.passed
                        ? "bg-gain/10 text-gain-strong"
                        : check.severity === "high"
                        ? "bg-loss/10 text-loss-strong"
                        : "bg-accent/10 text-accent"
                    }`}
                  >
                    {check.passed ? "Verified Clean" : check.severity === "high" ? "High Red Flag" : "Watchout"}
                  </span>
                </div>
                <p className="text-xs text-text-secondary mt-1">{check.description}</p>
                <div className="mt-2 text-[11px] font-medium text-text-secondary/90 flex items-center gap-1.5 bg-surface/60 p-2 rounded-lg border border-border/40">
                  <Info className="h-3 w-3 text-accent shrink-0" />
                  <span>{check.tip}</span>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
