"use client";

import React, { useMemo, useState } from "react";
import { Card, PageHeroBand, Tag } from "@/components/Primitives";

const METRICS = [
  {
    name: "Price-to-Earnings (P/E)",
    formula: "Current Price / TTM Diluted EPS",
    note: "Displayed as N/M when EPS <= 0.",
  },
  {
    name: "Price-to-Book (P/B)",
    formula: "Market Cap / (Equity Capital + Reserves)",
    note: "Primary valuation anchor for Banks & NBFCs.",
  },
  {
    name: "Return on Equity (ROE\u00A0%)",
    formula: "(TTM Net Profit / Average Shareholders Equity) × 100",
    note: "Decomposed via 3-factor DuPont.",
  },
  {
    name: "Return on Capital Employed (ROCE\u00A0%)",
    formula: "(EBIT / Capital Employed) × 100",
    note: "Capital Employed = Total Equity + Total Debt.",
  },
  {
    name: "Altman Z-Score",
    formula: "1.2×WC/TA + 1.4×RE/TA + 3.3×EBIT/TA + 0.6×MCap/TL + 1.0×Sales/TA",
    note: "Not applicable to Banks, NBFCs & Insurance.",
  },
  {
    name: "Beneish M-Score",
    formula: "8-component accruals & receivables index model",
    note: "Values > -2.22 flag higher earnings manipulation risk.",
  },
  {
    name: "Piotroski F-Score",
    formula: "9-point binary financial strength score (0–9)",
    note: "Covers profitability, leverage, and operating efficiency.",
  },
  {
    name: "Reverse DCF Implied CAGR",
    formula: "Implied 5Y/10Y FCF CAGR equating PV of cash flows to Market Cap",
    note: "Separates market expectations from intrinsic forecasts.",
  },
];

export default function GlossaryPage() {
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return METRICS;
    return METRICS.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.formula.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Metric & Formula Glossary"
        subtitle="Every ratio is computed with Decimal.js / PostgreSQL NUMERIC following Indian April–March fiscal years (FY26 = year ended March 2026)."
        pills={[
          "April–March FY",
          "Exact Arithmetic",
          `${METRICS.length} Core Definitions`,
        ]}
        motif="filter"
      />
      <div style={{ marginBottom: 18 }}>
        <input
          type="search"
          aria-label="Filter glossary metrics"
          placeholder="Search metrics (e.g. ROCE, Beneish, P/B)..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          style={{
            width: "100%",
            maxWidth: 420,
            height: 42,
            padding: "0 14px",
            borderRadius: 6,
            border: "1px solid var(--border-strong)",
            background: "var(--bg)",
            color: "var(--text)",
          }}
        />
      </div>
      <div className="grid-auto">
        {filtered.map((m) => (
          <Card key={m.name} surface className="metric-tile-sheen">
            <Tag>Formula</Tag>
            <h2
              style={{
                fontSize: 16,
                margin: "8px 0 6px",
                overflowWrap: "normal",
              }}
            >
              {m.name}
            </h2>
            <p className="mono" style={{ fontSize: 12, margin: "0 0 8px" }}>
              {m.formula}
            </p>
            <p style={{ fontSize: 12, color: "var(--muted)", margin: 0 }}>
              {m.note}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
