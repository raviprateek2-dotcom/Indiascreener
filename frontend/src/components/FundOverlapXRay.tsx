"use client";

import { useMemo, useState } from "react";
import { formatPercent } from "@/lib/format";

interface FundHolding {
  symbol: string;
  name: string;
  weightA: number; // in %
  weightB: number; // in %
}

interface FundPreset {
  id: string;
  fundAName: string;
  fundBName: string;
  category: string;
  overlapPercent: number;
  commonCount: number;
  totalUniqueCount: number;
  holdings: FundHolding[];
}

const PRESET_OVERLAPS: FundPreset[] = [
  {
    id: "flexi-cap-duo",
    fundAName: "Parag Parikh Flexi Cap Fund",
    fundBName: "HDFC Flexi Cap Fund",
    category: "Flexi Cap",
    overlapPercent: 28.4,
    commonCount: 18,
    totalUniqueCount: 72,
    holdings: [
      { symbol: "HDFCBANK", name: "HDFC Bank Ltd", weightA: 7.8, weightB: 8.9 },
      { symbol: "ICICIBANK", name: "ICICI Bank Ltd", weightA: 5.4, weightB: 7.2 },
      { symbol: "ITC", name: "ITC Ltd", weightA: 6.2, weightB: 4.1 },
      { symbol: "INFY", name: "Infosys Ltd", weightA: 4.1, weightB: 5.8 },
      { symbol: "BAJFINANCE", name: "Bajaj Finance", weightA: 4.8, weightB: 2.3 },
      { symbol: "HCLTECH", name: "HCL Technologies", weightA: 3.9, weightB: 3.1 },
    ],
  },
  {
    id: "small-cap-duo",
    fundAName: "Nippon India Small Cap Fund",
    fundBName: "Quant Small Cap Fund",
    category: "Small Cap",
    overlapPercent: 14.2,
    commonCount: 12,
    totalUniqueCount: 184,
    holdings: [
      { symbol: "BSE", name: "BSE Ltd", weightA: 2.8, weightB: 3.4 },
      { symbol: "APARINDS", name: "Apar Industries", weightA: 2.1, weightB: 2.8 },
      { symbol: "KPRMILL", name: "K.P.R. Mill", weightA: 1.9, weightB: 1.4 },
      { symbol: "CYIENT", name: "Cyient Ltd", weightA: 1.5, weightB: 2.1 },
    ],
  },
  {
    id: "large-mid-duo",
    fundAName: "Mirae Asset Large & Midcap Fund",
    fundBName: "Motilal Oswal Large & Midcap Fund",
    category: "Large & Mid Cap",
    overlapPercent: 36.8,
    commonCount: 26,
    totalUniqueCount: 68,
    holdings: [
      { symbol: "RELIANCE", name: "Reliance Industries", weightA: 6.5, weightB: 7.1 },
      { symbol: "TRENT", name: "Trent Ltd", weightA: 3.8, weightB: 4.9 },
      { symbol: "BHARTIARTL", name: "Bharti Airtel", weightA: 4.2, weightB: 5.2 },
      { symbol: "L&T", name: "Larsen & Toubro", weightA: 3.5, weightB: 4.1 },
      { symbol: "TATAMOTORS", name: "Tata Motors", weightA: 3.1, weightB: 3.6 },
    ],
  },
];

