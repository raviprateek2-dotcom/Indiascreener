"use client";

import Link from "next/link";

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
    <>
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
                    <Link
                      href={`/stocks/${createStockSlug(symbolStr, nameStr)}`}
                      className="inline-flex items-center gap-2.5 text-text-primary font-medium underline decoration-border underline-offset-4 hover:decoration-accent hover:text-accent transition-colors group"
                    >
                      <CompanyLogo symbol={symbolStr} name={nameStr} size={22} ariaHidden />
                      <span className="truncate max-w-[140px] sm:max-w-xs">{nameStr}</span>
                    </Link>
                  </th>
                  {activeColumns.map((column) => {
                    const value = company[column.key];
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
                        {typeof value === "number" ? column.format(value) : "—"}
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
    </>
  );
}
