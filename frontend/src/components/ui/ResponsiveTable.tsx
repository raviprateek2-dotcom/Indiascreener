"use client";

import React, { useState } from "react";
import { DataTable, type DataTableProps } from "@/components/DataTable";
import { Button } from "@/components/Button";

export interface ResponsiveTableProps<T extends object> extends DataTableProps<T> {
  mobileMode?: "scroll" | "card-stack";
  priorityColumnKeys?: string[];
  rowTitleKey?: string;
  rowSubtitleKey?: string;
}

export function ResponsiveTable<T extends object>({
  columns,
  data,
  mobileMode = "scroll",
  priorityColumnKeys,
  rowTitleKey,
  rowSubtitleKey,
  className = "",
  ...props
}: ResponsiveTableProps<T>) {
  const [expandedRows, setExpandedRows] = useState<Record<string | number, boolean>>({});

  const toggleRow = (key: string | number) => {
    setExpandedRows((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  // If card-stack mode on mobile:
  if (mobileMode === "card-stack") {
    return (
      <div className={`w-full ${className}`.trim()}>
        {/* Desktop Table (hidden on small screens) */}
        <div className="hidden sm:block">
          <DataTable columns={columns} data={data} {...props} />
        </div>

        {/* Mobile Card Stack (visible on small screens) */}
        <div className="flex flex-col gap-3 sm:hidden">
          {data.length === 0 ? (
            <div className="p-6 rounded-lg border border-border bg-surface text-center text-sm text-text-secondary">
              No records found.
            </div>
          ) : (
            data.map((row, idx) => {
              const rowKey = props.keyExtractor ? props.keyExtractor(row, idx) : idx;
              const isExpanded = Boolean(expandedRows[rowKey]);

              const titleVal = rowTitleKey ? (row as Record<string, unknown>)[rowTitleKey] : null;
              const subtitleVal = rowSubtitleKey
                ? (row as Record<string, unknown>)[rowSubtitleKey]
                : null;

              const priorityCols = priorityColumnKeys
                ? columns.filter((c) => priorityColumnKeys.includes(c.key))
                : columns.slice(0, 3);

              const secondaryCols = priorityColumnKeys
                ? columns.filter((c) => !priorityColumnKeys.includes(c.key))
                : columns.slice(3);

              return (
                <div
                  key={rowKey}
                  className="rounded-lg border border-border/80 bg-surface p-4 shadow-xs flex flex-col gap-3"
                >
                  {/* Card Title Header */}
                  <div className="flex items-center justify-between gap-2 border-b border-border/40 pb-2">
                    <div className="min-w-0">
                      {titleVal != null ? (
                        <div className="font-semibold text-text-primary text-sm truncate">
                          {String(titleVal)}
                        </div>
                      ) : (
                        <div className="font-semibold text-text-primary text-sm">
                          Item #{idx + 1}
                        </div>
                      )}
                      {subtitleVal != null && (
                        <div className="text-xs text-text-secondary truncate">
                          {String(subtitleVal)}
                        </div>
                      )}
                    </div>

                    {secondaryCols.length > 0 && (
                      <Button
                        variant="ghost"
                        size="xs"
                        onClick={() => toggleRow(rowKey)}
                        aria-label={isExpanded ? "Collapse details" : "Expand details"}
                      >
                        {isExpanded ? "Less ▲" : "More ▼"}
                      </Button>
                    )}
                  </div>

                  {/* Priority metrics grid */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {priorityCols.map((col) => {
                      const val = (row as Record<string, unknown>)[col.key];
                      return (
                        <div key={col.key} className="flex flex-col">
                          <span className="text-[11px] text-text-secondary font-medium truncate">
                            {col.header}
                          </span>
                          <span className="font-semibold text-text-primary tabular-nums">
                            {col.render ? col.render(val, row, idx) : val != null ? String(val) : "—"}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Expanded secondary metrics */}
                  {isExpanded && secondaryCols.length > 0 && (
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/30 text-xs animate-fade-in bg-surface-muted/40 p-2 rounded">
                      {secondaryCols.map((col) => {
                        const val = (row as Record<string, unknown>)[col.key];
                        return (
                          <div key={col.key} className="flex flex-col">
                            <span className="text-[11px] text-text-secondary font-medium truncate">
                              {col.header}
                            </span>
                            <span className="text-text-primary tabular-nums">
                              {col.render
                                ? col.render(val, row, idx)
                                : val != null
                                  ? String(val)
                                  : "—"}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // Default "scroll" mode
  return <DataTable columns={columns} data={data} className={className} {...props} />;
}
