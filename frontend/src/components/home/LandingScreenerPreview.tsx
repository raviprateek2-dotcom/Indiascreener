"use client";

import React from "react";
import Link from "next/link";
import { DataTable, ColumnDef } from "../DataTable";
import { Badge } from "../Badge";
import { Delta } from "../Delta";
import { Card } from "../Card";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";

interface ScreenerPreviewItem {
  symbol: string;
  name: string;
  sector: string;
  cap_tier: string;
  close: number;
  pe: number;
  roe: number;
  day_change_pct: number;
}

const SAMPLE_QUALITY_COMPOUNDERS: ScreenerPreviewItem[] = [
  {
    symbol: "TCS",
    name: "Tata Consultancy Services Ltd",
    sector: "Information Technology",
    cap_tier: "Large Cap",
    close: 4250.0,
    pe: 28.4,
    roe: 48.2,
    day_change_pct: 1.85,
  },
  {
    symbol: "HDFCBANK",
    name: "HDFC Bank Ltd",
    sector: "Financial Services",
    cap_tier: "Large Cap",
    close: 1680.5,
    pe: 19.2,
    roe: 17.8,
    day_change_pct: 0.95,
  },
  {
    symbol: "INFY",
    name: "Infosys Ltd",
    sector: "Information Technology",
    cap_tier: "Large Cap",
    close: 1820.0,
    pe: 24.6,
    roe: 31.5,
    day_change_pct: -0.45,
  },
  {
    symbol: "TITAN",
    name: "Titan Company Ltd",
    sector: "Consumer Discretionary",
    cap_tier: "Large Cap",
    close: 3450.0,
    pe: 82.1,
    roe: 33.4,
    day_change_pct: 2.15,
  },
  {
    symbol: "BAJFINANCE",
    name: "Bajaj Finance Ltd",
    sector: "Financial Services",
    cap_tier: "Large Cap",
    close: 6890.0,
    pe: 27.5,
    roe: 22.1,
    day_change_pct: 1.2,
  },
];

export function LandingScreenerPreview() {
  const columns: ColumnDef<ScreenerPreviewItem>[] = [
    {
      key: "symbol",
      header: "Company",
      render: (_, row) => (
        <div className="flex items-center gap-2">
          <Badge variant="large-cap" size="sm">
            L
          </Badge>
          <div className="flex flex-col">
            <span className="font-semibold text-text-primary">{row.symbol}</span>
            <span className="text-xs text-text-secondary truncate max-w-[160px] sm:max-w-xs">
              {row.name}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "sector",
      header: "Sector",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      render: (val) => <span className="text-xs text-text-secondary">{val}</span>,
    },
    {
      key: "close",
      header: "Price",
      align: "right",
      render: (val) => (
        <span className="font-mono font-medium">{formatCurrency(val)}</span>
      ),
    },
    {
      key: "day_change_pct",
      header: "1D Change",
      align: "right",
      render: (val) => <Delta value={val} format="percent" />,
    },
    {
      key: "roe",
      header: "ROE",
      align: "right",
      render: (val) => (
        <span className="font-mono font-bold text-gain">
          {formatPercent(val, 1)}
        </span>
      ),
    },
    {
      key: "pe",
      header: "P/E",
      align: "right",
      render: (val) => (
        <span className="font-mono text-text-primary">{formatRatio(val, 1)}</span>
      ),
    },
  ];

  return (
    <Card variant="elevated" padding="none" className="overflow-hidden shadow-lg border-border/80">
      <div className="p-4 sm:p-5 border-b border-border/60 bg-surface/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-gain animate-pulse" />
          <div>
            <h3 className="font-semibold text-sm sm:text-base text-text-primary">
              Preset: High ROE Quality Compounders
            </h3>
            <p className="text-xs text-text-secondary">
              Filter: ROE &gt; 20% · ROCE &gt; 20% · Debt/Equity &lt; 0.5
            </p>
          </div>
        </div>
        <Link
          href="/screener"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
        >
          <span>Run 50+ Metric Screen</span>
          <span>→</span>
        </Link>
      </div>

      <DataTable
        columns={columns}
        data={SAMPLE_QUALITY_COMPOUNDERS}
        keyExtractor={(r) => r.symbol}
        className="border-0 rounded-none shadow-none"
      />
    </Card>
  );
}
