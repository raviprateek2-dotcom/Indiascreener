"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import type { SectorMatrixResponse, SectorItem } from "@/lib/types";
import { createStockSlug } from "@/lib/slugify";

interface SectorMatrixTableProps {
  data: SectorMatrixResponse;
}

type TimeframeKey = "ret_1d" | "ret_1w" | "ret_1m" | "ret_3m" | "ret_1y";
type SortField = "sector_name" | "level" | "ret_1d" | "ret_1m" | "ret_1y" | "alpha_1y" | "median_pe" | "median_roe";
type SortOrder = "asc" | "desc";

export function SectorMatrixTable({ data }: SectorMatrixTableProps) {
  const [activeTf, setActiveTf] = useState<TimeframeKey>("ret_1y");
  const [sortField, setSortField] = useState<SortField>("alpha_1y");
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc");

  const { benchmark, sectors } = data;

  const timeframes: { key: TimeframeKey; label: string }[] = [
    { key: "ret_1d", label: "1 Day" },
    { key: "ret_1w", label: "1 Week" },
    { key: "ret_1m", label: "1 Month" },
    { key: "ret_3m", label: "3 Months" },
    { key: "ret_1y", label: "1 Year" },
  ];

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  };

  const sortedSectors = useMemo(() => {
    return [...sectors].sort((a: SectorItem, b: SectorItem) => {
      let valA: number | string = 0;
      let valB: number | string = 0;

      if (sortField === "sector_name") {
        valA = a.sector_name.toLowerCase();
        valB = b.sector_name.toLowerCase();
        return sortOrder === "asc"
          ? (valA as string).localeCompare(valB as string)
          : (valB as string).localeCompare(valA as string);
      }

      valA = (a[sortField] as number) ?? -Infinity;
      valB = (b[sortField] as number) ?? -Infinity;
      return sortOrder === "asc" ? (valA as number) - (valB as number) : (valB as number) - (valA as number);
    });
  }, [sectors, sortField, sortOrder]);

  const handleExportCsv = () => {
    const headers = [
      "Sector",
      "IndexCode",
      "Level",
      "Return_1D",
      "Return_1W",
      "Return_1M",
      "Return_3M",
      "Return_1Y",
      "Alpha_1Y",
      "Median_PE",
      "Median_ROE",
    ];

    const rows = sortedSectors.map((s) => [
      `"${s.sector_name.replace(/"/g, '""')}"`,
      s.index_code,
      s.level ?? "",
      s.ret_1d ?? "",
      s.ret_1w ?? "",
      s.ret_1m ?? "",
      s.ret_3m ?? "",
      s.ret_1y ?? "",
      s.alpha_1y ?? "",
      s.median_pe ?? "",
      s.median_roe ?? "",
    ]);

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `nse-sector-rotation-matrix.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 flex flex-col gap-5 shadow-sm"
      data-testid="sector-matrix-table"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-text-primary">
            Sector Rotation &amp; Outperformance Matrix
          </h3>
          <p className="text-xs text-text-secondary mt-0.5">
            10 Official NSE Sectoral Benchmarks ranked by excess return (Alpha) vs {benchmark.name}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-lg border border-border bg-base p-1 gap-1">
            {timeframes.map((tf) => (
              <button
                key={tf.key}
                type="button"
                onClick={() => setActiveTf(tf.key)}
                className={`px-3 py-1 rounded text-xs font-semibold transition-all press-scale ${
                  activeTf === tf.key
                    ? "bg-accent text-accent-contrast shadow-xs font-bold"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {tf.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Benchmark Return Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-surface-muted/30 border border-border/70 text-xs font-semibold">
        <span className="text-text-secondary">
          Macro Benchmark: <strong className="text-text-primary">{benchmark.name} ({benchmark.level.toLocaleString()})</strong>
        </span>
        <span>
          {timeframes.find((t) => t.key === activeTf)?.label} Return:{" "}
          <strong className={benchmark[activeTf] >= 0 ? "text-gain" : "text-loss"}>
            {benchmark[activeTf] >= 0 ? `+${benchmark[activeTf].toFixed(2)}%` : `${benchmark[activeTf].toFixed(2)}%`}
          </strong>
        </span>
      </div>

      {/* Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full border-collapse text-xs text-right text-table-cell">
          <thead>
            <tr className="border-b border-border bg-base/50 text-text-secondary uppercase text-[11px]">
              <th className="text-left py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("sector_name")}
                  className="hover:text-text-primary uppercase"
                >
                  Sector / Index {sortField === "sector_name" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("level")}
                  className="hover:text-text-primary uppercase"
                >
                  Index Level {sortField === "level" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("ret_1d")}
                  className="hover:text-text-primary uppercase"
                >
                  1D Return {sortField === "ret_1d" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("ret_1m")}
                  className="hover:text-text-primary uppercase"
                >
                  1M Return {sortField === "ret_1m" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("ret_1y")}
                  className="hover:text-text-primary uppercase"
                >
                  1Y Return {sortField === "ret_1y" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("alpha_1y")}
                  className="hover:text-text-primary uppercase"
                >
                  1Y Alpha (α) {sortField === "alpha_1y" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("median_pe")}
                  className="hover:text-text-primary uppercase"
                >
                  Median P/E {sortField === "median_pe" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="py-3 px-4 font-semibold">
                <button
                  type="button"
                  onClick={() => handleSort("median_roe")}
                  className="hover:text-text-primary uppercase"
                >
                  Median ROE {sortField === "median_roe" && (sortOrder === "asc" ? "▲" : "▼")}
                </button>
              </th>
              <th className="text-left py-3 px-4 font-semibold">Top Leaders</th>
            </tr>
          </thead>
          <tbody>
            {sortedSectors.map((s) => {
              const alpha = s.alpha_1y;
              const isOut = alpha >= 0;
              return (
                <tr
                  key={s.index_code}
                  className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors"
                >
                  <td className="text-left py-3 px-4">
                    <div className="font-bold text-text-primary text-sm">
                      {s.sector_name}
                    </div>
                    <div className="font-mono text-[10px] text-text-secondary">
                      {s.index_code}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold text-text-primary">
                    {s.level ? s.level.toLocaleString() : "—"}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold">
                    <span className={s.ret_1d >= 0 ? "text-gain" : "text-loss"}>
                      {s.ret_1d >= 0 ? `+${s.ret_1d.toFixed(2)}%` : `${s.ret_1d.toFixed(2)}%`}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-semibold">
                    <span className={s.ret_1m >= 0 ? "text-gain" : "text-loss"}>
                      {s.ret_1m >= 0 ? `+${s.ret_1m.toFixed(2)}%` : `${s.ret_1m.toFixed(2)}%`}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold">
                    <span className={s.ret_1y >= 0 ? "text-gain" : "text-loss"}>
                      {s.ret_1y >= 0 ? `+${s.ret_1y.toFixed(2)}%` : `${s.ret_1y.toFixed(2)}%`}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded font-bold ${
                        isOut ? "bg-gain/10 text-gain border border-gain/30" : "bg-loss/10 text-loss border border-loss/30"
                      }`}
                    >
                      {alpha >= 0 ? `+${alpha.toFixed(2)}%` : `${alpha.toFixed(2)}%`}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-text-primary font-medium">
                    {s.median_pe ? `${s.median_pe.toFixed(1)}x` : "—"}
                  </td>
                  <td className="py-3 px-4 font-mono text-text-primary font-medium">
                    {s.median_roe ? `${s.median_roe.toFixed(1)}%` : "—"}
                  </td>
                  <td className="text-left py-3 px-4">
                    <div className="flex flex-wrap gap-1.5">
                      {(s.leaders || []).map((leader) => (
                        <Link
                          key={leader.symbol}
                          href={`/stocks/${createStockSlug(leader.symbol, leader.symbol)}`}
                          className="px-2 py-0.5 rounded bg-surface border border-border text-[11px] font-semibold text-text-primary hover:border-accent hover:text-accent transition-colors"
                        >
                          {leader.symbol}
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
