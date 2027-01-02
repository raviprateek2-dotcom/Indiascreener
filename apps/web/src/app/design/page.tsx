"use client";

import React from "react";
import {
  Banner,
  Card,
  ChartFrame,
  DataTable,
  EmptyState,
  ErrorState,
  FreshnessBadge,
  MetricTile,
  SearchBox,
  Sparkline,
  Tag,
} from "@/components/Primitives";

const DESIGN_FIXTURE_ROWS = [
  {
    symbol: "FIXTURE_ALPHA",
    price: "1,045.20",
    delta: "▲ +2.40%",
    pe: "21.4",
    roce: "24.8%",
    trend: [980, 995, 1010, 1030, 1045],
  },
  {
    symbol: "FIXTURE_BETA",
    price: "412.80",
    delta: "▼ -1.15%",
    pe: "14.2",
    roce: "16.1%",
    trend: [430, 425, 420, 415, 412],
  },
];

export default function DesignSystemPage() {
  return (
    <div className="container" style={{ paddingTop: 32, paddingBottom: 48 }}>
      <header style={{ marginBottom: 32 }}>
        <Tag>DESIGN_FIXTURE · Living Style Guide</Tag>
        <h1
          className="serif-title"
          style={{ fontSize: 48, margin: "8px 0", lineHeight: 1.12 }}
        >
          Indiscreener Design System
        </h1>
        <p
          style={{
            fontSize: 16,
            color: "var(--muted)",
            maxWidth: 720,
            margin: 0,
          }}
        >
          Calm, high-contrast, data-first component library built on CSS tokens
          (`tokens.css`), `Source Serif 4`, and `Inter` with tabular figures.
        </p>
      </header>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>
          1. Search Box (56px), Tags &amp; Freshness Badges
        </h2>
        <Card>
          <SearchBox placeholder="Search fixture symbol (e.g. FIXTURE_ALPHA)..." />
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 16,
            }}
          >
            <Tag>Result | 26 Nov</Tag>
            <Tag>Case File | Ownership</Tag>
            <FreshnessBadge status="FRESH" asOf="2026-11-26" />
            <FreshnessBadge status="DELAYED" asOf="2026-11-25" />
            <FreshnessBadge status="STALE" asOf="2026-11-20" />
          </div>
        </Card>
      </section>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>
          2. Metric Tiles &amp; Tabular DataTable
        </h2>
        <div className="grid-auto" style={{ marginBottom: 16 }}>
          <MetricTile
            label="Fixture Price"
            value="₹ 1,045.20"
            delta={2.4}
            source="DESIGN_FIXTURE"
            asOf="2026-11-26"
          />
          <MetricTile
            label="Fixture Margin"
            value="18.40%"
            delta={-0.6}
            source="DESIGN_FIXTURE"
            asOf="2026-11-26"
          />
        </div>
        <DataTable
          data={DESIGN_FIXTURE_ROWS}
          columns={[
            { header: "Entity", accessorKey: "symbol" },
            {
              header: "Price ₹",
              accessorKey: "price",
              cell: (i) => <span className="mono">{String(i.getValue())}</span>,
            },
            { header: "Change", accessorKey: "delta" },
            {
              header: "P/E",
              accessorKey: "pe",
              cell: (i) => <span className="mono">{String(i.getValue())}</span>,
            },
            {
              header: "ROCE %",
              accessorKey: "roce",
              cell: (i) => <span className="mono">{String(i.getValue())}</span>,
            },
            {
              header: "Trend",
              accessorKey: "trend",
              cell: (i) => <Sparkline points={i.getValue() as number[]} />,
            },
          ]}
        />
      </section>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>
          3. ChartFrame (Takeaway, View Data, CSV)
        </h2>
        <ChartFrame
          title="Operating Margin Trend (DESIGN_FIXTURE)"
          takeaway="Margin expanded ▲ +180 bps over 4 fixture quarters."
          source="DESIGN_FIXTURE"
          asOf="2026-11-26"
          csvFilename="design-fixture-opm.csv"
          headers={["Quarter", "OPM %"]}
          rows={[
            ["Q1", "20.0%"],
            ["Q2", "20.6%"],
            ["Q3", "21.2%"],
            ["Q4", "21.8%"],
          ]}
        >
          <svg
            viewBox="0 0 600 120"
            style={{ width: "100%", height: "auto" }}
            role="img"
            aria-label="Fixture margin trend"
          >
            <line x1="40" y1="20" x2="560" y2="20" stroke="var(--border)" />
            <line x1="40" y1="60" x2="560" y2="60" stroke="var(--border)" />
            <line x1="40" y1="100" x2="560" y2="100" stroke="var(--border)" />
            <polyline
              fill="none"
              stroke="#0072B2"
              strokeWidth="2"
              points="60,85 220,68 380,48 540,30"
            />
            <text
              x="546"
              y="34"
              fill="var(--text)"
              fontSize="12"
              fontWeight="600"
            >
              21.8%
            </text>
          </svg>
        </ChartFrame>
      </section>

      <section className="section-gap">
        <h2 className="serif-title" style={{ fontSize: 24, marginBottom: 12 }}>
          4. Banners, Empty &amp; Error States
        </h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Banner tone="warn">
            <span>
              <strong>Delayed:</strong> Example warning banner for stale dataset
              threshold.
            </span>
          </Banner>
          <div className="grid-auto">
            <EmptyState
              title="No matching equities"
              message="Relax your formula criteria to view results."
            />
            <ErrorState message="Upstream XBRL request timed out." />
          </div>
        </div>
      </section>
    </div>
  );
}
