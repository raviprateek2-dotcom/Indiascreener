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
      className="rounded-xl border border-border bg-surface p-5 flex flex-col gap-4 shadow-sm"
      data-testid="sector-matrix-table"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-text-primary">
            Sector Rotation & Outperformance Matrix
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            10 Official NSE Sectoral Benchmarks ranked by excess return (Alpha) vs {benchmark.name}
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-base p-1 gap-1">
          {timeframes.map((tf) => (
            <button
              key={tf.key}
              type="button"
              onClick={() => setActiveTf(tf.key)}
              className={`px-2.5 py-1 rounded text-xs font-semibold transition-all press-scale ${
                activeTf === tf.key
                  ? "bg-accent text-accent-contrast shadow-xs font-bold"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between px-3.5 py-2.5 rounded-lg bg-base border border-border text-xs font-semibold">
        <span className="text-text-secondary">
          Benchmark: <strong className="text-text-primary">{benchmark.name} ({benchmark.level.toLocaleString()})</strong>
        </span>
        <span>
          {timeframes.find((t) => t.key === activeTf)?.label} Return:{" "}
          <strong className={benchmark[activeTf] >= 0 ? "text-gain" : "text-loss"}>
            {benchmark[activeTf] >= 0 ? `+${benchmark[activeTf].toFixed(2)}%` : `${benchmark[activeTf].toFixed(2)}%`}
          </strong>
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-xs text-right">
          <thead>
            <tr className="border-b border-border text-text-secondary uppercase text-[11px]">
              <th className="text-left py-2.5 px-3 font-semibold">Sector / Index</th>
              <th className="py-2.5 px-3 font-semibold">Index Level</th>
              <th className="py-2.5 px-3 font-semibold">1D Return</th>
              <th className="py-2.5 px-3 font-semibold">1M Return</th>
              <th className="py-2.5 px-3 font-semibold">1Y Return</th>
              <th className="py-2.5 px-3 font-semibold">1Y Alpha (α)</th>
              <th className="py-2.5 px-3 font-semibold">Median P/E</th>
              <th className="py-2.5 px-3 font-semibold">Median ROE</th>
              <th className="text-left py-2.5 px-3 font-semibold">Top Leaders</th>
            </tr>
          </thead>
          <tbody>
            {sortedSectors.map((s) => {
              const alpha = s.alpha_1y;
              const isOut = alpha >= 0;
              return (
                <tr
                  key={s.index_code}
                  className="border-b border-border/50 hover:bg-elevated/40 transition-colors"
                >
                  <td className="text-left py-2.5 px-3">
                    <div className="font-bold text-text-primary text-sm">
                      {s.sector_name}
                    </div>
                    <div className="text-[11px] text-text-secondary">
                      {s.index_name} • {s.constituent_count} Stocks
                    </div>
                  </td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-text-primary">
                    {typeof s.level === "number" ? s.level.toLocaleString("en-IN") : "—"}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono font-semibold ${
                      typeof s.ret_1d === "number" && s.ret_1d >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {typeof s.ret_1d === "number"
                      ? s.ret_1d >= 0
                        ? `+${s.ret_1d.toFixed(2)}%`
                        : `${s.ret_1d.toFixed(2)}%`
                      : "—"}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono font-semibold ${
                      typeof s.ret_1m === "number" && s.ret_1m >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {typeof s.ret_1m === "number"
                      ? s.ret_1m >= 0
                        ? `+${s.ret_1m.toFixed(2)}%`
                        : `${s.ret_1m.toFixed(2)}%`
                      : "—"}
                  </td>
                  <td
                    className={`py-2.5 px-3 font-mono font-bold ${
                      typeof s.ret_1y === "number" && s.ret_1y >= 0 ? "text-gain" : "text-loss"
                    }`}
                  >
                    {typeof s.ret_1y === "number"
                      ? s.ret_1y >= 0
                        ? `+${s.ret_1y.toFixed(2)}%`
                        : `${s.ret_1y.toFixed(2)}%`
                      : "—"}
                  </td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded font-mono font-bold text-xs ${
                        isOut ? "bg-gain/15 text-gain" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {typeof alpha === "number"
                        ? alpha >= 0
                          ? `+${alpha.toFixed(1)}%`
                          : `${alpha.toFixed(1)}%`
                        : "—"}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-text-primary">
                    {typeof s.median_pe === "number" ? `${s.median_pe.toFixed(1)}x` : "—"}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-text-primary">
                    {typeof s.median_roe === "number" ? `${s.median_roe.toFixed(1)}%` : "—"}
                  </td>
                  <td className="text-left py-2.5 px-3">
                    <div className="flex gap-1.5 flex-wrap">
                      {s.leaders.map((lead) => (
                        <Link
                          key={lead.symbol}
                          href={`/stocks/${createStockSlug(lead.symbol)}`}
                          className="px-1.5 py-0.5 rounded bg-base border border-border text-[11px] font-semibold text-accent hover:border-accent transition-colors"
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
