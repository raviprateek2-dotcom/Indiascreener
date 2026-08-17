"use client";

import React, { useState } from "react";
import type { CompanyForensicsResponse, PiotroskiCriterion } from "@/lib/types";

interface ForensicScorecardProps {
  forensics: CompanyForensicsResponse;
}

export function ForensicScorecard({ forensics }: ForensicScorecardProps) {
  const [showCriteria, setShowCriteria] = useState(false);
  const { piotroski_f_score, altman_z_score, beneish_m_score, camel_scorecard, is_financial } = forensics;

  const getScoreColor = (score: number | null, max: number = 9) => {
    if (score === null) return "var(--color-muted)";
    const ratio = score / max;
    if (ratio >= 0.75) return "var(--color-gain)";
    if (ratio >= 0.45) return "var(--color-warning)";
    return "var(--color-loss)";
  };

  const getZoneColor = (zone: string) => {
    if (zone === "green" || zone.includes("Safe") || zone.includes("Low Risk") || zone.includes("Robust") || zone.includes("Adequate")) return "var(--color-gain)";
    if (zone === "amber" || zone.includes("Grey") || zone.includes("Moderate") || zone.includes("Fair")) return "var(--color-warning)";
    return "var(--color-loss)";
  };

  const pScore = piotroski_f_score.score;

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid var(--color-border)",
        background: "var(--color-surface)",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1.25rem",
      }}
      data-testid="forensic-scorecard"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "var(--color-text)" }}>
            Forensic Accounting & Health Audit
          </h3>
          <p style={{ margin: "0.25rem 0 0", fontSize: "0.8rem", color: "var(--color-muted)" }}>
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
            background: "var(--color-surface-hover, var(--color-bg))",
            border: "1px solid var(--color-border)",
            color: "var(--color-muted)",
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
            border: "1px solid var(--color-border)",
            background: "var(--color-bg)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-muted)" }}>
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
              background: "var(--color-border)",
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
            border: "1px solid var(--color-border)",
            background: "var(--color-bg)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-muted)" }}>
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
          <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--color-muted)" }}>
            {altman_z_score.description}
          </p>
        </div>

        {/* 3. Beneish M-Score */}
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md, 8px)",
            border: "1px solid var(--color-border)",
            background: "var(--color-bg)",
            display: "flex",
            flexDirection: "column",
            gap: "0.5rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--color-muted)" }}>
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
          <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--color-muted)" }}>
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
            border: "1px solid var(--color-border)",
            background: "var(--color-bg)",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--color-text)" }}>
              {camel_scorecard.title}
            </span>
            <span style={{ fontSize: "0.75rem", fontWeight: 600, color: "var(--color-gain)" }}>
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
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  fontSize: "0.75rem",
                }}
              >
                <span style={{ color: "var(--color-muted)", fontSize: "0.7rem", display: "block" }}>
                  {p.name}
                </span>
                <span style={{ fontWeight: 700, color: "var(--color-text)" }}>{p.value}</span>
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

      {/* 9-Criteria Audit Breakdown */}
      {piotroski_f_score.criteria && piotroski_f_score.criteria.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setShowCriteria(!showCriteria)}
            style={{
              background: "none",
              border: "none",
              color: "var(--color-accent)",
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
                    border: "1px solid var(--color-border)",
                    background: "var(--color-bg)",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.5rem",
                  }}
                >
                  <div>
                    <div style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--color-text)" }}>
                      {c.name}
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "var(--color-muted)" }}>
                      {c.category} • {c.detail}
                    </div>
                  </div>
                  <span
                    style={{
                      fontSize: "0.75rem",
                      fontWeight: 700,
                      padding: "0.2rem 0.45rem",
                      borderRadius: "4px",
                      background: c.passed ? "var(--color-gain-subtle, rgba(34, 197, 94, 0.15))" : "var(--color-loss-subtle, rgba(239, 68, 68, 0.15))",
                      color: c.passed ? "var(--color-gain)" : "var(--color-loss)",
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
    </div>
  );
}