export function FundOverlapXRay() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESET_OVERLAPS[0].id);

  const currentPreset = useMemo(() => {
    return PRESET_OVERLAPS.find((p) => p.id === selectedPresetId) ?? PRESET_OVERLAPS[0];
  }, [selectedPresetId]);

  const overlapVerdict = useMemo(() => {
    if (currentPreset.overlapPercent <= 20) {
      return {
        label: "Low Overlap (<20%)",
        badgeColor: "text-emerald-500 bg-emerald-500/10 border-emerald-500/30",
        advice: "Excellent diversification! These two funds hold distinct equity baskets with minimal concentration risk.",
      };
    }
    if (currentPreset.overlapPercent <= 40) {
      return {
        label: "Moderate Overlap (20–40%)",
        badgeColor: "text-amber-500 bg-amber-500/10 border-amber-500/30",
        advice: "Healthy overlap. Some large-cap commonality, but distinctive mid/small-cap allocations maintain diversification benefits.",
      };
    }
    return {
      label: "High Overlap (>40%)",
      badgeColor: "text-rose-500 bg-rose-500/10 border-rose-500/30",
      advice: "High duplication! You are paying double expense ratios for largely the same underlying stock portfolio.",
    };
  }, [currentPreset]);

  return (
    <section className="flex flex-col gap-5 rounded-xl border border-border bg-surface p-5 shadow-sm" aria-labelledby="fund-overlap-heading">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
        <div className="flex items-center gap-2">
          <span className="font-display text-base font-semibold text-text-primary" id="fund-overlap-heading">
            🔬 Mutual Fund Portfolio Overlap X-Ray
          </span>
          <span className="rounded bg-accent/10 px-2 py-0.5 text-xs text-accent font-mono">
            Holding Overlap Analyzer
          </span>
        </div>

        {/* Preset Selector */}
        <div className="flex flex-wrap gap-1.5">
          {PRESET_OVERLAPS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedPresetId(preset.id)}
              className={`rounded-lg px-3 py-1 text-xs font-medium transition-all press-scale ${
                selectedPresetId === preset.id
                  ? "bg-accent text-accent-contrast shadow-sm"
                  : "bg-elevated/40 border border-border text-text-secondary hover:text-text-primary"
              }`}
            >
              {preset.category} Pair
            </button>
          ))}
        </div>
      </div>

      {/* Funds Comparison Header & Overlap Progress Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-elevated/30 p-4 rounded-xl border border-border/50">
        <div className="md:col-span-4 flex flex-col gap-1">
          <span className="text-caption text-text-secondary uppercase">Fund A</span>
          <h4 className="font-display text-sm font-bold text-text-primary">
            {currentPreset.fundAName}
          </h4>
        </div>

        <div className="md:col-span-4 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-2xl font-black text-text-primary">
            {currentPreset.overlapPercent.toFixed(1)}%
          </span>
          <span className="text-caption text-text-secondary">Portfolio Overlap</span>
          <div className="w-full bg-border/60 h-2 rounded-full mt-2 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                currentPreset.overlapPercent <= 20
                  ? "bg-emerald-500"
                  : currentPreset.overlapPercent <= 40
                  ? "bg-amber-500"
                  : "bg-rose-500"
              }`}
              style={{ width: `${currentPreset.overlapPercent}%` }}
            />
          </div>
          <span className={`mt-2 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${overlapVerdict.badgeColor}`}>
            {overlapVerdict.label}
          </span>
        </div>

        <div className="md:col-span-4 flex flex-col gap-1 text-right">
          <span className="text-caption text-text-secondary uppercase">Fund B</span>
          <h4 className="font-display text-sm font-bold text-text-primary">
            {currentPreset.fundBName}
          </h4>
        </div>
      </div>

      <div className="text-xs text-text-secondary bg-surface p-3 rounded-lg border border-border/40 leading-relaxed">
        <strong>Takeaway:</strong> {overlapVerdict.advice} ({currentPreset.commonCount} common stocks out of {currentPreset.totalUniqueCount} unique holdings).
      </div>

      {/* Top Overlapping Stocks Table */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-bold text-text-primary">Top Common Stock Holdings:</span>
        <div className="overflow-x-auto rounded-lg border border-border/60">
          <table className="w-full text-xs text-left">
            <thead className="bg-elevated/40 text-text-secondary border-b border-border/40">
              <tr>
                <th className="py-2 px-3">Stock</th>
                <th className="py-2 px-3 text-right">Weight in Fund A</th>
                <th className="py-2 px-3 text-right">Weight in Fund B</th>
                <th className="py-2 px-3 text-right">Common Overlap Weight</th>
              </tr>
            </thead>
            <tbody>
              {currentPreset.holdings.map((h) => {
                const commonWeight = Math.min(h.weightA, h.weightB);
                return (
                  <tr key={h.symbol} className="border-b border-border/30 last:border-b-0 hover:bg-elevated/20 transition-colors">
                    <td className="py-2 px-3 font-medium text-text-primary">
                      <span className="font-mono font-bold">{h.symbol}</span>
                      <span className="text-text-secondary ml-1.5">({h.name})</span>
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-text-primary">
                      {formatPercent(h.weightA)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-text-primary">
                      {formatPercent(h.weightB)}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-bold text-accent">
                      {formatPercent(commonWeight)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
