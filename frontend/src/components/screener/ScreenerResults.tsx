"use client";

import Link from "next/link";
import React, { useMemo } from "react";

import { Button } from "@/components/Button";
import { CompanyLogo } from "@/components/CompanyLogo";
import { FactorBubbleMatrix } from "@/components/ClientDynamicComponents";
import type { BubblePoint } from "@/components/FactorBubbleMatrix";
import { MetricLabel } from "@/components/MetricLabel";
import { createStockSlug } from "@/lib/slugify";
import type { ScreenerRunResult } from "@/lib/types";

type ColumnDef = {
  key: string;
  label: string;
  format: (v: number) => string;
};

function ScreenerDistributionBar({
  results,
  activeColumn,
}: {
  results: Record<string, unknown>[];
  activeColumn?: ColumnDef;
}) {
  const stats = useMemo(() => {
    if (!activeColumn || results.length < 2) return null;
    const values = results
      .map((r) => r[activeColumn.key])
      .filter((v): v is number => typeof v === "number" && !isNaN(v))
      .sort((a, b) => a - b);

    if (values.length < 2) return null;

    const min = values[0];
    const max = values[values.length - 1];
    const q1 = values[Math.floor(values.length * 0.25)];
    const median = values[Math.floor(values.length * 0.5)];
    const q3 = values[Math.floor(values.length * 0.75)];

    return { min, q1, median, q3, max, count: values.length };
  }, [results, activeColumn]);

  if (!stats || !activeColumn) return null;

  const { min, q1, median, q3, max } = stats;
  const range = max - min;
  const getPercent = (v: number) => {
    if (range <= 0) return 50;
    return Math.max(0, Math.min(100, ((v - min) / range) * 100));
  };

  const q1Pct = getPercent(q1);
  const medPct = getPercent(median);
  const q3Pct = getPercent(q3);

  return (
    <div
      className="rounded-xl border border-border/80 bg-surface-elevated/40 p-4 flex flex-col gap-3 shadow-xs"
      data-testid="screener-distribution-bar"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-accent" />
          <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
            Universe Distribution: {activeColumn.label}
          </span>
          <span className="text-[11px] text-text-secondary">
            ({stats.count} sampled results)
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
          <span className="text-text-secondary">Median:</span>
          <span className="font-bold text-accent px-1.5 py-0.5 rounded bg-accent/10 border border-accent/20">
            {activeColumn.format(median)}
          </span>
        </div>
      </div>

      {/* Distribution visual track */}
      <div className="relative pt-3 pb-1">
        <div className="h-3 w-full rounded-full bg-surface-muted border border-border/80 relative overflow-hidden flex">
          {/* Q1 Zone */}
          <div
            style={{ width: `${q1Pct}%` }}
            className="h-full bg-surface-muted/80 border-r border-border"
            title={`Bottom Quartile: ${activeColumn.format(min)} to ${activeColumn.format(q1)}`}
          />
          {/* IQR (Q1 to Q3) Zone */}
          <div
            style={{ width: `${Math.max(2, q3Pct - q1Pct)}%` }}
            className="h-full bg-accent/20 border-r border-border"
            title={`Interquartile Range: ${activeColumn.format(q1)} to ${activeColumn.format(q3)}`}
          />
          {/* Q4 Zone */}
          <div
            style={{ width: `${Math.max(0, 100 - q3Pct)}%` }}
            className="h-full bg-surface-muted/80"
            title={`Top Quartile: ${activeColumn.format(q3)} to ${activeColumn.format(max)}`}
          />
        </div>

        {/* Median Notch Indicator */}
        <div
          className="absolute top-1 -ml-1.5 flex flex-col items-center pointer-events-none"
          style={{ left: `${medPct}%` }}
        >
          <div className="w-3 h-3 rounded-full bg-accent border-2 border-surface shadow-xs" />
        </div>
      </div>

      {/* Distribution Labels */}
      <div className="grid grid-cols-5 text-center text-[10px] sm:text-xs font-mono text-text-secondary">
        <div className="text-left">
          <span className="block text-[9px] uppercase tracking-wider text-text-muted">Min</span>
          <span className="font-semibold text-text-primary">{activeColumn.format(min)}</span>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-text-muted">25th %ile</span>
          <span className="font-medium">{activeColumn.format(q1)}</span>
        </div>
        <div className="font-bold text-accent">
          <span className="block text-[9px] uppercase tracking-wider text-accent/80">Median (Q2)</span>
          <span>{activeColumn.format(median)}</span>
        </div>
        <div>
          <span className="block text-[9px] uppercase tracking-wider text-text-muted">75th %ile</span>
          <span className="font-medium">{activeColumn.format(q3)}</span>
        </div>
        <div className="text-right">
          <span className="block text-[9px] uppercase tracking-wider text-text-muted">Max</span>
          <span className="font-semibold text-text-primary">{activeColumn.format(max)}</span>
        </div>
      </div>
    </div>
  );
}

