"use client";

import { useMemo, useState } from "react";

interface MarketRegimeGaugeProps {
  vix?: number;
  advances?: number;
  declines?: number;
  fiiNetCr?: number;
  new52WHighs?: number;
  new52WLows?: number;
}

export function MarketRegimeGauge({
  vix = 13.4,
  advances = 142,
  declines = 108,
  fiiNetCr = 1240,
  new52WHighs = 34,
  new52WLows = 6,
}: MarketRegimeGaugeProps) {
  const [showFormula, setShowFormula] = useState(false);

  // Mathematical Multi-Factor Fear & Greed Index (0-100)
  const regimeScore = useMemo(() => {
    // 1. VIX Component: Low VIX (<13) = Greed (100), High VIX (>28) = Fear (0)
    const vixNormalized = Math.min(100, Math.max(0, 100 - ((vix - 10) / 20) * 100));

    // 2. Advance / Decline Breadth Component
    const totalAD = advances + declines;
    const adNormalized = totalAD > 0 ? (advances / totalAD) * 100 : 50;

    // 3. FII Net Institutional Flow Component (-3000 Cr = 0, +3000 Cr = 100)
    const fiiNormalized = Math.min(100, Math.max(0, ((fiiNetCr + 3000) / 6000) * 100));

    // 4. 52-Week Highs vs Lows Component
    const totalHighsLows = new52WHighs + new52WLows;
    const highsNormalized = totalHighsLows > 0 ? (new52WHighs / totalHighsLows) * 100 : 50;

    // Weighted Score: 30% VIX + 25% A/D + 25% FII + 20% 52W Highs
    const score = Math.round(
      0.3 * vixNormalized + 0.25 * adNormalized + 0.25 * fiiNormalized + 0.2 * highsNormalized,
    );
    return Math.min(100, Math.max(0, score));
  }, [vix, advances, declines, fiiNetCr, new52WHighs, new52WLows]);

  const { regimeLabel, regimeColor, regimeDescription } = useMemo(() => {
    if (regimeScore >= 75) {
      return {
        regimeLabel: "Extreme Greed / Euphoric",
        regimeColor: "text-gain font-bold",
        regimeDescription: "Broad market euphoria with heavy institutional inflows and low implied volatility.",
      };
    }
    if (regimeScore >= 55) {
      return {
        regimeLabel: "Moderate Greed / Expansion",
        regimeColor: "text-gain",
        regimeDescription: "Constructive market breadth with positive institutional accumulation and healthy risk appetite.",
      };
    }
    if (regimeScore >= 45) {
      return {
        regimeLabel: "Neutral / Rangebound",
        regimeColor: "text-warning",
        regimeDescription: "Equilibrium between bulls and bears. Sector rotation dominates broad index direction.",
      };
    }
    if (regimeScore >= 25) {
      return {
        regimeLabel: "Fear / Risk-Off",
        regimeColor: "text-warning font-medium",
        regimeDescription: "Elevated hedging demand, defensive positioning, and institutional distribution.",
      };
    }
    return {
      regimeLabel: "Extreme Fear / Capitulation",
      regimeColor: "text-loss font-bold",
      regimeDescription: "Spiking volatility and heavy market breadth deterioration. Historically favorable for value accumulation.",
    };
  }, [regimeScore]);

  // Semi-circle needle angle: 0 score = -90 deg, 50 = 0 deg, 100 = +90 deg
  const needleAngle = -90 + (regimeScore / 100) * 180;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <svg className="w-4 h-4 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
          </svg>
          <h3 className="text-base font-semibold text-text-primary">Market Regime & Sentiment Dial</h3>
        </div>
        <button
          type="button"
          onClick={() => setShowFormula(!showFormula)}
          className="text-xs text-accent hover:underline press-scale"
        >
          {showFormula ? "Hide Formula" : "How it's calculated"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        {/* Speedometer Gauge Visual */}
        <div className="md:col-span-5 flex flex-col items-center justify-center relative pt-2">
          <svg viewBox="0 0 200 115" className="w-48 sm:w-56 overflow-visible">
            <defs>
              <linearGradient id="regimeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgb(var(--color-loss))" />
                <stop offset="25%" stopColor="rgb(var(--color-warning))" />
                <stop offset="50%" stopColor="rgb(var(--color-warning))" />
                <stop offset="75%" stopColor="rgb(var(--color-gain))" />
                <stop offset="100%" stopColor="rgb(var(--color-gain))" />
              </linearGradient>
            </defs>

            {/* Arc Track */}
            <path
              d="M 20 100 A 80 80 0 0 1 180 100"
              fill="none"
              stroke="url(#regimeGradient)"
              strokeWidth="16"
              strokeLinecap="round"
            />

            {/* Needle Pivot Center */}
            <circle cx="100" cy="100" r="7" className="fill-text-primary" />

            {/* Needle */}
            <g transform={`rotate(${needleAngle}, 100, 100)`} className="transition-transform duration-700 ease-out">
              <line x1="100" y1="100" x2="100" y2="30" stroke="currentColor" strokeWidth="3" className="stroke-text-primary" />
              <polygon points="100,22 96,32 104,32" className="fill-text-primary" />
            </g>
          </svg>

          {/* Score Badge */}
          <div className="text-center mt-[-10px]">
            <div className="font-mono text-3xl font-black text-text-primary tracking-tight">
              {regimeScore}
              <span className="text-sm font-normal text-text-secondary">/100</span>
            </div>
            <div className={`text-sm font-bold ${regimeColor}`}>{regimeLabel}</div>
          </div>
        </div>

        {/* 4 Underlying Factors Breakdown */}
        <div className="md:col-span-7 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-lg border border-border/50 bg-elevated/40 p-2.5 flex flex-col gap-1">
            <div className="flex justify-between text-text-secondary">
              <span>India VIX (30%)</span>
              <span className="font-mono">{vix.toFixed(1)}</span>
            </div>
            <div className="font-medium text-text-primary">
              {vix < 15 ? "🟢 Low Risk / Complacent" : vix < 22 ? "🟡 Normal Range" : "🔴 Elevated Fear"}
            </div>
          </div>

          <div className="rounded-lg border border-border/50 bg-elevated/40 p-2.5 flex flex-col gap-1">
            <div className="flex justify-between text-text-secondary">
              <span>Market Breadth (25%)</span>
              <span className="font-mono">{advances}A / {declines}D</span>
            </div>
            <div className="font-medium text-text-primary">
              {advances > declines ? "🟢 Positive Breadth" : "🔴 Negative Breadth"}
            </div>
          </div>

          <div className="rounded-lg border border-border/50 bg-elevated/40 p-2.5 flex flex-col gap-1">
            <div className="flex justify-between text-text-secondary">
              <span>FII Net Flow (25%)</span>
              <span className={`font-mono font-bold ${fiiNetCr >= 0 ? "text-gain" : "text-loss"}`}>
                {fiiNetCr >= 0 ? `+₹${fiiNetCr.toLocaleString("en-IN")} Cr` : `-₹${Math.abs(fiiNetCr).toLocaleString("en-IN")} Cr`}
              </span>
            </div>
            <div className="font-medium text-text-primary">
              {fiiNetCr >= 0 ? "🟢 Net Institutional Buyers" : "🔴 Net Institutional Sellers"}
            </div>
          </div>

          <div className="rounded-lg border border-border/50 bg-elevated/40 p-2.5 flex flex-col gap-1">
            <div className="flex justify-between text-text-secondary">
              <span>52W Highs/Lows (20%)</span>
              <span className="font-mono">{new52WHighs}H / {new52WLows}L</span>
            </div>
            <div className="font-medium text-text-primary">
              {new52WHighs > new52WLows ? "🟢 Expansion Leadership" : "🔴 New Breakdown Lows"}
            </div>
          </div>

          <div className="col-span-2 text-caption text-text-secondary italic pt-1">
            {regimeDescription}
          </div>
        </div>
      </div>

      {showFormula && (
        <div className="mt-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-xs text-text-primary leading-relaxed animate-fade-in font-mono">
          <div className="font-bold text-accent mb-1">Mathematical Formulation:</div>
          <div>MRI = 0.30 &times; VIX_Score + 0.25 &times; (Advances / Total) + 0.25 &times; FII_Score + 0.20 &times; (Highs / Total)</div>
        </div>
      )}
    </div>
  );
}
