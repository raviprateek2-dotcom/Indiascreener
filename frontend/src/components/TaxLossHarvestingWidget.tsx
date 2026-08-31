"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import type { Holding } from "@/lib/types";
import { formatCurrency, formatPercent } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";

interface TaxLossHarvestingWidgetProps {
  holdings: Holding[];
  totalRealizedGains?: number;
}

export function TaxLossHarvestingWidget({
  holdings,
  totalRealizedGains: _totalRealizedGains = 0,
}: TaxLossHarvestingWidgetProps) {
  const [selectedHoldingSymbols, setSelectedHoldingSymbols] = useState<string[]>([]);
  const [gainType, setGainType] = useState<"stcg" | "ltcg">("stcg");

  // Filter holdings that have unrealized losses
  const lossHoldings = useMemo(() => {
    return holdings.filter(
      (h) => typeof h.unrealized_pnl === "number" && h.unrealized_pnl < 0,
    );
  }, [holdings]);

  // Active selection: all loss-making holdings if no manual filter, else chosen subset
  const activeLossHoldings = useMemo(() => {
    if (selectedHoldingSymbols.length === 0) return lossHoldings;
    return lossHoldings.filter((h) => selectedHoldingSymbols.includes(h.symbol));
  }, [lossHoldings, selectedHoldingSymbols]);

  const totalHarvestableLoss = useMemo(() => {
    return activeLossHoldings.reduce((sum, h) => sum + Math.abs(h.unrealized_pnl ?? 0), 0);
  }, [activeLossHoldings]);

  // Tax rates according to FY25/26 Indian Union Budget
  // STCG: 20% (Sec 111A), LTCG: 12.5% (Sec 112A)
  const taxRate = gainType === "stcg" ? 0.20 : 0.125;
  const potentialTaxSavings = totalHarvestableLoss * taxRate;

  const toggleHolding = (symbol: string) => {
    setSelectedHoldingSymbols((prev) => {
      if (prev.length === 0) {
        return lossHoldings.map((h) => h.symbol).filter((s) => s !== symbol);
      }
      if (prev.includes(symbol)) {
        return prev.filter((s) => s !== symbol);
      }
      return [...prev, symbol];
    });
  };

  const selectAll = () => setSelectedHoldingSymbols(lossHoldings.map((h) => h.symbol));
  const deselectAll = () => setSelectedHoldingSymbols([]);

  const handleExportCsv = () => {
    const headers = [
      "Symbol",
      "Quantity",
      "Avg_Cost",
      "Current_Price",
      "Unrealized_Loss",
      `Tax_Savings_${gainType.toUpperCase()}`,
    ];

    const rows = activeLossHoldings.map((h) => {
      const loss = Math.abs(h.unrealized_pnl ?? 0);
      const taxSaved = loss * taxRate;
      return [
        h.symbol,
        h.quantity,
        h.avg_cost ?? "",
        h.current_price ?? "",
        loss,
        taxSaved,
      ];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `tax-loss-harvest-plan-${gainType}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (lossHoldings.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm">
        <div className="flex items-center justify-between border-b border-border/70 pb-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-bold text-text-primary">
              🌱 Tax-Loss Harvesting Assistant
            </span>
            <span className="rounded-full bg-gain/10 border border-gain/30 px-2.5 py-0.5 text-xs text-gain font-mono font-semibold">
              FY26 Tax Code
            </span>
          </div>
        </div>
        <p className="text-body text-text-secondary text-sm">
          No unrealized capital losses found in your portfolio. All active holdings are currently at or above their average cost basis!
        </p>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm" aria-labelledby="tax-loss-heading">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-base sm:text-lg font-bold text-text-primary" id="tax-loss-heading">
              🌱 Tax-Loss Harvesting Assistant
            </span>
            <span className="rounded-full bg-accent/10 border border-accent/20 px-2.5 py-0.5 text-xs text-accent font-mono font-semibold">
              FY25-26 Budget Slabs (STCG 20% · LTCG 12.5%)
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Simulate harvesting unrealized losses to offset taxable capital gains under Indian Income Tax Act Sections 111A and 112A.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Gain Type Switcher */}
          <div className="flex items-center rounded-xl border border-border bg-surface-muted/30 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setGainType("stcg")}
              className={`px-3 py-1.5 rounded-lg transition-all press-scale ${
                gainType === "stcg"
                  ? "bg-accent text-accent-contrast shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Offset STCG (20%)
            </button>
            <button
              type="button"
              onClick={() => setGainType("ltcg")}
              className={`px-3 py-1.5 rounded-lg transition-all press-scale ${
                gainType === "ltcg"
                  ? "bg-accent text-accent-contrast shadow-sm"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              Offset LTCG (12.5%)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Plan CSV</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-surface-muted/20 p-4 sm:p-5 rounded-xl border border-border/60">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Selected Harvestable Loss</span>
          <span className="font-mono text-xl sm:text-2xl font-bold text-loss">
            -₹{totalHarvestableLoss.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
          <span className="text-xs text-text-secondary">
            across {activeLossHoldings.length} holding{activeLossHoldings.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Estimated Tax Savings</span>
          <span className="font-mono text-xl sm:text-2xl font-bold text-gain">
            +₹{potentialTaxSavings.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
          <span className="text-xs text-text-secondary">
            at {gainType === "stcg" ? "20% STCG" : "12.5% LTCG"} slab rate
          </span>
        </div>

        <div className="flex flex-col gap-1 justify-center">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Tax Offset Efficiency</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-bold text-text-primary">
              ₹{(potentialTaxSavings / 1000).toFixed(1)}k Saved
            </span>
          </div>
          <span className="text-[11px] text-text-secondary">
            Can carry forward unadjusted losses for up to 8 FYs
          </span>
        </div>
      </div>

      {/* Loss-making holdings checklist */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between text-xs text-text-secondary">
          <span className="font-semibold text-text-primary">Select holdings to include in tax-loss simulation:</span>
          <div className="flex gap-2">
            <button type="button" onClick={selectAll} className="text-accent font-semibold hover:underline">
              Select All
            </button>
            <span>·</span>
            <button type="button" onClick={deselectAll} className="text-accent font-semibold hover:underline">
              Deselect All
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs text-left">
            <thead className="bg-base/50 text-text-secondary border-b border-border font-semibold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Include</th>
                <th className="py-3 px-4">Holding</th>
                <th className="py-3 px-4 text-right">Avg Cost</th>
                <th className="py-3 px-4 text-right">Current Price</th>
                <th className="py-3 px-4 text-right">Unrealized Loss</th>
                <th className="py-3 px-4 text-right">Tax Saved ({gainType.toUpperCase()})</th>
              </tr>
            </thead>
            <tbody>
              {lossHoldings.map((h) => {
                const isSelected =
                  selectedHoldingSymbols.length === 0 ||
                  selectedHoldingSymbols.includes(h.symbol);
                const loss = Math.abs(h.unrealized_pnl ?? 0);
                const holdingTaxSaved = loss * taxRate;

                return (
                  <tr
                    key={h.symbol}
                    className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleHolding(h.symbol)}
                        className="rounded border-border accent-accent h-4 w-4 cursor-pointer"
                        aria-label={`Select ${h.symbol}`}
                      />
                    </td>
                    <td className="py-3 px-4 font-medium text-text-primary">
                      <Link
                        href={`/stocks/${createStockSlug(h.symbol, h.symbol)}`}
                        className="font-mono font-bold text-accent hover:underline"
                      >
                        {h.symbol}
                      </Link>
                      <span className="text-text-secondary ml-1.5 font-mono">
                        ({h.quantity} shares)
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-primary">
                      {h.avg_cost ? formatCurrency(h.avg_cost) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-primary">
                      {h.current_price ? formatCurrency(h.current_price) : "—"}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-loss">
                      -₹{loss.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      <span className="text-[10px] ml-1 opacity-80">
                        ({formatPercent(h.unrealized_pnl_pct ?? 0)})
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-gain">
                      +₹{holdingTaxSaved.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-xl border border-border/60 bg-surface-muted/30 p-3.5 text-xs text-text-secondary leading-relaxed">
        <strong className="text-text-primary">SEBI &amp; Tax Advisory Compliance:</strong> Tax-loss harvesting involves selling securities at an unrealized loss to offset taxable capital gains. Under Indian Income Tax rules, Short-Term Capital Losses (STCL) can offset both STCG and LTCG, whereas Long-Term Capital Losses (LTCL) can only offset LTCG. Unadjusted losses can be carried forward for up to 8 assessment years.
      </div>
    </section>
  );
}
