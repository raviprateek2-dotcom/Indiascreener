"use client";

import React from "react";
import type { QvgmScores } from "@/lib/types";

interface QVGMBadgesProps {
  qvgm: QvgmScores;
}

export function QVGMBadges({ qvgm }: QVGMBadgesProps) {
  const { quality, value, growth, momentum, composite, rank_in_sector, total_in_sector, sector } = qvgm;

  const getBadgeColor = (score: number) => {
    if (score >= 70) return "rgb(var(--color-gain))";
    if (score >= 40) return "rgb(var(--color-accent-muted))";
    return "rgb(var(--color-loss))";
  };

  const factors = [
    { name: "Quality (Q)", score: quality, desc: "ROE, ROCE, Margins & Cash Conversion" },
    { name: "Value (V)", score: value, desc: "P/E, P/B, EV/EBITDA vs Sector Benchmarks" },
    { name: "Growth (G)", score: growth, desc: "3Y Sales & EPS Compounded Growth" },
    { name: "Momentum (M)", score: momentum, desc: "Relative Strength & Trend Position" },
  ];

  return (
    <div
      style={{
        borderRadius: "var(--radius-lg, 12px)",
        border: "1px solid rgb(var(--color-border))",
        background: "rgb(var(--color-surface))",
        padding: "1.25rem",
        display: "flex",
        flexDirection: "column",
        gap: "1rem",
      }}
      data-testid="qvgm-factor-profile"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Institutional Multi-Factor Profile (QVGM)
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            Composite 0–100 percentile ranks normalized across all 500 universe constituents
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
          <span
            style={{
              padding: "0.3rem 0.65rem",
              borderRadius: "999px",
              background: "rgb(var(--color-accent) / 0.12)",
              color: "rgb(var(--color-accent))",
              fontSize: "0.78rem",
              fontWeight: 700,
              border: "1px solid rgb(var(--color-border))",
            }}
          >
            Rank #{rank_in_sector} of {total_in_sector} in {sector}
          </span>
          <span
            style={{
              padding: "0.3rem 0.65rem",
              borderRadius: "999px",
              background: getBadgeColor(composite),
              color: "rgb(var(--color-base))",
              fontSize: "0.78rem",
              fontWeight: 800,
            }}
          >
            QVGM {composite}/100
          </span>
        </div>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "0.75rem",
        }}
      >
        {factors.map((f) => (
          <div
            key={f.name}
            style={{
              padding: "0.85rem",
              borderRadius: "8px",
              border: "1px solid rgb(var(--color-border))",
              background: "rgb(var(--color-base))",
              display: "flex",
              flexDirection: "column",
              gap: "0.35rem",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
                {f.name}
              </span>
              <span
                style={{
                  fontSize: "1.15rem",
                  fontWeight: 800,
                  color: getBadgeColor(f.score),
                }}
              >
                {f.score}
              </span>
            </div>
            <div
              style={{
                height: "4px",
                borderRadius: "2px",
                background: "rgb(var(--color-border))",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${f.score}%`,
                  background: getBadgeColor(f.score),
                  transition: "width 0.4s ease",
                }}
              />
            </div>
            <span style={{ fontSize: "0.68rem", color: "rgb(var(--color-text-secondary))", marginTop: "0.2rem" }}>
              {f.desc}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
