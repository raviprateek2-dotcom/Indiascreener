"use client";

import React, { useState, useMemo } from "react";
import { EmptyState } from "./EmptyState";

export interface ColumnDef<T> {
  key: string;
  header: React.ReactNode;
  align?: "left" | "right" | "center";
  sortable?: boolean;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  render?: (value: any, row: T, index: number) => React.ReactNode;
  className?: string;
  headerClassName?: string;
  width?: string;
}

export interface DataTableProps<T> {
  columns: ColumnDef<T>[];
  data: T[];
  keyExtractor?: (row: T, index: number) => string | number;
  sortColumn?: string;
  sortDirection?: "asc" | "desc";
  onSort?: (key: string) => void;
  stickyHeader?: boolean;
  stickyFirstColumn?: boolean;
  scrollX?: boolean;
  emptyState?: React.ReactNode;
  caption?: string;
  variant?: "default" | "period";
  zebraStripe?: boolean;
  onRowClick?: (row: T) => void;
  loading?: boolean;
  className?: string;
}

export function DataTable<T extends object>({
  columns,
  data,
  keyExtractor = (_, idx) => idx,
  sortColumn: controlledSortCol,
  sortDirection: controlledSortDir,
  onSort: controlledOnSort,
  stickyHeader = false,
  stickyFirstColumn = false,
  scrollX = true,
  emptyState,
  caption,
  variant: _variant = "default",
  zebraStripe = true,
  onRowClick,
  loading = false,
  className = "",
}: DataTableProps<T>) {
  const [internalSortCol, setInternalSortCol] = useState<string | undefined>();
  const [internalSortDir, setInternalSortDir] = useState<"asc" | "desc">("asc");

  const isControlled = controlledOnSort !== undefined;
  const activeSortCol = isControlled ? controlledSortCol : internalSortCol;
  const activeSortDir = isControlled ? controlledSortDir : internalSortDir;

  const handleHeaderClick = (column: ColumnDef<T>) => {
    if (!column.sortable) return;

    if (isControlled) {
      controlledOnSort(column.key);
    } else {
      if (internalSortCol === column.key) {
        setInternalSortDir((prev) => (prev === "asc" ? "desc" : "asc"));
      } else {
        setInternalSortCol(column.key);
        setInternalSortDir("asc");
      }
    }
  };

  const sortedData = useMemo(() => {
    if (isControlled || !activeSortCol) return data;
    return [...data].sort((a, b) => {
      const valA = (a as Record<string, unknown>)[activeSortCol];
      const valB = (b as Record<string, unknown>)[activeSortCol];
      if (valA == null) return 1;
      if (valB == null) return -1;
      if (typeof valA === "number" && typeof valB === "number") {
        return activeSortDir === "asc" ? valA - valB : valB - valA;
      }
      return activeSortDir === "asc"
        ? String(valA).localeCompare(String(valB))
        : String(valB).localeCompare(String(valA));
    });
  }, [data, isControlled, activeSortCol, activeSortDir]);

  const alignClass = (align?: "left" | "right" | "center") => {
    if (align === "right") return "text-right";
    if (align === "center") return "text-center";
    return "text-left";
  };

  return (
    <div
      className={`relative w-full rounded-lg border border-border bg-surface shadow-xs ${className}`.trim()}
    >
      <div className={`w-full ${scrollX ? "overflow-x-auto" : ""}`}>
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead
            className={`border-b border-border bg-elevated/60 text-xs font-semibold text-text-secondary uppercase tracking-wider ${
              stickyHeader ? "sticky top-0 z-20 backdrop-blur-md" : ""
            }`}
          >
            <tr>
              {columns.map((col, idx) => {
                const isFirstCol = idx === 0 && stickyFirstColumn;
                const isSorted = activeSortCol === col.key;
                return (
                  <th
                    key={col.key}
                    scope="col"
                    style={{ width: col.width }}
                    className={`px-4 py-3 whitespace-nowrap ${alignClass(
                      col.align,
                    )} ${
                      isFirstCol
                        ? "sticky left-0 z-30 bg-elevated/95 backdrop-blur-md border-r border-border/50"
                        : ""
                    } ${
                      col.sortable
                        ? "cursor-pointer select-none hover:text-text-primary transition-colors"
                        : ""
                    } ${col.headerClassName || ""}`.trim()}
                    onClick={() => handleHeaderClick(col)}
                  >
                    <div
                      className={`inline-flex items-center gap-1.5 ${
                        col.align === "right"
                          ? "justify-end"
                          : col.align === "center"
                            ? "justify-center"
                            : "justify-start"
                      }`}
                    >
                      <span>{col.header}</span>
                      {col.sortable && (
                        <span
                          className={`text-[10px] ${
                            isSorted ? "text-accent" : "text-text-secondary/40"
                          }`}
                        >
                          {isSorted ? (activeSortDir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40 text-text-primary">
            {loading ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-12 text-center text-text-secondary"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span className="w-4 h-4 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                    <span>Loading data...</span>
                  </div>
                </td>
              </tr>
            ) : sortedData.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-12 text-center">
                  {emptyState || (
                    <EmptyState
                      heading="No records found"
                      body="There are no items matching the current criteria."
                    />
                  )}
                </td>
              </tr>
            ) : (
              sortedData.map((row, rowIdx) => {
                const key = keyExtractor(row, rowIdx);
                const isEven = rowIdx % 2 === 0;
                return (
                  <tr
                    key={key}
                    onClick={() => onRowClick?.(row)}
                    className={`group transition-colors ${
                      zebraStripe && !isEven ? "bg-surface-muted/30" : ""
                    } ${
                      onRowClick
                        ? "cursor-pointer hover:bg-surface-elevated/70 active:bg-surface-elevated/90"
                        : "hover:bg-surface-elevated/50"
                    }`}
                  >
                    {columns.map((col, colIdx) => {
                      const isFirstCol = colIdx === 0 && stickyFirstColumn;
                      const cellValue = (row as Record<string, unknown>)[col.key];
                      return (
                        <td
                          key={col.key}
                          className={`px-4 py-3 whitespace-nowrap ${alignClass(
                            col.align,
                          )} ${
                            isFirstCol
                              ? `sticky left-0 z-10 font-medium ${
                                  zebraStripe && !isEven
                                    ? "bg-surface"
                                    : "bg-surface"
                                } group-hover:bg-elevated/50 border-r border-border/50 shadow-[2px_0_4px_-1px_rgba(0,0,0,0.15)]`
                              : ""
                          } ${col.className || ""}`.trim()}
                        >
                          {col.render
                            ? col.render(cellValue, row, rowIdx)
                            : cellValue != null
                              ? String(cellValue)
                              : "—"}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
