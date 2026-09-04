"use client";

import React, { useState } from "react";
import type { CompanyForensicsResponse, PiotroskiCriterion } from "@/lib/types";
import { EM_DASH } from "@/lib/format";

interface ForensicScorecardProps {
  forensics: CompanyForensicsResponse;
}

function PiotroskiWaferGrid({ score, max = 9 }: { score: number | null; max?: number }) {
  const currentScore = score ?? 0;
  return (
    <div className="flex flex-col gap-1.5 mt-1" aria-hidden="true">
      <div className="grid grid-cols-9 gap-1">
        {Array.from({ length: max }, (_, i) => {
          const isAchieved = i < currentScore;
          return (
            <div
              key={i}
              className={`h-2.5 rounded-xs transition-all ${
                isAchieved
                  ? "bg-gain shadow-[0_0_8px_rgba(var(--color-gain),0.4)]"
                  : "bg-surface-muted/80 border border-border/60"
              }`}
              title={`Factor ${i + 1}: ${isAchieved ? "Passed (+1)" : "Unmet (0)"}`}
            />
          );
        })}
      </div>
      <div className="flex justify-between text-[10px] font-mono text-text-muted">
        <span>0 (Weak)</span>
        <span>5 (Neutral)</span>
        <span>9 (Pristine)</span>
      </div>
    </div>
  );
}

function AltmanArcGauge({ score }: { score: number | null }) {
  if (score === null || isNaN(score)) return null;

  // Clamp score between 0 and 6 for visual arc presentation
  const clampedScore = Math.max(0, Math.min(6, score));
  // Arc angle from -90 deg (left, 0) to +90 deg (right, 6)
  const angleDeg = -90 + (clampedScore / 6) * 180;
  const angleRad = (angleDeg * Math.PI) / 180;

  // Needle coordinates on r=32, cx=50, cy=44
  const needleX = 50 + 30 * Math.sin(angleRad);
  const needleY = 44 - 30 * Math.cos(angleRad);

  return (
    <div className="flex flex-col items-center select-none pt-1" aria-hidden="true">
      <svg viewBox="0 0 100 50" className="w-28 h-14 overflow-visible">
        <defs>
          <linearGradient id="altmanArcGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgb(var(--color-loss))" />
            <stop offset="25%" stopColor="rgb(var(--color-loss))" />
            <stop offset="45%" stopColor="rgb(var(--color-warning))" />
            <stop offset="70%" stopColor="rgb(var(--color-gain))" />
            <stop offset="100%" stopColor="rgb(var(--color-gain))" />
          </linearGradient>
        </defs>

        {/* Outer track arc */}
        <path
          d="M 12 44 A 38 38 0 0 1 88 44"
          fill="none"
          stroke="currentColor"
          strokeWidth="7"
          strokeLinecap="round"
          className="text-surface-muted"
        />

        {/* Color zone arc */}
        <path
          d="M 12 44 A 38 38 0 0 1 88 44"
          fill="none"
          stroke="url(#altmanArcGrad)"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray="120"
          strokeDashoffset="0"
          opacity="0.85"
        />

        {/* Pivot Center */}
        <circle cx="50" cy="44" r="3.5" className="fill-text-primary" />

        {/* Needle pointer */}
        <line
          x1="50"
          y1="44"
          x2={needleX}
          y2={needleY}
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          className="text-text-primary drop-shadow-sm"
        />
        <circle cx={needleX} cy={needleY} r="2" className="fill-accent" />
      </svg>
      <div className="flex justify-between w-full max-w-[120px] text-[9px] font-mono text-text-muted mt-0.5">
        <span className="text-loss">Distress &lt;1.1</span>
        <span className="text-warning">Grey</span>
        <span className="text-gain">Safe &gt;2.6</span>
      </div>
    </div>
  );
}

function BeneishDistanceMeter({ score }: { score: number | null }) {
  if (score === null || isNaN(score)) return null;

  // Track ranges from -4.0 (safest) to 0.0 (extreme manipulation risk)
  // Threshold is at -1.78
  const clamped = Math.max(-4.0, Math.min(0.0, score));
  const posPct = ((clamped - (-4.0)) / (0.0 - (-4.0))) * 100;
  const thresholdPct = ((-1.78 - (-4.0)) / 4.0) * 100; // ~55.5%

  const isSafe = score <= -1.78;
  const distance = Math.abs(score - (-1.78));

  return (
    <div className="flex flex-col gap-1.5 pt-1" aria-hidden="true">
      <div className="relative h-2.5 w-full rounded-full bg-surface-muted overflow-hidden flex border border-border/70">
        {/* Safe zone gradient */}
        <div
          style={{ width: `${thresholdPct}%` }}
          className="h-full bg-gain/30 border-r border-loss/80"
          title="Safe Non-Manipulation Zone (M < -1.78)"
        />
        {/* Flagged zone */}
        <div
          style={{ width: `${100 - thresholdPct}%` }}
          className="h-full bg-loss/30"
          title="Flagged Manipulation Zone (M > -1.78)"
        />
      </div>

      {/* Marker & Label */}
      <div className="relative h-4 w-full">
        {/* Threshold Redline notch */}
        <div
          className="absolute top-0 flex flex-col items-center pointer-events-none"
          style={{ left: `${thresholdPct}%` }}
        >
          <div className="h-3 w-0.5 bg-loss/80" />
          <span className="text-[8px] font-mono text-loss -mt-0.5">Threshold -1.78</span>
        </div>

        {/* Current Score Pin */}
        <div
          className="absolute top-0 -ml-1 flex flex-col items-center pointer-events-none transition-all"
          style={{ left: `${Math.min(96, Math.max(4, posPct))}%` }}
        >
          <div
            className={`w-2.5 h-2.5 rounded-full border border-surface shadow-xs ${
              isSafe ? "bg-gain shadow-[0_0_6px_rgba(var(--color-gain),0.6)]" : "bg-loss"
            }`}
          />
        </div>
      </div>

      <div className="flex justify-between text-[9px] font-mono text-text-muted mt-1">
        <span className="text-gain">Clean Accruals (-4.0)</span>
        <span className={isSafe ? "text-gain font-semibold" : "text-loss font-semibold"}>
          {isSafe ? `${distance.toFixed(2)} pts safe buffer` : `${distance.toFixed(2)} pts above redline`}
        </span>
        <span className="text-loss">Redline (0.0)</span>
      </div>
    </div>
  );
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
            Forensic Accounting &amp; Health Audit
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
          {/* Piotroski 9-Tile Wafer Grid */}
          <PiotroskiWaferGrid score={pScore} max={piotroski_f_score.max_score} />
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
          {/* Altman Z Arc Gauge */}
          <AltmanArcGauge score={altman_z_score.score} />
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
          {/* Beneish M Distance Meter */}
          <BeneishDistanceMeter score={beneish_m_score.score} />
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
