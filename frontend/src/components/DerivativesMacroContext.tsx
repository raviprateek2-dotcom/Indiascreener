"use client";

import { useState } from "react";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";

export interface StrikeOiData {
  strike: number;
  callOiLakhs: number;
  putOiLakhs: number;
  callChangePct: number;
  putChangePct: number;
}

export interface DerivativesMacroData {
  isFoEligible: boolean;
  spotPrice: number;
  futuresPrice: number;
  futuresBasis: number;
  pcrVolume: number;
  pcrOi: number;
  maxPainStrike: number;
  distanceToMaxPainPct: number;
  oiBuildUpType: "Long Build-Up" | "Short Build-Up" | "Short Covering" | "Long Unwinding" | "Neutral";
  totalFuturesOiLakhs: number;
  futuresOiChangePct: number;
  rolloverPct: number;
  rollover3mAvgPct: number;
  lotSize: number;
  expiryDate: string;
  strikes: StrikeOiData[];
}

interface DerivativesMacroContextProps {
  symbol: string;
  companyName: string;
  data?: DerivativesMacroData;
  className?: string;
}

const DEFAULT_MOCK_FO_DATA: DerivativesMacroData = {
  isFoEligible: true,
  spotPrice: 1450.0,
  futuresPrice: 1456.5,
  futuresBasis: 6.5,
  pcrVolume: 0.92,
  pcrOi: 1.18,
  maxPainStrike: 1460,
  distanceToMaxPainPct: 0.69,
  oiBuildUpType: "Long Build-Up",
  totalFuturesOiLakhs: 245.8,
  futuresOiChangePct: 4.8,
  rolloverPct: 78.4,
  rollover3mAvgPct: 74.2,
  lotSize: 400,
  expiryDate: "2026-09-24",
  strikes: [
    { strike: 1380, callOiLakhs: 4.2, putOiLakhs: 28.5, callChangePct: -12.0, putChangePct: 15.4 },
    { strike: 1400, callOiLakhs: 8.5, putOiLakhs: 42.1, callChangePct: -8.5, putChangePct: 22.0 },
    { strike: 1420, callOiLakhs: 14.8, putOiLakhs: 38.6, callChangePct: -5.0, putChangePct: 18.2 },
    { strike: 1440, callOiLakhs: 22.4, putOiLakhs: 31.0, callChangePct: 2.1, putChangePct: 8.5 },
    { strike: 1460, callOiLakhs: 38.2, putOiLakhs: 26.4, callChangePct: 14.5, putChangePct: -4.0 },
    { strike: 1480, callOiLakhs: 44.6, putOiLakhs: 16.2, callChangePct: 24.0, putChangePct: -10.5 },
    { strike: 1500, callOiLakhs: 58.0, putOiLakhs: 8.4, callChangePct: 35.2, putChangePct: -18.0 },
    { strike: 1520, callOiLakhs: 32.5, putOiLakhs: 3.2, callChangePct: 18.0, putChangePct: -22.4 },
  ],
};

