"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { SectorMatrixResponse } from "@/lib/types";
import { createStockSlug } from "@/lib/slugify";

interface SectorMatrixTableProps {
  data: SectorMatrixResponse;
}

type TimeframeKey = "ret_1d" | "ret_1w" | "ret_1m" | "ret_3m" | "ret_1y";

export function SectorMatrixTable({ data }: SectorMatrixTableProps) {
  const [activeTf, setActiveTf] = useState<TimeframeKey>("ret_1y");
  const { benchmark, sectors } = data;

  const sortedSectors = [...sectors].sort((a, b) => (b[activeTf] || 0) - (a[activeTf] || 0));

  const timeframes: { key: TimeframeKey; label: string }[] = [
    { key: "ret_1d", label: "1 Day" },
    { key: "ret_1w", label: "1 Week" },
    { key: "ret_1m", label: "1 Month" },
    { key: "ret_3m", label: "3 Months" },
    { key: "ret_1y", label: "1 Year" },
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
        gap: "1.25rem",
      }}
      data-testid="sector-matrix-table"
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.75rem" }}>
        <div>
          <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
            Sector Rotation & Outperformance Matrix
          </h3>
          <p style={{ margin: "0.2rem 0 0", fontSize: "0.78rem", color: "rgb(var(--color-text-secondary))" }}>
            10 Official NSE Sectoral Benchmarks ranked by excess return (Alpha) vs {benchmark.name}
          </p>
        </div>

        <div
          style={{
            display: "inline-flex",
            padding: "0.2rem",
            borderRadius: "8px",
            background: "rgb(var(--color-base))",
            border: "1px solid rgb(var(--color-border))",
            gap: "0.25rem",
          }}
        >
          {timeframes.map((tf) => (
            <button
              key={tf.key}
              type="button"
              onClick={() => setActiveTf(tf.key)}
              style={{
                padding: "0.3rem 0.65rem",
                borderRadius: "6px",
                border: "none",
                fontSize: "0.75rem",
                fontWeight: activeTf === tf.key ? 700 : 500,
                background: activeTf === tf.key ? "rgb(var(--color-accent))" : "transparent",
                color: activeTf === tf.key ? "rgb(var(--color-base))" : "rgb(var(--color-text-secondary))",
                cursor: "pointer",
                transition: "all 0.15s ease",
              }}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0.6rem 0.85rem",
          borderRadius: "6px",
          background: "rgb(var(--color-base))",
          border: "1px solid rgb(var(--color-border))",
          fontSize: "0.8rem",
          fontWeight: 600,
        }}
      >
        <span style={{ color: "rgb(var(--color-text-secondary))" }}>
          Benchmark: <strong style={{ color: "rgb(var(--color-text-primary))" }}>{benchmark.name} ({benchmark.level.toLocaleString()})</strong>
        </span>
        <span>
          {timeframes.find((t) => t.key === activeTf)?.label} Return:{" "}
          <strong style={{ color: benchmark[activeTf] >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))" }}>
            {benchmark[activeTf] >= 0 ? `+${benchmark[activeTf].toFixed(2)}%` : `${benchmark[activeTf].toFixed(2)}%`}
          </strong>
        </span>
      </div>

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontSize: "0.8rem",
            textAlign: "right",
          }}
        >
          <thead>
            <tr style={{ borderBottom: "1px solid rgb(var(--color-border))", color: "rgb(var(--color-text-secondary))" }}>
              <th style={{ textAlign: "left", padding: "0.5rem 0.75rem" }}>Sector / Index</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>Index Level</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>1D Return</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>1M Return</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>1Y Return</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>1Y Alpha (α)</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>Median P/E</th>
              <th style={{ padding: "0.5rem 0.75rem" }}>Median ROE</th>
              <th style={{ textAlign: "left", padding: "0.5rem 0.75rem" }}>Top Leaders</th>
            </tr>
          </thead>
          <tbody>
            {sortedSectors.map((s) => {
              const alpha = s.alpha_1y;
              const isOut = alpha >= 0;
              return (
                <tr
                  key={s.index_code}
                  style={{
                    borderBottom: "1px solid rgb(var(--color-border))",
                    transition: "background 0.15s ease",
                  }}
                >
                  <td style={{ textAlign: "left", padding: "0.6rem 0.75rem" }}>
                    <div style={{ fontWeight: 700, color: "rgb(var(--color-text-primary))" }}>
                      {s.sector_name}
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "rgb(var(--color-text-secondary))" }}>
                      {s.index_name} • {s.constituent_count} Stocks
                    </div>
                  </td>
                  <td style={{ padding: "0.6rem 0.75rem", fontWeight: 600, color: "rgb(var(--color-text-primary))" }}>
                    {s.level.toLocaleString()}
                  </td>
                  <td
                    style={{
                      padding: "0.6rem 0.75rem",
                      fontWeight: 600,
                      color: s.ret_1d >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                    }}
                  >
                    {s.ret_1d >= 0 ? `+${s.ret_1d.toFixed(2)}%` : `${s.ret_1d.toFixed(2)}%`}
                  </td>
                  <td
                    style={{
                      padding: "0.6rem 0.75rem",
                      fontWeight: 600,
                      color: s.ret_1m >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                    }}
                  >
                    {s.ret_1m >= 0 ? `+${s.ret_1m.toFixed(2)}%` : `${s.ret_1m.toFixed(2)}%`}
                  </td>
                  <td
                    style={{
                      padding: "0.6rem 0.75rem",
                      fontWeight: 700,
                      color: s.ret_1y >= 0 ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                    }}
                  >
                    {s.ret_1y >= 0 ? `+${s.ret_1y.toFixed(2)}%` : `${s.ret_1y.toFixed(2)}%`}
                  </td>
                  <td style={{ padding: "0.6rem 0.75rem" }}>
                    <span
                      style={{
                        padding: "0.2rem 0.45rem",
                        borderRadius: "4px",
                        fontSize: "0.75rem",
                        fontWeight: 700,
                        background: isOut ? "rgb(var(--color-gain) / 0.15)" : "rgb(var(--color-loss) / 0.15)",
                        color: isOut ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))",
                      }}
                    >
                      {alpha >= 0 ? `+${alpha.toFixed(1)}%` : `${alpha.toFixed(1)}%`}
                    </span>
                  </td>
                  <td style={{ padding: "0.6rem 0.75rem", color: "rgb(var(--color-text-primary))" }}>
                    {s.median_pe.toFixed(1)}x
                  </td>
                  <td style={{ padding: "0.6rem 0.75rem", color: "rgb(var(--color-text-primary))" }}>
                    {s.median_roe.toFixed(1)}%
                  </td>
                  <td style={{ textAlign: "left", padding: "0.6rem 0.75rem" }}>
                    <div style={{ display: "flex", gap: "0.35rem", flexWrap: "wrap" }}>
                      {s.leaders.map((lead) => (
                        <Link
                          key={lead.symbol}
                          href={`/stocks/${createStockSlug(lead.symbol)}`}
                          style={{
                            padding: "0.15rem 0.4rem",
                            borderRadius: "4px",
                            background: "rgb(var(--color-base))",
                            border: "1px solid rgb(var(--color-border))",
                            fontSize: "0.7rem",
                            fontWeight: 600,
                            color: "rgb(var(--color-accent))",
                            textDecoration: "none",
                          }}
                        >
                          {lead.symbol}
                        </Link>
                      ))}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
