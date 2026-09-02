"use client";

import type { ScreenerRunResult } from "@/lib/types";

type ColumnDef = {
  key: string;
  label: string;
};

export function ScreenerToolbar({
  result: _result,
  viewMode,
  onViewModeChange,
  density = "comfortable",
  onDensityChange,
  pageSize,
  onPageSizeChange,
  allColumns,
  selectedColumnKeys,
  activeColumnCount,
  columnPickerOpen,
  onColumnPickerToggle,
  onToggleColumn,
  onResetColumns,
  onApplyPresetColumns,
  onExport,
  onShareOpen,
  running,
}: {
  result: ScreenerRunResult;
  viewMode: "table" | "bubble";
  onViewModeChange: (mode: "table" | "bubble") => void;
  density?: "compact" | "comfortable";
  onDensityChange?: (density: "compact" | "comfortable") => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  allColumns: readonly ColumnDef[];
  selectedColumnKeys: string[];
  activeColumnCount: number;
  columnPickerOpen: boolean;
  onColumnPickerToggle: () => void;
  onToggleColumn: (key: string) => void;
  onResetColumns: () => void;
  onApplyPresetColumns?: (keys: string[]) => void;
  onExport: (format: "csv" | "xlsx") => void;
  onShareOpen: () => void;
  running: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex flex-wrap items-center gap-3">
        {/* View Mode Switcher */}
        <div className="flex items-center rounded-lg border border-border bg-elevated/40 p-0.5">
          <button
            type="button"
            onClick={() => onViewModeChange("table")}
            className={`px-3 py-1 text-xs rounded-md font-medium transition-all press-scale ${
              viewMode === "table"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Table
          </button>
          <button
            type="button"
            onClick={() => onViewModeChange("bubble")}
            className={`px-3 py-1 text-xs rounded-md font-medium transition-all press-scale ${
              viewMode === "bubble"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            2D Bubble Matrix
          </button>
        </div>

        {/* Density Switcher (Table mode only) */}
        {viewMode === "table" && onDensityChange && (
          <div className="flex items-center rounded-lg border border-border bg-elevated/40 p-0.5" aria-label="Table Density">
            <button
              type="button"
              onClick={() => onDensityChange("compact")}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all press-scale flex items-center gap-1 ${
                density === "compact"
                  ? "bg-elevated text-text-primary border border-border font-bold shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              title="Compact rows for high data density"
            >
              <span>≡</span>
              <span>Compact</span>
            </button>
            <button
              type="button"
              onClick={() => onDensityChange("comfortable")}
              className={`px-2.5 py-1 text-xs rounded-md font-medium transition-all press-scale flex items-center gap-1 ${
                density === "comfortable"
                  ? "bg-elevated text-text-primary border border-border font-bold shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
              title="Comfortable row padding"
            >
              <span>☲</span>
              <span>Comfortable</span>
            </button>
          </div>
        )}

        {/* Page Size Options */}
        {viewMode === "table" && (
          <div className="flex items-center gap-1.5 text-label text-text-secondary">
            <span>Per page:</span>
            {[25, 50, 100, 250, 500].map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => onPageSizeChange(size)}
                className={[
                  "px-2 py-0.5 rounded text-label transition-colors press-scale",
                  pageSize === size
                    ? "bg-elevated text-text-primary border border-border font-medium"
                    : "text-text-secondary hover:text-text-primary",
                ].join(" ")}
              >
                {size}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 relative">
        {/* Columns Customizer */}
        <button
          type="button"
          onClick={onColumnPickerToggle}
          className={`rounded border border-border px-2.5 py-1 text-label uppercase transition-colors press-scale flex items-center gap-1.5 ${
            columnPickerOpen
              ? "bg-accent text-accent-contrast border-accent"
              : "text-text-secondary hover:text-text-primary hover:bg-surface"
          }`}
        >
          <span>Columns ({activeColumnCount})</span>
          <span className="text-[10px]">&#x25BE;</span>
        </button>

        {columnPickerOpen && (
          <div className="absolute right-0 top-full mt-2 z-50 w-64 rounded-xl border border-border bg-surface p-3 shadow-xl flex flex-col gap-2">
            <div className="flex items-center justify-between border-b border-border/60 pb-2">
              <span className="text-xs font-bold text-text-primary">
                Customize Columns
              </span>
              <button
                type="button"
                onClick={onResetColumns}
                className="text-[10px] text-accent hover:underline font-semibold"
              >
                Reset Default
              </button>
            </div>

            {/* Column Presets */}
            {onApplyPresetColumns && (
              <div className="flex flex-wrap gap-1 border-b border-border/50 pb-2">
                <span className="text-[10px] text-text-secondary uppercase font-bold w-full">Quick Presets:</span>
                {[
                  { label: "Overview", keys: ["market_cap", "close", "pe", "roe", "debt_to_equity"] },
                  { label: "Valuation", keys: ["market_cap", "close", "pe", "ptb", "dividend_yield", "target_upside_pct"] },
                  { label: "Quality", keys: ["close", "roce", "roe", "sales_growth_3y", "profit_growth_3y", "debt_to_equity"] },
                  { label: "Forensics", keys: ["close", "promoter_holding", "pledged_pct", "fii_pct", "dii_pct", "debt_to_equity"] },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => onApplyPresetColumns(p.keys)}
                    className="px-2 py-0.5 rounded bg-surface-muted hover:bg-accent hover:text-accent-contrast text-[10px] font-medium transition-colors"
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto no-scrollbar py-1">
              {allColumns.map((col) => (
                <label
                  key={col.key}
                  className="flex items-center gap-2 text-xs text-text-primary cursor-pointer hover:bg-surface-muted/60 p-1.5 rounded transition-colors"
                >
                  <input
                    type="checkbox"
                    checked={selectedColumnKeys.includes(col.key)}
                    onChange={() => onToggleColumn(col.key)}
                    className="rounded border-border accent-accent h-3.5 w-3.5"
                  />
                  <span>{col.label}</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={() => onExport("csv")}
          disabled={running}
          className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
        >
          Export CSV
        </button>
        <button
          type="button"
          onClick={() => onExport("xlsx")}
          disabled={running}
          className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
        >
          Export Excel
        </button>
        <button
          type="button"
          onClick={onShareOpen}
          disabled={running}
          className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
        >
          Share
        </button>
      </div>
    </div>
  );
}