export function DerivativesMacroContext({
  symbol,
  companyName,
  data = DEFAULT_MOCK_FO_DATA,
  className = "",
}: DerivativesMacroContextProps) {
  const [selectedExpiry] = useState<string>(data.expiryDate);

  if (!data.isFoEligible) {
    return (
      <div
        className={`rounded-xl border border-border bg-surface p-5 text-center ${className}`}
      >
        <h4 className="font-display text-card-heading text-text-primary">
          Derivatives & Open Interest Context
        </h4>
        <p className="mt-2 text-body text-text-secondary">
          {symbol} ({companyName}) is currently not part of the NSE F&O (Futures & Options) eligible segment.
        </p>
      </div>
    );
  }

  const buildUpColor =
    data.oiBuildUpType === "Long Build-Up" || data.oiBuildUpType === "Short Covering"
      ? "text-gain border-gain/30 bg-gain/10"
      : data.oiBuildUpType === "Short Build-Up" || data.oiBuildUpType === "Long Unwinding"
        ? "text-loss border-loss/30 bg-loss/10"
        : "text-text-secondary border-border bg-surface";

  const pcrSentiment =
    data.pcrOi > 1.2
      ? "Bullish (Put Writing Exceeds Calls)"
      : data.pcrOi < 0.8
        ? "Bearish (Call Resistance Heavy)"
        : "Neutral Equilibrium";

  const maxCallOi = Math.max(...data.strikes.map((s) => s.callOiLakhs), 1);
  const maxPutOi = Math.max(...data.strikes.map((s) => s.putOiLakhs), 1);
  const chartMaxOi = Math.max(maxCallOi, maxPutOi);

  return (
    <section
      aria-labelledby="derivatives-macro-heading"
      className={`flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 ${className}`}
    >
      {/* Header & Badges */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h3
              id="derivatives-macro-heading"
              className="font-display text-card-heading text-text-primary"
            >
              F&O Open Interest & Institutional Derivatives Sentiment
            </h3>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-caption font-semibold ${buildUpColor}`}
            >
              {data.oiBuildUpType}
            </span>
          </div>
          <p className="mt-1 text-caption text-text-secondary">
            Quantitative open interest build-up, Put-Call Ratio (PCR), and Max Pain analysis for expiry {selectedExpiry}.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded border border-border bg-elevated/40 px-2.5 py-1 text-caption font-medium text-text-secondary">
            Lot Size: {data.lotSize}
          </span>
          <span className="rounded border border-accent/30 bg-accent/10 px-2.5 py-1 text-caption font-semibold text-accent">
            NSE F&O Active
          </span>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Put-Call Ratio (PCR) */}
        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            PCR (Open Interest)
          </span>
          <div className="mt-1 font-display text-subheading font-bold text-text-primary">
            {formatRatio(data.pcrOi, 2)}
          </div>
          <span className="text-micro font-medium text-accent">
            {pcrSentiment}
          </span>
        </div>

        {/* Max Pain Strike */}
        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Max Pain Strike
          </span>
          <div className="mt-1 flex items-baseline gap-1.5 font-display text-subheading font-bold text-text-primary">
            <span>₹{data.maxPainStrike}</span>
            <span className="text-caption font-normal text-text-secondary">
              ({data.distanceToMaxPainPct >= 0 ? "+" : ""}
              {formatPercent(data.distanceToMaxPainPct)} away)
            </span>
          </div>
          <span className="text-micro text-text-secondary">
            Spot: {formatCurrency(data.spotPrice)}
          </span>
        </div>

        {/* Futures Basis & Premium */}
        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Futures Basis (Premium)
          </span>
          <div className="mt-1 flex items-baseline gap-1.5 font-display text-subheading font-bold text-gain">
            <span>+{formatCurrency(data.futuresBasis)}</span>
            <span className="text-caption font-normal text-text-secondary">
              (+{formatPercent((data.futuresBasis / data.spotPrice) * 100)})
            </span>
          </div>
          <span className="text-micro text-text-secondary">
            Fut: {formatCurrency(data.futuresPrice)}
          </span>
        </div>

        {/* Rollover % */}
        <div className="rounded-lg border border-border bg-elevated/20 p-3.5">
          <span className="text-caption font-medium text-text-secondary">
            Futures Rollover %
          </span>
          <div className="mt-1 flex items-baseline gap-1.5 font-display text-subheading font-bold text-text-primary">
            <span>{formatPercent(data.rolloverPct)}</span>
            <span className="text-caption font-normal text-text-secondary">
              (Avg: {formatPercent(data.rollover3mAvgPct)})
            </span>
          </div>
          <span className="text-micro text-gain font-medium">
            +{formatPercent(data.rolloverPct - data.rollover3mAvgPct)} vs 3M Average
          </span>
        </div>
      </div>

      {/* Interactive Open Interest Strike Distribution Studio */}
      <div className="flex flex-col gap-3 rounded-lg border border-border bg-elevated/10 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="font-display text-body font-bold text-text-primary">
            Strike-Wise Call vs Put Open Interest Distribution
          </h4>
          <div className="flex items-center gap-4 text-caption">
            <div className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded bg-gain" />
              <span>Put OI (Support / Writing)</span>
            </div>
            <div className="flex items-center gap-1.5 font-medium">
              <span className="h-3 w-3 rounded bg-loss" />
              <span>Call OI (Resistance / Supply)</span>
            </div>
          </div>
        </div>

        {/* Bar Chart Visualizer */}
        <div className="flex flex-col gap-2 pt-2">
          {data.strikes.map((s) => {
            const isSpotNear = Math.abs(s.strike - data.spotPrice) <= 20;
            const isMaxPain = s.strike === data.maxPainStrike;
            const putWidthPct = (s.putOiLakhs / chartMaxOi) * 100;
            const callWidthPct = (s.callOiLakhs / chartMaxOi) * 100;

            return (
              <div
                key={s.strike}
                className={`flex items-center gap-2 rounded px-2 py-1 transition-colors ${
                  isSpotNear
                    ? "border border-accent/30 bg-accent/5"
                    : isMaxPain
                      ? "bg-elevated/40"
                      : "hover:bg-elevated/20"
                }`}
              >
                {/* Put OI Bar (Right Aligned to Strike Center) */}
                <div className="flex flex-1 items-center justify-end gap-2">
                  <span className="text-micro font-mono text-text-secondary">
                    {formatRatio(s.putOiLakhs, 1)}L
                  </span>
                  <div className="h-4 w-32 sm:w-48 bg-surface rounded-l overflow-hidden flex justify-end">
                    <div
                      className="h-full bg-gain rounded-l transition-all"
                      style={{ width: `${putWidthPct}%` }}
                    />
                  </div>
                </div>

                {/* Strike Label in Center */}
                <div className="w-20 text-center">
                  <span
                    className={`font-mono text-caption font-bold ${
                      isSpotNear
                        ? "rounded bg-accent px-1.5 py-0.5 text-accent-contrast"
                        : isMaxPain
                          ? "rounded bg-elevated px-1 text-text-primary"
                          : "text-text-primary"
                    }`}
                  >
                    ₹{s.strike}
                  </span>
                </div>

                {/* Call OI Bar (Left Aligned from Strike Center) */}
                <div className="flex flex-1 items-center justify-start gap-2">
                  <div className="h-4 w-32 sm:w-48 bg-surface rounded-r overflow-hidden flex justify-start">
                    <div
                      className="h-full bg-loss rounded-r transition-all"
                      style={{ width: `${callWidthPct}%` }}
                    />
                  </div>
                  <span className="text-micro font-mono text-text-secondary">
                    {formatRatio(s.callOiLakhs, 1)}L
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SEBI Compliance Notice */}
      <div className="rounded-lg border border-border bg-elevated/20 p-3 text-caption text-text-secondary">
        <p>
          <strong className="text-text-primary">SEBI Compliance Notice:</strong> Open Interest and Put-Call Ratio metrics are mathematical representations of exchange trading volumes for informational and research purposes only. TheScreener.in does not provide derivative tips or options trading recommendations.
        </p>
      </div>
    </section>
  );
}
