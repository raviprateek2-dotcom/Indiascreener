"use client";

import { useMemo, useState } from "react";
import type { Holding } from "@/lib/types";
import { formatCurrency, formatPercent } from "@/lib/format";

interface TaxLossHarvestingWidgetProps {
  holdings: Holding[];
  totalRealizedGains?: number; // Realized gains in the current FY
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

  // Initial selection: all loss-making holdings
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
        // If all were selected by default, deselect this one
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

  if (lossHoldings.length === 0) {
    return (
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <div className="flex items-center gap-2">
            <span className="font-display text-base font-semibold text-text-primary">
              🌱 Tax-Loss Harvesting Assistant
            </span>
            <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-xs text-emerald-500 font-mono">
              FY25-26 Budget Slabs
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
    <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm" aria-labelledby="tax-loss-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-base font-semibold text-text-primary" id="tax-loss-heading">
            🌱 Tax-Loss Harvesting Assistant
          </span>
          <span className="rounded bg-accent/10 px-2 py-0.5 text-xs text-accent font-mono">
            FY25-26 Budget Slabs (STCG 20% · LTCG 12.5%)
          </span>
        </div>

        {/* Gain Type Switcher */}
        <div className="flex items-center rounded-lg border border-border bg-elevated/40 p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setGainType("stcg")}
            className={`px-3 py-1 rounded font-medium transition-all press-scale ${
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
            className={`px-3 py-1 rounded font-medium transition-all press-scale ${
              gainType === "ltcg"
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Offset LTCG (12.5%)
          </button>
        </div>
      </div>

      {/* Summary KPI Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-elevated/30 p-4 rounded-xl border border-border/50">
        <div className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">Selected Harvestable Loss</span>
          <span className="font-mono text-xl font-bold text-loss">
            -₹{totalHarvestableLoss.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
          <span className="text-caption text-text-secondary">
            across {activeLossHoldings.length} holding{activeLossHoldings.length === 1 ? "" : "s"}
          </span>
        </div>

        <div className="flex flex-col gap-1">
          <span className="text-caption text-text-secondary">Estimated Tax Savings</span>
          <span className="font-mono text-xl font-bold text-gain">
            +₹{potentialTaxSavings.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
          </span>
          <span className="text-caption text-text-secondary">
            at {gainType === "stcg" ? "20% STCG" : "12.5% LTCG"} slab rate
          </span>
        </div>

        <div className="flex flex-col gap-1 justify-center">
          <span className="text-caption text-text-secondary">Tax Offset Efficiency</span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-sm font-semibold text-text-primary">
              ₹{(potentialTaxSavings / 1000).toFixed(1)}k Saved
            </span>
          </div>
          <span className="text-[11px] text-text-secondary">
            Can carry forward unadjusted losses for 8 FYs
          </span>
        </div>
      </div>

      {/* Loss-making holdings checklist */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs text-text-secondary">
          <span>Select holdings to include in tax-loss simulation:</span>
          <div className="flex gap-2">
            <button type="button" onClick={selectAll} className="text-accent hover:underline">
              Select All
            </button>
            <span>·</span>
            <button type="button" onClick={deselectAll} className="text-accent hover:underline">
              Deselect All
            </button>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-xs text-left">
            <thead className="bg-elevated/40 text-text-secondary border-b border-border/40">
              <tr>
                <th className="py-2 px-3">Include</th>
                <th className="py-2 px-3">Holding</th>
                <th className="py-2 px-3 text-right">Avg Cost</th>
                <th className="py-2 px-3 text-right">Current Price</th>
                <th className="py-2 px-3 text-right">Unrealized Loss</th>
                <th className="py-2 px-3 text-right">Tax Saved ({gainType.toUpperCase()})</th>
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
                    className="border-b border-border/30 last:border-b-0 hover:bg-elevated/20 transition-colors"
                  >
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleHolding(h.symbol)}
                        className="rounded border-border accent-accent h-3.5 w-3.5 cursor-pointer"
                      />
                    </td>
                    <td className="py-2.5 px-3 font-medium text-text-primary">
                      <span className="font-mono font-bold">{h.symbol}</span>
                      <span className="text-text-secondary ml-1.5 font-mono">
                        ({h.quantity} shares)
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-text-primary">
                      {h.avg_cost ? formatCurrency(h.avg_cost) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-text-primary">
                      {h.current_price ? formatCurrency(h.current_price) : "—"}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-loss">
                      -₹{loss.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                      <span className="text-[10px] ml-1 opacity-80">
                        ({formatPercent(h.unrealized_pnl_pct ?? 0)})
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-gain">
                      +₹{holdingTaxSaved.toLocaleString("en-IN", { maximumFractionDigits: 0 })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <div className="rounded-lg border border-border/40 bg-surface p-3 text-[11px] text-text-secondary leading-relaxed">
        <strong>SEBI & Tax Advisory Disclaimer:</strong> Tax-loss harvesting involves selling securities at a loss to offset capital gains tax. Under Indian tax laws, STCL can offset both STCG and LTCG, whereas LTCL can only offset LTCG. Re-purchasing the same security immediately may be subject to tax scrutiny. Consult your registered Chartered Accountant before executing tax trades.
      </div>
    </section>
  );
}
