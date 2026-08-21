"use client";

import React, { useState } from "react";
import type { CompanyForensicsResponse, PiotroskiCriterion } from "@/lib/types";

interface ForensicScorecardProps {
  forensics: CompanyForensicsResponse;
}

export function ForensicScorecard({ forensics }: ForensicScorecardProps) {
  const [showCriteria, setShowCriteria] = useState(false);
  const [showBeneishIndices, setShowBeneishIndices] = useState(false);
  const [showAltmanComponents, setShowAltmanComponents] = useState(false);
  const { piotroski_f_score, altman_z_score, beneish_m_score, camel_scorecard, is_financial } = forensics;

  const getScoreColor = (score: number | null, max: number = 9) => {
    if (score === null) return "rgb(var(--color-text-secondary))";
    const ratio = score / max;
    if (ratio >= 0.75) return "rgb(var(--color-gain))";
    if (ratio >= 0.45) return "rgb(var(--color-accent-muted))";
    return "rgb(var(--color-loss))";
  };

  const getZoneColor = (zone: string) => {
    if (zone === "green" || zone.includes("Safe") || zone.includes("Low Risk") || zone.includes("Robust") || zone.includes("Adequate")) return "rgb(var(--color-gain))";
    if (zone === "amber" || zone.includes("Grey") || zone.includes("Moderate") || zone.includes("Fair")) return "rgb(var(--color-accent-muted))";
    return "rgb(var(--color-loss))";
  };

  const pScore = piotroski_f_score.score;

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
      data-testid="forensic-scorecard"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Forensic Accounting & Health Audit
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "rgb(var(--color-text-secondary))" }}>
            {is_financial
              ? "CAMEL Banking Model & Quality Factor Composite"
              : "Piotroski F-Score, Altman Z-Score Distress Model & Beneish Earnings Manipulation Checks"}
          </p>
        </div>
        <span
          style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            padding: "0.25rem 0.6rem",
            borderRadius: "999px",
            background: "rgb(var(--color-base))",
            border: "1px solid rgb(var(--color-border))",
            color: "rgb(var(--color-text-secondary))",
          }}
        >
          {is_financial ? "Financial / Banking Institution" : "Standard Corporate Model"}
        </span>
      </div>

      {/* Main 3-Card Forensic Deck */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: "1rem",
        }}
      >
        {/* 1. Piotroski F-Score */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-border))",
            background: "rgb(var(--color-base))",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))" }}>
              Piotroski F-Score
            </span>
            <span
              style={{
                fontSize: "1.25rem",
                fontWeight: 800,
                color: getScoreColor(pScore, piotroski_f_score.max_score),
              }}
            >
              {pScore !== null ? `${pScore} / ${piotroski_f_score.max_score}` : "N/A"}
            </span>
          </div>
          <div
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: getScoreColor(pScore, piotroski_f_score.max_score),
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            ● {piotroski_f_score.category}
          </div>
          <div
            style={{
              height: "4px",
              borderRadius: "2px",
              background: "rgb(var(--color-border))",
              overflow: "hidden",
              marginTop: "0.25rem",
            }}
          >
            <div
              style={{
                height: "100%",
                width: pScore !== null ? `${(pScore / piotroski_f_score.max_score) * 100}%` : "0%",
                background: getScoreColor(pScore, piotroski_f_score.max_score),
                transition: "width 0.4s ease",
              }}
            />
          </div>
        </div>

        {/* 2. Altman Z-Score */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-border))",
            background: "rgb(var(--color-base))",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))" }}>
              Altman Z-Score
            </span>
            <span
              style={{
                fontSize: "1.25rem",
                fontWeight: 800,
                color: getZoneColor(altman_z_score.zone_color),
              }}
            >
              {altman_z_score.score !== null ? altman_z_score.score.toFixed(2) : "N/A"}
            </span>
          </div>
          <div
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: getZoneColor(altman_z_score.zone_color),
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            ● {altman_z_score.zone}
          </div>
          <p style={{ margin: 0, fontSize: "0.75rem", color: "rgb(var(--color-text-secondary))" }}>
            {altman_z_score.description}
          </p>
        </div>

        {/* 3. Beneish M-Score */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-border))",
            background: "rgb(var(--color-base))",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))" }}>
              Beneish M-Score
            </span>
            <span
              style={{
                fontSize: "1.25rem",
                fontWeight: 800,
                color: getZoneColor(beneish_m_score.risk_level),
              }}
            >
              {beneish_m_score.score !== null ? beneish_m_score.score.toFixed(2) : "N/A"}
            </span>
          </div>
          <div
            style={{
              fontSize: "0.8rem",
              fontWeight: 600,
              color: getZoneColor(beneish_m_score.risk_level),
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            ● {beneish_m_score.manipulation_risk}
          </div>
          <p style={{ margin: 0, fontSize: "0.75rem", color: "rgb(var(--color-text-secondary))" }}>
            {beneish_m_score.description}
          </p>
        </div>
      </div>

      {/* CAMEL Banking Scorecard (if banking/NBFC) */}
      {camel_scorecard && (
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid rgb(var(--color-border))",
            background: "rgb(var(--color-base))",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
              {camel_scorecard.title}
            </span>
            <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-gain))" }}>
              Net Profit: ₹{camel_scorecard.net_profit.toLocaleString()} Cr
            </span>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
              gap: "0.5rem",
            }}
          >
            {camel_scorecard.pillars.map((p) => (
              <div
                key={p.name}
                style={{
                  padding: "0.5rem",
                  borderRadius: "6px",
                  background: "rgb(var(--color-surface))",
                  border: "1px solid rgb(var(--color-border))",
                  fontSize: "0.75rem",
                }}
              >
                <span style={{ color: "rgb(var(--color-text-secondary))", fontSize: "0.7rem", display: "block" }}>
                  {p.name}
                </span>
                <span style={{ fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>{p.value}</span>
                <span
                  style={{
                    display: "block",
                    fontSize: "0.68rem",
                    fontWeight: 600,
                    color: getZoneColor(p.status),
                  }}
                >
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
            style={{
              background: "none",
              border: "none",
              color: "rgb(var(--color-accent))",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span>{showCriteria ? "▲ Hide" : "▼ View"} 9-Criteria Piotroski Audit</span>
          </button>

          {showCriteria && (
            <div
              style={{
                marginTop: "0.75rem",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
                gap: "0.5rem",
              }}
            >
              {piotroski_f_score.criteria.map((c: PiotroskiCriterion) => (
                <div
                  key={c.id}
                  style={{
                    padding: "0.6rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid rgb(var(--color-border))",
                    background: "rgb(var(--color-base))",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "rgb(var(--color-text-primary))" }}>
                      {c.name}
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>
                      {c.category} • {c.detail}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      padding: "0.2rem 0.45rem",
                      borderRadius: "4px",
                      background: c.passed ? "rgb(var(--color-gain) / 0.15)" : "rgb(var(--color-loss) / 0.15)",
                      color: c.passed ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                    }}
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
            style={{
              background: "none",
              border: "none",
              color: "rgb(var(--color-accent))",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span>{showAltmanComponents ? "▲ Hide" : "▼ View"} Altman Z-Score Factor Ratios</span>
          </button>

          {showAltmanComponents && (
            <div
              style={{
                marginTop: "0.75rem",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "0.5rem",
              }}
            >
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
                  style={{
                    padding: "0.6rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid rgb(var(--color-border))",
                    background: "rgb(var(--color-base))",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.25rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))" }}>
                      {comp.name}
                    </span>
                    <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "rgb(var(--color-text-primary))", fontFamily: "var(--font-mono)" }}>
                      {comp.value !== undefined && comp.value !== null ? comp.value.toFixed(3) : "—"}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>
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
            style={{
              background: "none",
              border: "none",
              color: "rgb(var(--color-accent))",
              fontSize: "0.82rem",
              fontWeight: 600,
              cursor: "pointer",
              padding: 0,
              display: "flex",
              alignItems: "center",
              gap: "0.35rem",
            }}
          >
            <span>{showBeneishIndices ? "▲ Hide" : "▼ View"} Beneish M-Score Forensic Indices (5-Factor)</span>
          </button>

          {showBeneishIndices && (
            <div
              style={{
                marginTop: "0.75rem",
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "0.5rem",
              }}
            >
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
                  style={{
                    padding: "0.6rem 0.75rem",
                    borderRadius: "6px",
                    border: "1px solid rgb(var(--color-border))",
                    background: "rgb(var(--color-base))",
                    display: "flex",
                    flexDirection: "column",
                    gap: "0.25rem",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "rgb(var(--color-text-secondary))" }}>
                      {idx.name}
                    </span>
                    <span
                      style={{
                        fontSize: "0.85rem",
                        fontWeight: 700,
                        fontFamily: "var(--font-mono)",
                        color: idx.flagged ? "rgb(var(--color-loss))" : "rgb(var(--color-gain))",
                      }}
                    >
                      {idx.value !== undefined && idx.value !== null ? idx.value.toFixed(3) : "—"}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>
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
