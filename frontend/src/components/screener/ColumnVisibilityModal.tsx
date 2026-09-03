"use client";

import React, { useState } from "react";
import { Columns, Check, X, Search, Plus } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface ColumnMetricItem {
  id: string;
  label: string;
  category: "Valuation" | "Profitability" | "Solvency" | "Forensics" | "Growth";
  defaultVisible: boolean;
}

export const AVAILABLE_COLUMNS: ColumnMetricItem[] = [
  { id: "market_cap", label: "Market Capitalization (₹ Cr)", category: "Valuation", defaultVisible: true },
  { id: "cmp", label: "Current Price (₹)", category: "Valuation", defaultVisible: true },
  { id: "pe_ratio", label: "P/E Ratio (x)", category: "Valuation", defaultVisible: true },
  { id: "roce_5yr", label: "5-Year Avg ROCE (%)", category: "Profitability", defaultVisible: true },
  { id: "roe_5yr", label: "5-Year Avg ROE (%)", category: "Profitability", defaultVisible: true },
  { id: "fcf_yield", label: "Free Cash Flow Yield (%)", category: "Valuation", defaultVisible: true },
  { id: "piotroski", label: "Piotroski F-Score (0-9)", category: "Forensics", defaultVisible: true },
  { id: "debt_to_equity", label: "Debt to Equity (x)", category: "Solvency", defaultVisible: true },
  { id: "ev_ebitda", label: "EV / EBITDA (x)", category: "Valuation", defaultVisible: false },
  { id: "opm_pct", label: "Operating Profit Margin (%)", category: "Profitability", defaultVisible: false },
  { id: "sales_growth_3yr", label: "3-Yr Sales Growth (%)", category: "Growth", defaultVisible: false },
  { id: "pat_growth_3yr", label: "3-Yr Profit Growth (%)", category: "Growth", defaultVisible: false },
  { id: "altman_z", label: "Altman Z-Score", category: "Forensics", defaultVisible: false },
  { id: "pledge_pct", label: "Promoter Pledging (%)", category: "Forensics", defaultVisible: false },
];

export function ColumnVisibilityModal({
  isOpen,
  onClose,
  visibleColumnIds = ["market_cap", "cmp", "pe_ratio", "roce_5yr", "roe_5yr", "fcf_yield", "piotroski", "debt_to_equity"],
  onSave,
}: {
  isOpen: boolean;
  onClose: () => void;
  visibleColumnIds?: string[];
  onSave?: (selectedIds: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>(visibleColumnIds);
  const [searchQuery, setSearchQuery] = useState("");
  const [customFormula, setCustomFormula] = useState("");
  const [customColumns, setCustomColumns] = useState<string[]>([]);

  if (!isOpen) return null;

  const toggleColumn = (id: string) => {
    triggerHaptic("selection");
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter((item) => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleAddCustomColumn = (e: React.FormEvent) => {
    e.preventDefault();
    if (customFormula.trim()) {
      triggerHaptic("success");
      const newColName = customFormula.trim();
      setCustomColumns([...customColumns, newColName]);
      setSelectedIds([...selectedIds, `custom_${newColName}`]);
      setCustomFormula("");
    }
  };

  const handleApply = () => {
    triggerHaptic("success");
    onSave?.(selectedIds);
    onClose();
  };

  const filteredColumns = AVAILABLE_COLUMNS.filter((col) =>
    col.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
    col.category.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="w-full max-w-xl rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-2xl flex flex-col gap-4 max-h-[85vh] overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-accent/15 text-accent border border-accent/20">
              <Columns className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-text-primary">Customize Table Columns</h3>
              <p className="text-xs text-text-secondary">
                Select metrics to display or build custom calculated formula columns.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-text-muted hover:text-text-primary hover:bg-surface-muted transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Filter */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-text-muted pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter metrics (e.g. ROCE, P/E, Cash Flow)..."
            className="w-full h-8 pl-8 pr-3 font-mono text-xs rounded-lg border border-border bg-surface-muted focus:outline-none focus:border-accent text-text-primary"
          />
        </div>

        {/* Column Checkboxes Grid */}
        <div className="flex flex-col gap-2 overflow-y-auto max-h-64 pr-1">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {filteredColumns.map((col) => {
              const isChecked = selectedIds.includes(col.id);
              return (
                <div
                  key={col.id}
                  onClick={() => toggleColumn(col.id)}
                  className={`p-2.5 rounded-lg border transition-all cursor-pointer press-scale flex items-center justify-between text-xs ${
                    isChecked
                      ? "bg-accent/10 border-accent text-text-primary font-semibold"
                      : "bg-surface border-border/60 hover:bg-surface-muted text-text-secondary"
                  }`}
                >
                  <div className="flex flex-col">
                    <span>{col.label}</span>
                    <span className="text-[10px] font-mono text-text-muted">{col.category}</span>
                  </div>
                  <div
                    className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                      isChecked
                        ? "bg-accent border-accent text-accent-contrast"
                        : "border-border/80 bg-surface"
                    }`}
                  >
                    {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Add Custom Formula Column Creator */}
        <form onSubmit={handleAddCustomColumn} className="p-3 rounded-xl bg-surface-muted border border-border/70 flex flex-col gap-2">
          <span className="text-[11px] font-mono font-bold uppercase text-accent flex items-center gap-1.5">
            <Plus className="w-3.5 h-3.5" />
            Add Custom Formula Column
          </span>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={customFormula}
              onChange={(e) => setCustomFormula(e.target.value)}
              placeholder="e.g. Sales_Growth / PE_Ratio"
              className="flex-1 h-8 px-3 font-mono text-xs rounded-lg border border-border bg-surface focus:outline-none focus:border-accent text-text-primary"
            />
            <button
              type="submit"
              disabled={!customFormula.trim()}
              className="px-3 h-8 rounded-lg bg-accent text-accent-contrast font-bold text-xs press-scale disabled:opacity-50"
            >
              Add Column
            </button>
          </div>
        </form>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-border pt-3">
          <span className="text-xs font-mono text-text-muted">
            {selectedIds.length} columns active
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg border border-border text-xs font-semibold text-text-secondary hover:bg-surface-muted"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="px-4 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold press-scale shadow-xs"
            >
              Apply Columns
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