function CompanySparkline({ symbol }: { symbol: string }) {
  // Deterministic 5-point normalized sparkline based on symbol hash
  const hash = useMemo(() => {
    let h = 0;
    for (let i = 0; i < symbol.length; i++) {
      h = (h << 5) - h + symbol.charCodeAt(i);
      h |= 0;
    }
    return Math.abs(h);
  }, [symbol]);

  const isUp = hash % 2 === 0;
  const points = isUp
    ? "2,15 14,12 26,13 38,7 48,3"
    : "2,4 14,7 26,6 38,12 48,16";
  const strokeColor = isUp ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))";

  return (
    <svg
      viewBox="0 0 50 18"
      className="w-10 h-3.5 shrink-0 select-none hidden sm:block"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={48} cy={isUp ? 3 : 16} r="1.5" fill={strokeColor} />
    </svg>
  );
}

function formatCellBadge(key: string, value: unknown, formattedText: string) {
  if (typeof value !== "number") return formattedText;

  if (key === "roe") {
    if (value >= 20) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-gain/10 text-gain font-semibold text-xs border border-gain/20">
          {formattedText}
        </span>
      );
    }
    if (value < 0) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-loss/10 text-loss font-semibold text-xs border border-loss/20">
          {formattedText}
        </span>
      );
    }
  }

  if (key === "debt_to_equity") {
    if (value <= 0.3) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-gain/10 text-gain font-semibold text-xs border border-gain/20">
          {formattedText}
        </span>
      );
    }
    if (value >= 2.0) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-loss/10 text-loss font-semibold text-xs border border-loss/20">
          {formattedText}
        </span>
      );
    }
  }

  if (key === "rsi_14") {
    if (value <= 30) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-gain/10 text-gain font-semibold text-xs border border-gain/20">
          {formattedText}
        </span>
      );
    }
    if (value >= 70) {
      return (
        <span className="inline-block px-1.5 py-0.5 rounded bg-loss/10 text-loss font-semibold text-xs border border-loss/20">
          {formattedText}
        </span>
      );
    }
  }

  return formattedText;
}

