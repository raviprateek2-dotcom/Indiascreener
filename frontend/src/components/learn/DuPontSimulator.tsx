"use client";

import { useMemo, useState } from "react";
import { formatPercent, formatRatio } from "@/lib/format";

export function DuPontSimulator() {
  const [netMargin, setNetMargin] = useState<number>(18.0);
  const [assetTurnover, setAssetTurnover] = useState<number>(1.2);
  const [leverage, setLeverage] = useState<number>(1.4);

  const roe = useMemo(() => {
    // ROE = Net Margin (%) * Asset Turnover (x) * Equity Multiplier (x)
    return (netMargin * assetTurnover * leverage);
  }, [netMargin, assetTurnover, leverage]);

  const roa = useMemo(() => {
    return netMargin * assetTurnover;
  }, [netMargin, assetTurnover]);

  const qualityScore = useMemo(() => {
    if (leverage > 3.0) return "High Leverage Drag (Gearing Risk)";
    if (netMargin >= 15.0 && leverage <= 1.8) return "High Quality / Moat-Driven";
    if (assetTurnover >= 2.0 && leverage <= 1.8) return "Efficiency-Driven (Asset-Light)";
    return "Balanced Operational Profile";
  }, [netMargin, assetTurnover, leverage]);

  const isLeverageHeavy = leverage > 2.5;

  return (
    <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label uppercase text-accent font-medium">
              Interactive Lab
            </span>
            <span className="text-label text-text-secondary">DuPont 3-Stage Formula</span>
          </div>
          <h3 className="font-display text-section-heading text-text-primary mt-1">
            DuPont ROE Decomposition Simulator
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-3 py-1 text-label font-medium ${
              isLeverageHeavy
                ? "bg-amber-500/10 text-amber-400 border border-amber-500/30"
                : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
            }`}
          >
            {qualityScore}
          </span>
        </div>
      </div>

      {/* Sliders Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Margin Slider */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="dupont-margin-slider" className="text-body font-medium text-text-primary">1. Net Margin (PAT / Sales)</label>
            <span className="text-body font-bold text-accent tabular-nums">{netMargin.toFixed(1)}%</span>
          </div>
          <p className="text-caption text-text-secondary">Measures pricing power & operating cost discipline.</p>
          <input
            id="dupont-margin-slider"
            type="range"
            min="1"
            max="40"
            step="0.5"
            value={netMargin}
            onChange={(e) => setNetMargin(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
          <div className="flex justify-between text-caption text-text-secondary tabular-nums">
            <span>1% (Low)</span>
            <span>40% (Ultra High)</span>
          </div>
        </div>

        {/* Asset Turnover Slider */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="dupont-turnover-slider" className="text-body font-medium text-text-primary">2. Asset Turnover (Sales / Assets)</label>
            <span className="text-body font-bold text-accent tabular-nums">{assetTurnover.toFixed(2)}x</span>
          </div>
          <p className="text-caption text-text-secondary">Measures how efficiently assets generate revenue.</p>
          <input
            id="dupont-turnover-slider"
            type="range"
            min="0.2"
            max="3.5"
            step="0.1"
            value={assetTurnover}
            onChange={(e) => setAssetTurnover(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
          <div className="flex justify-between text-caption text-text-secondary tabular-nums">
            <span>0.2x (Heavy)</span>
            <span>3.5x (Fast Rotation)</span>
          </div>
        </div>

        {/* Equity Multiplier / Leverage Slider */}
        <div className="flex flex-col gap-2 rounded-lg border border-border/60 bg-elevated/40 p-4">
          <div className="flex items-center justify-between">
            <label htmlFor="dupont-leverage-slider" className="text-body font-medium text-text-primary">3. Financial Leverage (Assets / Equity)</label>
            <span
              className={`text-body font-bold tabular-nums ${
                isLeverageHeavy ? "text-amber-400" : "text-accent"
              }`}
            >
              {leverage.toFixed(2)}x
            </span>
          </div>
          <p className="text-caption text-text-secondary">Measures debt gearing multiplier on equity.</p>
          <input
            id="dupont-leverage-slider"
            type="range"
            min="1.0"
            max="6.0"
            step="0.1"
            value={leverage}
            onChange={(e) => setLeverage(parseFloat(e.target.value))}
            className="accent-accent cursor-pointer mt-2"
          />
          <div className="flex justify-between text-caption text-text-secondary tabular-nums">
            <span>1.0x (Zero Debt)</span>
            <span>6.0x (Highly Geared)</span>
          </div>
        </div>
      </div>

      {/* Visual Balance & Output Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-elevated/80 rounded-xl p-5 border border-border/80">
        <div className="flex flex-col">
          <span className="text-label uppercase text-text-secondary">Return on Assets (ROA)</span>
          <span className="text-2xl font-bold text-text-primary tabular-nums mt-1">
            {formatPercent(roa)}
          </span>
          <span className="text-caption text-text-secondary mt-0.5">Net Margin &times; Asset Turnover</span>
        </div>

        <div className="flex flex-col">
          <span className="text-label uppercase text-text-secondary">Computed DuPont ROE</span>
          <span
            className={`text-3xl font-display font-bold tabular-nums mt-1 ${
              isLeverageHeavy ? "text-amber-400" : "text-emerald-400"
            }`}
          >
            {formatPercent(roe)}
          </span>
          <span className="text-caption text-text-secondary mt-0.5">
            ROA &times; Leverage Multiplier ({formatRatio(leverage, 2)}x)
          </span>
        </div>

        <div className="flex flex-col justify-center">
          <div className="w-full bg-base rounded-full h-3 overflow-hidden border border-border">
            <div
              className={`h-full transition-all duration-300 ${
                isLeverageHeavy ? "bg-amber-400" : "bg-emerald-400"
              }`}
              style={{ width: `${Math.min(100, (roe / 50) * 100)}%` }}
            />
          </div>
          <span className="text-caption text-text-secondary mt-2">
            {isLeverageHeavy
              ? "⚠️ Warning: Over 40% of ROE is generated by balance sheet debt rather than operating margins."
              : "✓ Healthy: ROE is driven primarily by core business profitability and capital turnover."}
          </span>
        </div>
      </div>
    </div>
  );
}
