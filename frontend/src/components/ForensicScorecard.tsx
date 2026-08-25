"use client";

import React, { useState } from "react";
import type { CompanyForensicsResponse, PiotroskiCriterion } from "@/lib/types";
import { EM_DASH } from "@/lib/format";

interface ForensicScorecardProps {
  forensics: CompanyForensicsResponse;
}

export function ForensicScorecard({ forensics }: ForensicScorecardProps) {
  const [showCriteria, setShowCriteria] = useState(false);
  const [showBeneishIndices, setShowBeneishIndices] = useState(false);
  const [showAltmanComponents, setShowAltmanComponents] = useState(false);
  const { piotroski_f_score, altman_z_score, beneish_m_score, camel_scorecard, is_financial } = forensics;

  const getScoreColorClass = (score: number | null, max: number = 9) => {
    if (score === null) return "text-text-secondary";
    const ratio = score / max;
    if (ratio >= 0.75) return "text-gain";
    if (ratio >= 0.45) return "text-warning";
    return "text-loss";
  };

  const getScoreBgClass = (score: number | null, max: number = 9) => {
    if (score === null) return "bg-text-secondary";
    const ratio = score / max;
    if (ratio >= 0.75) return "bg-gain";
    if (ratio >= 0.45) return "bg-warning";
    return "bg-loss";
  };

  const getZoneColorClass = (zone: string) => {
    if (zone === "green" || zone.includes("Safe") || zone.includes("Low Risk") || zone.includes("Robust") || zone.includes("Adequate")) {
      return "text-gain";
    }
    if (zone === "amber" || zone.includes("Grey") || zone.includes("Moderate") || zone.includes("Fair")) {
      return "text-warning";
    }
    return "text-loss";
  };

  const pScore = piotroski_f_score.score;

  return (
    <div
      className="rounded-lg border border-border bg-surface p-5 sm:p-6 flex flex-col gap-5 shadow-xs"
      data-testid="forensic-scorecard"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h3 className="font-display text-lg font-bold text-text-primary">
            Forensic Accounting & Health Audit
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            {is_financial
              ? "CAMEL Banking Model & Quality Factor Composite"
              : "Piotroski F-Score, Altman Z-Score Distress Model & Beneish Earnings Manipulation Checks"}
          </p>
        </div>
        <span className="self-start sm:self-auto text-xs font-semibold px-2.5 py-1 rounded-full bg-elevated border border-border text-text-secondary">
          {is_financial ? "Financial / Banking Institution" : "Standard Corporate Model"}
        </span>
      </div>

      {/* Main 3-Card Forensic Deck */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* 1. Piotroski F-Score */}
        <div className="p-4 rounded-md border border-border bg-elevated/40 flex flex-col gap-2 transition-colors hover:border-border-hover">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-text-secondary">
              Piotroski F-Score
            </span>
            <span className={`text-xl font-bold font-mono ${getScoreColorClass(pScore, piotroski_f_score.max_score)}`}>
              {pScore !== null ? `${pScore} / ${piotroski_f_score.max_score}` : EM_DASH}
            </span>
          </div>
          <div className={`text-xs font-semibold flex items-center gap-1.5 ${getScoreColorClass(pScore, piotroski_f_score.max_score)}`}>
            ● {piotroski_f_score.category}
          </div>
          <div className="h-1.5 rounded-full bg-border overflow-hidden mt-1">
            <div
              className={`h-full transition-all duration-500 rounded-full ${getScoreBgClass(pScore, piotroski_f_score.max_score)}`}
              style={{
                width: pScore !== null ? `${(pScore / piotroski_f_score.max_score) * 100}%` : "0%",
              }}
            />
          </div>
        </div>

        {/* 2. Altman Z-Score */}
        <div className="p-4 rounded-md border border-border bg-elevated/40 flex flex-col gap-2 transition-colors hover:border-border-hover">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-text-secondary">
              Altman Z-Score
            </span>
            <span className={`text-xl font-bold font-mono ${getZoneColorClass(altman_z_score.zone_color)}`}>
              {altman_z_score.score !== null ? altman_z_score.score.toFixed(2) : EM_DASH}
            </span>
          </div>
          <div className={`text-xs font-semibold flex items-center gap-1.5 ${getZoneColorClass(altman_z_score.zone_color)}`}>
            ● {altman_z_score.zone}
          </div>
          <p className="text-xs text-text-secondary leading-normal m-0">
            {altman_z_score.description}
          </p>
        </div>

        {/* 3. Beneish M-Score */}
        <div className="p-4 rounded-md border border-border bg-elevated/40 flex flex-col gap-2 transition-colors hover:border-border-hover">
          <div className="flex justify-between items-center">
            <span className="text-xs font-semibold text-text-secondary">
              Beneish M-Score
            </span>
            <span className={`text-xl font-bold font-mono ${getZoneColorClass(beneish_m_score.risk_level)}`}>
              {beneish_m_score.score !== null ? beneish_m_score.score.toFixed(2) : EM_DASH}
            </span>
          </div>
          <div className={`text-xs font-semibold flex items-center gap-1.5 ${getZoneColorClass(beneish_m_score.risk_level)}`}>
            ● {beneish_m_score.manipulation_risk}
          </div>
          <p className="text-xs text-text-secondary leading-normal m-0">
            {beneish_m_score.description}
          </p>
        </div>
      </div>

      {/* CAMEL Banking Scorecard (if banking/NBFC) */}
      {camel_scorecard && (
        <div className="p-4 rounded-md border border-border bg-elevated/40 flex flex-col gap-3">
          <div className="flex justify-between items-center flex-wrap gap-2">
            <span className="text-xs font-bold text-text-primary">
              {camel_scorecard.title}
            </span>
            <span className="text-xs font-semibold text-gain font-mono">
              Net Profit: ₹{camel_scorecard.net_profit.toLocaleString()} Cr
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2">
            {camel_scorecard.pillars.map((p) => (
              <div
                key={p.name}
                className="p-2.5 rounded-md bg-surface border border-border text-xs flex flex-col gap-0.5"
              >
                <span className="text-text-secondary text-[11px] block truncate">
                  {p.name}
                </span>
                <span className="font-bold text-text-primary font-mono text-sm">
                  {p.value}
                </span>
                <span className={`text-[11px] font-semibold block ${getZoneColorClass(p.status)}`}>
                  {p.status} ({p.benchmark})
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 9-Criteria Piotroski Audit Breakdown */}
      {piotroski_f_score.criteria && piotroski_f_score.criteria.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowCriteria(!showCriteria)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-ring rounded-xs cursor-pointer py-1"
          >
            <span>{showCriteria ? "▲ Hide" : "▼ View"} 9-Criteria Piotroski Audit</span>
          </button>

          {showCriteria && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-fadeIn">
              {piotroski_f_score.criteria.map((c: PiotroskiCriterion) => (
                <div
                  key={c.id}
                  className="p-3 rounded-md border border-border bg-elevated/40 flex justify-between items-center gap-2"
                >
                  <div className="flex flex-col gap-0.5">
                    <div className="text-xs font-semibold text-text-primary">
                      {c.name}
                    </div>
                    <div className="text-[11px] text-text-secondary">
                      {c.category} • {c.detail}
                    </div>
                  </div>
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md border shrink-0 ${
                      c.passed
                        ? "bg-gain/10 border-gain/20 text-gain"
                        : "bg-loss/10 border-loss/20 text-loss"
                    }`}
                  >
                    {c.passed ? "+1 Pass" : "0 Fail"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Altman Z-Score Component Ratios Breakdown */}
      {altman_z_score.components && Object.keys(altman_z_score.components).length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowAltmanComponents(!showAltmanComponents)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-ring rounded-xs cursor-pointer py-1"
          >
            <span>{showAltmanComponents ? "▲ Hide" : "▼ View"} Altman Z-Score Factor Ratios</span>
          </button>

          {showAltmanComponents && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 animate-fadeIn">
              {[
                {
                  key: "working_capital_to_assets",
                  name: "X₁: Working Capital / Assets",
                  value: altman_z_score.components.working_capital_to_assets,
                  desc: "Liquidity buffer relative to total assets",
                },
                {
                  key: "retained_earnings_to_assets",
                  name: "X₂: Retained Earnings / Assets",
                  value: altman_z_score.components.retained_earnings_to_assets,
                  desc: "Cumulative profitability and reinvestment",
                },
                {
                  key: "ebit_to_assets",
                  name: "X₃: EBIT / Assets",
                  value: altman_z_score.components.ebit_to_assets,
                  desc: "Asset productivity independent of tax/leverage",
                },
                {
                  key: "book_equity_to_liabilities",
                  name: "X₄: Book Equity / Liabilities",
                  value: altman_z_score.components.book_equity_to_liabilities,
                  desc: "Solvency buffer before liabilities exceed equity",
                },
              ].map((comp) => (
                <div
                  key={comp.key}
                  className="p-3 rounded-md border border-border bg-elevated/40 flex flex-col gap-1"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-semibold text-text-secondary truncate">
                      {comp.name}
                    </span>
                    <span className="text-xs font-bold text-text-primary font-mono shrink-0">
                      {comp.value !== undefined && comp.value !== null ? comp.value.toFixed(3) : "—"}
                    </span>
                  </div>
                  <span className="text-[11px] text-text-secondary leading-tight">
                    {comp.desc}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Beneish M-Score 5 Sub-Indices Breakdown */}
      {beneish_m_score.indices && Object.keys(beneish_m_score.indices).length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowBeneishIndices(!showBeneishIndices)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline focus-ring rounded-xs cursor-pointer py-1"
          >
            <span>{showBeneishIndices ? "▲ Hide" : "▼ View"} Beneish M-Score Forensic Indices (5-Factor)</span>
          </button>

          {showBeneishIndices && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-fadeIn">
              {[
                {
                  key: "sales_growth_index",
                  name: "SGI (Sales Growth Index)",
                  value: beneish_m_score.indices.sales_growth_index,
                  desc: "Ratio of current sales to prior sales",
                  flagged: (beneish_m_score.indices.sales_growth_index ?? 0) > 1.4,
                },
                {
                  key: "gross_margin_index",
                  name: "GMI (Gross Margin Index)",
                  value: beneish_m_score.indices.gross_margin_index,
                  desc: "Prior gross margin / Current gross margin (>1 = margin pressure)",
                  flagged: (beneish_m_score.indices.gross_margin_index ?? 0) > 1.2,
                },
                {
                  key: "asset_quality_index",
                  name: "AQI (Asset Quality Index)",
                  value: beneish_m_score.indices.asset_quality_index,
                  desc: "Non-current asset capitalization trajectory",
                  flagged: (beneish_m_score.indices.asset_quality_index ?? 0) > 1.25,
                },
                {
                  key: "leverage_index",
                  name: "LVGI (Leverage Index)",
                  value: beneish_m_score.indices.leverage_index,
                  desc: "Total debt to assets expansion index",
                  flagged: (beneish_m_score.indices.leverage_index ?? 0) > 1.3,
                },
                {
                  key: "total_accruals_ratio",
                  name: "TATA (Total Accruals to Assets)",
                  value: beneish_m_score.indices.total_accruals_ratio,
                  desc: "(Net Income - CFO) / Total Assets (>0 = accrual bias)",
                  flagged: (beneish_m_score.indices.total_accruals_ratio ?? 0) > 0.08,
                },
              ].map((idx) => (
                <div
                  key={idx.key}
                  className="p-3 rounded-md border border-border bg-elevated/40 flex flex-col gap-1"
                >
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-xs font-semibold text-text-secondary truncate">
                      {idx.name}
                    </span>
                    <span
                      className={`text-xs font-bold font-mono shrink-0 ${
                        idx.flagged ? "text-loss" : "text-gain"
                      }`}
                    >
                      {idx.value !== undefined && idx.value !== null ? idx.value.toFixed(3) : "—"}
                    </span>
                  </div>
                  <span className="text-[11px] text-text-secondary leading-tight">
                    {idx.desc}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