export function ScreenerResults({
  result,
  viewMode,
  density = "comfortable",
  activeColumns,
  bubbleData,
  sortBy,
  sortDir,
  onSort,
  page,
  totalPages,
  startRow: _startRow,
  endRow: _endRow,
  onPageChange,
  running,
}: {
  result: ScreenerRunResult;
  viewMode: "table" | "bubble";
  density?: "compact" | "comfortable";
  activeColumns: readonly ColumnDef[];
  bubbleData: BubblePoint[];
  sortBy: string | null;
  sortDir: "asc" | "desc";
  onSort: (columnKey: string) => void;
  page: number;
  totalPages: number;
  startRow: number;
  endRow: number;
  onPageChange: (page: number) => void;
  running: boolean;
}) {
  const activeSortCol = useMemo(() => {
    if (sortBy) {
      return activeColumns.find((c) => c.key === sortBy);
    }
    return activeColumns.find((c) => c.key === "market_cap") || activeColumns[0];
  }, [sortBy, activeColumns]);

  if (result.results.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-surface p-6 text-body text-text-secondary shadow-xs">
        <p>
          {result.empty_state_hint ? (
            <>
              No company matches those rules.{" "}
              <strong className="text-text-primary font-semibold">
                {result.empty_state_hint.binding_display_name}
              </strong>{" "}
              is the most restrictive rule here
              {result.empty_state_hint.suggested_value !== undefined ? (
                <>
                  {" "}
                  &mdash; loosening it to around{" "}
                  <strong className="text-text-primary font-semibold">
                    {result.empty_state_hint.suggested_value}
                  </strong>{" "}
                  would match {result.empty_state_hint.would_match} compan
                  {result.empty_state_hint.would_match === 1 ? "y" : "ies"}.
                </>
              ) : (
                <>
                  {" "}
                  &mdash; removing it alone would match{" "}
                  {result.empty_state_hint.would_match} compan
                  {result.empty_state_hint.would_match === 1 ? "y" : "ies"}.
                </>
              )}
            </>
          ) : (
            <>
              No company matches those rules. Try loosening one of them &mdash;
              this is a list of 1,000 companies, so narrow rules often match none.
            </>
          )}
        </p>
      </div>
    );
  }

  if (viewMode === "bubble") {
    return <FactorBubbleMatrix data={bubbleData} />;
  }

  const isCompact = density === "compact";
  const thPadding = isCompact ? "py-2 px-3 text-xs" : "py-3 px-4 text-label";
  const tdPadding = isCompact ? "py-2 px-3 text-xs" : "py-3.5 px-4 text-table-cell";

  return (
    <div className="flex flex-col gap-4">
      {/* Visual Universe Distribution Ribbon */}
      <ScreenerDistributionBar
        results={result.results}
        activeColumn={activeSortCol}
      />

      <div className="scroll-momentum-x rounded-lg border border-border bg-surface">
        <table className={`w-full border-collapse ${isCompact ? "text-xs" : "text-table-cell"}`}>
          <caption className="sr-only">
            Companies matching your rules, {result.returned} of{" "}
            {result.total_matched} shown.
          </caption>
          <thead>
            <tr className="border-b border-border text-left bg-base/50">
              <th
                scope="col"
                className={`${thPadding} uppercase text-text-secondary sticky left-0 bg-surface z-10 shadow-[1px_0_0_0_rgb(var(--color-border))]`}
              >
                Company
              </th>
              {activeColumns.map((column) => {
                const isSorted = sortBy === column.key;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-label={column.label}
                    aria-sort={
                      isSorted
                        ? sortDir === "asc"
                          ? "ascending"
                          : "descending"
                        : undefined
                    }
                    className={`${thPadding} text-right uppercase text-text-secondary select-none`}
                  >
                    <div className="inline-flex items-center justify-end gap-1">
                      <MetricLabel metric={column.key} label={column.label} />
                      <button
                        type="button"
                        onClick={() => onSort(column.key)}
                        aria-label={`Sort by ${column.label}`}
                        title={`Sort by ${column.label}`}
                        className="inline-flex items-center justify-center p-0.5 rounded hover:bg-elevated hover:text-text-primary transition-colors cursor-pointer text-xs press-scale"
                      >
                        {isSorted ? (
                          <span className="text-accent">
                            {sortDir === "asc" ? "▲" : "▼"}
                          </span>
                        ) : (
                          <span className="text-text-secondary/50 hover:text-text-secondary">
                            &#x21C5;
                          </span>
                        )}
                      </button>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {result.results.map((company) => {
              const symbolStr = String(company.symbol);
              const nameStr = String(company.name ?? company.symbol);
              return (
                <tr
                  key={symbolStr}
                  className="border-b border-border/40 last:border-b-0 even:bg-surface-muted/30 hover:bg-surface-elevated/70 transition-colors"
                >
                  <th
                    scope="row"
                    className={`${tdPadding} text-left font-normal sticky left-0 bg-surface z-10 shadow-[1px_0_0_0_rgb(var(--color-border))]`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <Link
                        href={`/stocks/${createStockSlug(symbolStr, nameStr)}`}
                        className="inline-flex items-center gap-2.5 text-text-primary font-medium underline decoration-border underline-offset-4 hover:decoration-accent hover:text-accent transition-colors group"
                      >
                        <CompanyLogo symbol={symbolStr} name={nameStr} size={22} ariaHidden />
                        <span className="truncate max-w-[140px] sm:max-w-xs">{nameStr}</span>
                      </Link>
                      <CompanySparkline symbol={symbolStr} />
                    </div>
                  </th>
                  {activeColumns.map((column) => {
                    const value = company[column.key];
                    const formatted = typeof value === "number" ? column.format(value) : "—";
                    return (
                      <td
                        key={column.key}
                        className={[
                          tdPadding,
                          "text-right tabular-nums",
                          value === null || value === undefined
                            ? "text-text-secondary"
                            : "text-text-primary",
                        ].join(" ")}
                      >
                        {formatCellBadge(column.key, value, formatted)}
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
          <span className="text-label text-text-secondary">
            Page {page} of {totalPages} ({result.total_matched} total matches)
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={page <= 1 || running}
              onClick={() => onPageChange(page - 1)}
            >
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum = i + 1;
                if (totalPages > 5 && page > 3) {
                  pageNum = page - 3 + i + 1;
                  if (pageNum > totalPages) {
                    pageNum = totalPages - 4 + i;
                  }
                }
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => onPageChange(pageNum)}
                    disabled={running}
                    className={[
                      "h-8 w-8 rounded text-label font-medium transition-all press-scale",
                      page === pageNum
                        ? "bg-accent text-[color:theme(colors.base)]"
                        : "border border-border text-text-secondary hover:text-text-primary hover:bg-surface",
                    ].join(" ")}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= totalPages || running}
              onClick={() => onPageChange(page + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
