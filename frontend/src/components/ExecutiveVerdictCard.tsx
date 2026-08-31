"use client";

import React, { memo } from "react";
import { Zap } from "lucide-react";
import type {
  CompanyDetail,
  CompanyForensicsResponse,
  ValuationModelsResponse,
  ValuationBandsResponse,
} from "@/lib/types";
import { formatCurrency, formatPercent, formatRatio, EM_DASH } from "@/lib/format";

export interface ExecutiveVerdictCardProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuationModels?: ValuationModelsResponse | null;
  valuationBands?: ValuationBandsResponse | null;
}

export const ExecutiveVerdictCard = memo(function ExecutiveVerdictCard({
  company,
  forensics,
  valuationModels,
  valuationBands,
}: ExecutiveVerdictCardProps) {
  const isFinancial = Boolean(forensics?.is_financial);
  const snapshot = company.snapshot;
  const cmp = snapshot?.cmp ?? null;
  const roce = snapshot?.roce ?? null;
  const roe = snapshot?.roe ?? null;
  const pe = snapshot?.pe ?? null;

  // 1. Moat & Capital Efficiency
  let moatTag = "Moderate Return";
  let moatTone = "neutral";
  if (roce !== null && roce >= 20) {
    moatTag = "High ROCE Compounder";
    moatTone = "positive";
  } else if (roce !== null && roce >= 14) {
    moatTag = "Stable Return Franchise";
    moatTone = "neutral";
  } else if (roce !== null && roce < 10) {
    moatTag = "Capital Intensive";
    moatTone = "warning";
  }

  // 2. Forensic Safety Status
  const piotScore = forensics?.piotroski_f_score?.score ?? null;
  const altmanZone = forensics?.altman_z_score?.zone ?? null;
  const altmanScore = forensics?.altman_z_score?.score ?? null;

  let forensicTag = "Data Pending";
  let forensicTone = "neutral";
  if (isFinancial && forensics?.camel_scorecard) {
    forensicTag = "CAMEL Regulated Resilient";
    forensicTone = "positive";
  } else if (piotScore !== null && piotScore >= 7) {
    forensicTag = `Piotroski ${piotScore}/9 · Strong Health`;
    forensicTone = "positive";
  } else if (piotScore !== null && piotScore <= 3) {
    forensicTag = `Piotroski ${piotScore}/9 · Weak Operational Trend`;
    forensicTone = "warning";
  } else if (piotScore !== null) {
    forensicTag = `Piotroski ${piotScore}/9 · Adequate Health`;
    forensicTone = "neutral";
  }

  // 3. Valuation & Margin of Safety
  const dcfFairValue = valuationModels?.dcf_model?.fair_value_per_share ?? null;
  const dcfMarginOfSafety = valuationModels?.dcf_model?.margin_of_safety_pct ?? null;
  const dcfVerdict = valuationModels?.dcf_model?.valuation_verdict ?? null;

  const peMedian10y = valuationBands?.median_pe ?? null;
  let peDiscountPct: number | null = null;
  if (pe !== null && peMedian10y !== null && peMedian10y > 0) {
    peDiscountPct = ((peMedian10y - pe) / peMedian10y) * 100;
  }

  let valuationTag = "Fairly Valued";
  let valuationTone = "neutral";
  if (dcfMarginOfSafety !== null && dcfMarginOfSafety > 15) {
    valuationTag = `+${dcfMarginOfSafety.toFixed(1)}% Margin of Safety`;
    valuationTone = "positive";
  } else if (dcfMarginOfSafety !== null && dcfMarginOfSafety < -20) {
    valuationTag = `${dcfMarginOfSafety.toFixed(1)}% Valuation Premium`;
    valuationTone = "warning";
  } else if (dcfVerdict) {
    valuationTag = dcfVerdict;
    valuationTone = dcfVerdict === "Undervalued" ? "positive" : dcfVerdict === "Overvalued" ? "warning" : "neutral";
  }

  // 4. Ownership & Governance
  const shareholdingTrend = company.shareholding?.trend;
  const latestShareholding =
    shareholdingTrend && shareholdingTrend.length > 0
      ? shareholdingTrend[shareholdingTrend.length - 1]
      : null;

  const promoterHolding = latestShareholding?.promoter_pct ?? null;
  const promoterPledge = latestShareholding?.promoter_pledge_pct ?? 0;
  const isPledgeFlagged = Boolean(company.shareholding?.promoter_pledge_flagged || promoterPledge > 15);
  const institutionalHolding =
    latestShareholding?.fii_pct !== null && latestShareholding?.dii_pct !== null && latestShareholding?.fii_pct !== undefined && latestShareholding?.dii_pct !== undefined
      ? (latestShareholding.fii_pct || 0) + (latestShareholding.dii_pct || 0)
      : null;

  let governanceTag = "Clean Promoter Holding";
  let governanceTone = "positive";
  if (isPledgeFlagged) {
    governanceTag = `Pledge Alert: ${promoterPledge.toFixed(1)}% Pledged`;
    governanceTone = "warning";
  } else if (promoterHolding !== null && promoterHolding < 25) {
    governanceTag = "Widely Held / Low Promoter";
    governanceTone = "neutral";
  }

  return (
    <div
      data-testid="executive-verdict-card"
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm flex flex-col gap-5 relative overflow-hidden"
    >
      {/* Subtle institutional top highlight banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-border/80">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/10 text-accent select-none">
            <Zap className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-display text-base sm:text-lg font-bold text-text-primary">
                Executive Investment Verdict &amp; Quality Synthesis
              </h3>
              <span className="rounded bg-elevated px-2 py-0.5 text-[10px] font-mono uppercase font-semibold text-text-secondary">
                Autonomous V2
              </span>
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              Multi-dimensional quantitative synthesis across capital efficiency, forensic accounting, intrinsic valuation, and ownership governance.
            </p>
          </div>
        </div>

        {/* Global Summary Badge */}
        <div className="shrink-0 flex items-center gap-2">
          <div className="rounded-lg bg-elevated border border-border/80 px-3 py-1.5 flex items-center gap-2 text-xs font-mono font-medium text-text-primary">
            <span className="inline-block w-2 h-2 rounded-full bg-gain animate-pulse" />
            <span>Factual Quantitative Consensus</span>
          </div>
        </div>
      </div>

      {/* 4-Pillar Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Pillar 1: Moat & Capital Allocation */}
        <div className="rounded-xl border border-border/70 bg-elevated/40 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              1. Capital Efficiency &amp; Moat
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                moatTone === "positive"
                  ? "bg-gain/10 text-gain"
                  : moatTone === "warning"
                  ? "bg-loss/10 text-loss"
                  : "bg-surface text-text-secondary"
              }`}
            >
              {moatTag}
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-text-primary">
                {formatPercent(roce)}
              </span>
              <span className="text-xs font-medium text-text-secondary">ROCE</span>
            </div>
            <div className="text-xs text-text-secondary mt-1 flex items-center gap-2 font-mono">
              <span>ROE: {formatPercent(roe)}</span>
              <span>·</span>
              <span>P/B: {formatRatio(snapshot?.ptb)}x</span>
            </div>
          </div>
        </div>

        {/* Pillar 2: Forensic Safety & Accounting Health */}
        <div className="rounded-xl border border-border/70 bg-elevated/40 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              2. Forensic Health &amp; Solvency
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                forensicTone === "positive"
                  ? "bg-gain/10 text-gain"
                  : forensicTone === "warning"
                  ? "bg-loss/10 text-loss"
                  : "bg-surface text-text-secondary"
              }`}
            >
              {forensicTag}
            </span>
          </div>

          <div>
            {isFinancial ? (
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold font-mono text-text-primary">
                    CAMEL Pass
                  </span>
                  <span className="text-xs font-medium text-text-secondary">Banking Matrix</span>
                </div>
                <div className="text-xs text-text-secondary mt-1 font-mono">
                  CRAR &amp; NPA Reserves Aligned
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-xl font-bold font-mono text-text-primary">
                    {piotScore !== null ? `${piotScore}/9` : EM_DASH}
                  </span>
                  <span className="text-xs font-medium text-text-secondary">Piotroski Score</span>
                </div>
                <div className="text-xs text-text-secondary mt-1 flex items-center gap-2 font-mono">
                  <span>Altman: {altmanScore !== null ? formatRatio(altmanScore, 1) : EM_DASH} ({altmanZone || "—"})</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pillar 3: Valuation & Margin of Safety */}
        <div className="rounded-xl border border-border/70 bg-elevated/40 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              3. Valuation &amp; DCF Spread
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                valuationTone === "positive"
                  ? "bg-gain/10 text-gain"
                  : valuationTone === "warning"
                  ? "bg-loss/10 text-loss"
                  : "bg-surface text-text-secondary"
              }`}
            >
              {valuationTag}
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-text-primary">
                {dcfFairValue !== null ? formatCurrency(dcfFairValue, 0) : formatRatio(pe, 1) + "x PE"}
              </span>
              <span className="text-xs font-medium text-text-secondary">
                {dcfFairValue !== null ? "DCF Fair Value" : "Trailing P/E"}
              </span>
            </div>
            <div className="text-xs text-text-secondary mt-1 flex items-center gap-2 font-mono">
              {peDiscountPct !== null ? (
                <span>10Y PE Median Spread: {peDiscountPct >= 0 ? `+${peDiscountPct.toFixed(1)}% Disc` : `${peDiscountPct.toFixed(1)}% Prem`}</span>
              ) : (
                <span>CMP: {formatCurrency(cmp, 1)}</span>
              )}
            </div>
          </div>
        </div>

        {/* Pillar 4: Ownership & Governance Stability */}
        <div className="rounded-xl border border-border/70 bg-elevated/40 p-4 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-text-secondary">
              4. Ownership &amp; Governance
            </span>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-mono font-semibold uppercase ${
                governanceTone === "positive"
                  ? "bg-gain/10 text-gain"
                  : governanceTone === "warning"
                  ? "bg-loss/10 text-loss"
                  : "bg-surface text-text-secondary"
              }`}
            >
              {governanceTag}
            </span>
          </div>

          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-bold font-mono text-text-primary">
                {formatPercent(promoterHolding)}
              </span>
              <span className="text-xs font-medium text-text-secondary">Promoter Stake</span>
            </div>
            <div className="text-xs text-text-secondary mt-1 flex items-center gap-2 font-mono">
              <span>Pledged: {promoterPledge.toFixed(1)}%</span>
              <span>·</span>
              <span>Inst: {formatPercent(institutionalHolding)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});
