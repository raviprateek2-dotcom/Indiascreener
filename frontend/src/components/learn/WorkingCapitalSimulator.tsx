"use client";

import { useMemo, useState } from "react";

export function WorkingCapitalSimulator() {
  const [dio, setDio] = useState<number>(35); // Days Inventory Outstanding
  const [dso, setDso] = useState<number>(15); // Days Sales Outstanding (Receivables)
  const [dpo, setDpo] = useState<number>(45); // Days Payable Outstanding

  const ccc = useMemo(() => {
    // Cash Conversion Cycle = DIO + DSO - DPO
    return dio + dso - dpo;
  }, [dio, dso, dpo]);

  const isNegativeCcc = ccc < 0;

  return (
    <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label uppercase text-accent font-medium">
              Interactive Lab
            </span>
            <span className="text-label text-text-secondary">Cash Flow & Liquidity</span>
          </div>
          <h3 className="font-display text-section-heading text-text-primary mt-1">
            Cash Conversion Cycle (CCC) Simulator
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-label font-medium border ${
              isNegativeCcc
                ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30"
                : "bg-amber-500/10 text-amber-400 border-amber-500/30"
            }`}
          >
            {isNegativeCcc ? "Negative CCC Advantage (Free Float)" : "Working Capital Drag"}
          </span>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* DIO */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="wc-dio-slider" className="text-body font-medium text-text-primary">1. Days Inventory (DIO)</label>
            <span className="text-body font-bold text-accent tabular-nums">{dio} Days</span>
          </div>
          <p className="text-caption text-text-secondary">How long raw materials & stock sit before selling.</p>
          <input
            id="wc-dio-slider"
            type="range"
            min="5"
            max="120"
            step="1"
            value={dio}
            onChange={(e) => setDio(parseInt(e.target.value, 10))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>

        {/* DSO */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="wc-dso-slider" className="text-body font-medium text-text-primary">2. Days Receivables (DSO)</label>
            <span className="text-body font-bold text-accent tabular-nums">{dso} Days</span>
          </div>
          <p className="text-caption text-text-secondary">How long customers take to pay cash after sales.</p>
          <input
            id="wc-dso-slider"
            type="range"
            min="1"
            max="90"
            step="1"
            value={dso}
            onChange={(e) => setDso(parseInt(e.target.value, 10))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>

        {/* DPO */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="wc-dpo-slider" className="text-body font-medium text-text-primary">3. Days Payables (DPO)</label>
            <span className="text-body font-bold text-accent tabular-nums">{dpo} Days</span>
          </div>
          <p className="text-caption text-text-secondary">How long the company holds supplier credit before paying.</p>
          <input
            id="wc-dpo-slider"
            type="range"
            min="5"
            max="120"
            step="1"
            value={dpo}
            onChange={(e) => setDpo(parseInt(e.target.value, 10))}
            className="accent-accent cursor-pointer mt-2"
          />
        </div>
      </div>

      {/* Visual Timeline & Explanation Card */}
      <div className="bg-elevated/80 rounded-xl p-5 border border-border/80 flex flex-col gap-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <span className="text-label uppercase text-text-secondary">Computed Cash Conversion Cycle (CCC)</span>
          <span
            className={`text-3xl font-display font-bold tabular-nums ${
              isNegativeCcc ? "text-emerald-400" : "text-amber-400"
            }`}
          >
            {ccc > 0 ? `+${ccc}` : ccc} Days
          </span>
        </div>

        {/* Timeline Bar */}
        <div className="flex w-full items-center gap-2 pt-2">
          <div className="flex-1 flex flex-col gap-1">
            <div className="flex justify-between text-caption text-text-secondary">
              <span>Operating Cycle: DIO ({dio}d) + DSO ({dso}d) = {dio + dso}d</span>
              <span>Financed by Suppliers: DPO ({dpo}d)</span>
            </div>
            <div className="w-full bg-base rounded-full h-3 overflow-hidden border border-border flex">
              <div className="bg-blue-500 h-full" style={{ width: `${Math.min(50, (dio / 150) * 100)}%` }} title="Inventory" />
              <div className="bg-amber-500 h-full" style={{ width: `${Math.min(30, (dso / 150) * 100)}%` }} title="Receivables" />
              <div className="bg-emerald-500 h-full" style={{ width: `${Math.min(40, (dpo / 150) * 100)}%` }} title="Payables" />
            </div>
          </div>
        </div>

        <p className="text-caption text-text-secondary leading-relaxed border-t border-border/40 pt-3">
          {isNegativeCcc
            ? `⚡ Negative Working Capital Advantage: The company collects cash from sales ${Math.abs(
                ccc,
              )} days before it has to pay its vendors. This provides a free cash float to fund store expansion without bank debt (e.g. Avenue Supermarts / DMart model).`
            : `⚠️ Working Capital Drag: The business must finance its operations for ${ccc} days using short-term bank credit or working capital loans before customer receivables are collected.`}
        </p>
      </div>
    </div>
  );
}
