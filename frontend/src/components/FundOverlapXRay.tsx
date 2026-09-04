"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { formatPercent } from "@/lib/format";
import { createStockSlug } from "@/lib/slugify";

interface FundHolding {
  symbol: string;
  name: string;
  weightA: number; // in %
  weightB: number; // in %
}

interface CapAllocation {
  largeCap: number; // %
  midCap: number; // %
  smallCap: number; // %
  cashDebt: number; // %
}

interface FundPreset {
  id: string;
  fundAName: string;
  fundBName: string;
  category: string;
  overlapPercent: number;
  commonCount: number;
  totalUniqueCount: number;
  allocA: CapAllocation;
  allocB: CapAllocation;
  holdings: FundHolding[];
}

export const PRESET_OVERLAPS: FundPreset[] = [
  {
    id: "flexi-cap-duo",
    fundAName: "Parag Parikh Flexi Cap Fund",
    fundBName: "HDFC Flexi Cap Fund",
    category: "Flexi Cap",
    overlapPercent: 28.4,
    commonCount: 18,
    totalUniqueCount: 72,
    allocA: { largeCap: 68.5, midCap: 6.2, smallCap: 4.8, cashDebt: 20.5 },
    allocB: { largeCap: 74.2, midCap: 16.8, smallCap: 5.5, cashDebt: 3.5 },
    holdings: [
      { symbol: "HDFCBANK", name: "HDFC Bank Ltd", weightA: 7.8, weightB: 8.9 },
      { symbol: "ICICIBANK", name: "ICICI Bank Ltd", weightA: 5.4, weightB: 7.2 },
      { symbol: "ITC", name: "ITC Ltd", weightA: 6.2, weightB: 4.1 },
      { symbol: "INFY", name: "Infosys Ltd", weightA: 4.1, weightB: 5.8 },
      { symbol: "BAJFINANCE", name: "Bajaj Finance Ltd", weightA: 4.8, weightB: 2.3 },
      { symbol: "HCLTECH", name: "HCL Technologies Ltd", weightA: 3.9, weightB: 3.1 },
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
    allocA: { largeCap: 12.0, midCap: 14.5, smallCap: 68.5, cashDebt: 5.0 },
    allocB: { largeCap: 18.2, midCap: 16.1, smallCap: 60.2, cashDebt: 5.5 },
    holdings: [
      { symbol: "BSE", name: "BSE Ltd", weightA: 2.8, weightB: 3.4 },
      { symbol: "APARINDS", name: "Apar Industries Ltd", weightA: 2.1, weightB: 2.8 },
      { symbol: "KPRMILL", name: "K.P.R. Mill Ltd", weightA: 1.9, weightB: 1.4 },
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
    allocA: { largeCap: 52.0, midCap: 41.5, smallCap: 4.5, cashDebt: 2.0 },
    allocB: { largeCap: 48.5, midCap: 44.0, smallCap: 5.0, cashDebt: 2.5 },
    holdings: [
      { symbol: "RELIANCE", name: "Reliance Industries Ltd", weightA: 6.5, weightB: 7.1 },
      { symbol: "TRENT", name: "Trent Ltd", weightA: 3.8, weightB: 4.9 },
      { symbol: "BHARTIARTL", name: "Bharti Airtel Ltd", weightA: 4.2, weightB: 5.2 },
      { symbol: "LT", name: "Larsen & Toubro Ltd", weightA: 3.5, weightB: 4.1 },
      { symbol: "TATAMOTORS", name: "Tata Motors Ltd", weightA: 3.1, weightB: 3.6 },
    ],
  },
  {
    id: "index-duo",
    fundAName: "UTI Nifty 50 Index Fund",
    fundBName: "HDFC Nifty 50 Index Fund",
    category: "Index",
    overlapPercent: 98.5,
    commonCount: 50,
    totalUniqueCount: 50,
    allocA: { largeCap: 99.8, midCap: 0.0, smallCap: 0.0, cashDebt: 0.2 },
    allocB: { largeCap: 99.6, midCap: 0.0, smallCap: 0.0, cashDebt: 0.4 },
    holdings: [
      { symbol: "HDFCBANK", name: "HDFC Bank Ltd", weightA: 11.2, weightB: 11.2 },
      { symbol: "RELIANCE", name: "Reliance Industries Ltd", weightA: 9.8, weightB: 9.8 },
      { symbol: "ICICIBANK", name: "ICICI Bank Ltd", weightA: 7.9, weightB: 7.9 },
      { symbol: "INFY", name: "Infosys Ltd", weightA: 5.6, weightB: 5.6 },
      { symbol: "TCS", name: "Tata Consultancy Services Ltd", weightA: 4.2, weightB: 4.2 },
    ],
  },
  {
    id: "elss-duo",
    fundAName: "Mirae Asset ELSS Tax Saver Fund",
    fundBName: "DSP ELSS Tax Saver Fund",
    category: "ELSS Tax Saver",
    overlapPercent: 32.5,
    commonCount: 22,
    totalUniqueCount: 78,
    allocA: { largeCap: 66.0, midCap: 25.5, smallCap: 6.5, cashDebt: 2.0 },
    allocB: { largeCap: 62.5, midCap: 28.0, smallCap: 7.0, cashDebt: 2.5 },
    holdings: [
      { symbol: "ICICIBANK", name: "ICICI Bank Ltd", weightA: 6.8, weightB: 6.2 },
      { symbol: "HDFCBANK", name: "HDFC Bank Ltd", weightA: 7.1, weightB: 5.9 },
      { symbol: "AXISBANK", name: "Axis Bank Ltd", weightA: 4.5, weightB: 4.8 },
      { symbol: "SBIN", name: "State Bank of India", weightA: 3.8, weightB: 3.5 },
    ],
  },
  {
    id: "hybrid-duo",
    fundAName: "ICICI Prudential Equity & Debt Fund",
    fundBName: "SBI Equity Hybrid Fund",
    category: "Aggressive Hybrid",
    overlapPercent: 26.2,
    commonCount: 20,
    totalUniqueCount: 88,
    allocA: { largeCap: 52.0, midCap: 15.0, smallCap: 5.0, cashDebt: 28.0 },
    allocB: { largeCap: 56.5, midCap: 14.5, smallCap: 4.0, cashDebt: 25.0 },
    holdings: [
      { symbol: "ICICIBANK", name: "ICICI Bank Ltd", weightA: 7.2, weightB: 6.5 },
      { symbol: "RELIANCE", name: "Reliance Industries Ltd", weightA: 5.8, weightB: 6.1 },
      { symbol: "INFY", name: "Infosys Ltd", weightA: 4.2, weightB: 4.8 },
      { symbol: "BHARTIARTL", name: "Bharti Airtel Ltd", weightA: 3.9, weightB: 3.5 },
    ],
  },
];

function OverlapVennDiagram({
  commonCount,
}: {
  commonCount: number;
}) {
  return (
    <div className="relative flex flex-col items-center select-none py-1" aria-hidden="true">
      <svg viewBox="0 0 200 90" className="w-44 sm:w-52 h-16 sm:h-20 overflow-visible">
        <defs>
          <radialGradient id="vennOverlapGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgb(var(--color-accent))" stopOpacity="0.45" />
            <stop offset="100%" stopColor="rgb(var(--color-accent))" stopOpacity="0.05" />
          </radialGradient>
        </defs>

        {/* Left Circle A */}
        <circle
          cx="72"
          cy="45"
          r="36"
          className="fill-accent/10 stroke-accent/40"
          strokeWidth="1.5"
        />

        {/* Right Circle B */}
        <circle
          cx="128"
          cy="45"
          r="36"
          className="fill-accent/10 stroke-accent/40"
          strokeWidth="1.5"
        />

        {/* Central Overlap Lens Highlight */}
        <path
          d="M 100 15 A 36 36 0 0 1 100 75 A 36 36 0 0 1 100 15 Z"
          fill="url(#vennOverlapGlow)"
          stroke="rgb(var(--color-accent))"
          strokeWidth="1.5"
          opacity="0.9"
        />

        {/* Text Inside Circles */}
        <text x="52" y="48" textAnchor="middle" className="fill-text-secondary text-[9px] font-mono">
          Fund A
        </text>
        <text x="148" y="48" textAnchor="middle" className="fill-text-secondary text-[9px] font-mono">
          Fund B
        </text>
        <text x="100" y="43" textAnchor="middle" className="fill-text-primary font-mono text-[10px] font-black">
          {commonCount}
        </text>
        <text x="100" y="53" textAnchor="middle" className="fill-accent text-[7px] font-mono font-bold uppercase">
          Common
        </text>
      </svg>
    </div>
  );
}

export function FundOverlapXRay() {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(PRESET_OVERLAPS[0].id);

  const currentPreset = useMemo(() => {
    return PRESET_OVERLAPS.find((p) => p.id === selectedPresetId) ?? PRESET_OVERLAPS[0];
  }, [selectedPresetId]);

  const overlapVerdict = useMemo(() => {
    if (currentPreset.overlapPercent <= 20) {
      return {
        label: "Low Overlap (<20%)",
        badgeColor: "text-gain bg-gain/10 border-gain/30",
        advice: "Excellent diversification! These two funds hold distinct equity baskets with minimal concentration risk.",
      };
    }
    if (currentPreset.overlapPercent <= 40) {
      return {
        label: "Moderate Overlap (20–40%)",
        badgeColor: "text-accent bg-accent/10 border-accent/30",
        advice: "Healthy overlap. Some large-cap commonality, but distinctive mid/small-cap allocations maintain diversification benefits.",
      };
    }
    return {
      label: "High Overlap (>40%)",
      badgeColor: "text-loss bg-loss/10 border-loss/30",
      advice: "High duplication! You are paying double expense ratios for largely the same underlying stock portfolio.",
    };
  }, [currentPreset]);

  const handleExportCsv = () => {
    const headers = ["Stock_Symbol", "Stock_Name", `Weight_in_${currentPreset.fundAName.replace(/ /g, "_")}`, `Weight_in_${currentPreset.fundBName.replace(/ /g, "_")}`, "Common_Overlap_Weight"];
    const rows = currentPreset.holdings.map((h) => [
      h.symbol,
      `"${h.name.replace(/"/g, '""')}"`,
      h.weightA,
      h.weightB,
      Math.min(h.weightA, h.weightB),
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `fund-overlap-${currentPreset.id}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section className="flex flex-col gap-6 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm" aria-labelledby="fund-overlap-heading">
      {/* Header & Category Preset Badges */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="font-display text-base sm:text-lg font-bold text-text-primary" id="fund-overlap-heading">
              Mutual Fund Portfolio Overlap &amp; Factor X-Ray
            </span>
            <span className="rounded-full bg-accent/10 border border-accent/20 px-2.5 py-0.5 text-xs text-accent font-mono font-semibold">
              Holding Overlap Studio
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Compare constituent stock duplication and market-cap allocation drift across popular mutual fund scheme pairs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {PRESET_OVERLAPS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => setSelectedPresetId(preset.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all press-scale ${
                selectedPresetId === preset.id
                  ? "bg-accent text-accent-contrast shadow-sm"
                  : "bg-surface-muted/40 border border-border text-text-secondary hover:text-text-primary hover:border-text-secondary/40"
              }`}
            >
              {preset.category}
            </button>
          ))}

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap ml-1"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Funds Comparison Header & Overlap Progress Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center bg-surface-muted/20 p-5 rounded-xl border border-border/60">
        <div className="md:col-span-4 flex flex-col gap-1.5">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Fund Scheme A</span>
          <h4 className="font-display text-sm sm:text-base font-bold text-text-primary">
            {currentPreset.fundAName}
          </h4>
          <span className="text-xs text-text-secondary">{currentPreset.category} Category</span>
        </div>

        <div className="md:col-span-4 flex flex-col items-center justify-center text-center p-3 bg-surface rounded-xl border border-border/80 shadow-xs">
          {/* Visual SVG Venn Diagram */}
          <OverlapVennDiagram commonCount={currentPreset.commonCount} />
          <span className="font-mono text-2xl sm:text-3xl font-black text-text-primary">
            {currentPreset.overlapPercent.toFixed(1)}%
          </span>
          <span className="text-xs font-semibold text-text-secondary mt-0.5">Portfolio Overlap</span>
          <div className="w-full bg-surface-muted h-2.5 rounded-full mt-2.5 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-500 ${
                currentPreset.overlapPercent <= 20
                  ? "bg-gain"
                  : currentPreset.overlapPercent <= 40
                  ? "bg-accent"
                  : "bg-loss"
              }`}
              style={{ width: `${currentPreset.overlapPercent}%` }}
            />
          </div>
          <span className={`mt-2.5 rounded-full border px-3 py-0.5 text-xs font-bold ${overlapVerdict.badgeColor}`}>
            {overlapVerdict.label}
          </span>
        </div>

        <div className="md:col-span-4 flex flex-col gap-1.5 text-left md:text-right">
          <span className="text-[11px] font-semibold text-text-secondary uppercase tracking-wider">Fund Scheme B</span>
          <h4 className="font-display text-sm sm:text-base font-bold text-text-primary">
            {currentPreset.fundBName}
          </h4>
          <span className="text-xs text-text-secondary">{currentPreset.category} Category</span>
        </div>
      </div>

      {/* Cap Tier Asset Allocation Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl bg-surface-muted/20 border border-border/60 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2">
            <span className="text-xs font-bold text-text-primary">{currentPreset.fundAName}</span>
            <span className="text-[11px] text-text-secondary">Cap Distribution</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Large Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocA.largeCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Mid Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocA.midCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Small Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocA.smallCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Cash/Debt</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocA.cashDebt}%</div>
            </div>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-surface-muted/20 border border-border/60 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-border/50 pb-2">
            <span className="text-xs font-bold text-text-primary">{currentPreset.fundBName}</span>
            <span className="text-[11px] text-text-secondary">Cap Distribution</span>
          </div>
          <div className="grid grid-cols-4 gap-2 text-center">
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Large Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocB.largeCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Mid Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocB.midCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Small Cap</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocB.smallCap}%</div>
            </div>
            <div className="p-2 rounded bg-surface border border-border/60">
              <div className="text-[10px] text-text-secondary font-medium">Cash/Debt</div>
              <div className="text-xs font-bold font-mono text-text-primary mt-0.5">{currentPreset.allocB.cashDebt}%</div>
            </div>
          </div>
        </div>
      </div>

      {/* Analytical Takeaway */}
      <div className="text-xs text-text-secondary bg-surface-muted/30 p-3.5 rounded-xl border border-border/60 leading-relaxed">
        <strong className="text-text-primary">Portfolio Diagnostic:</strong> {overlapVerdict.advice} ({currentPreset.commonCount} common stocks out of {currentPreset.totalUniqueCount} unique holdings).
      </div>

      {/* Top Overlapping Stocks Table */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-text-primary uppercase tracking-wider">Top Overlapping Stock Holdings:</span>
          <span className="text-[11px] text-text-secondary font-medium">Common Overlap Weight = min(Weight A, Weight B)</span>
        </div>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full text-xs text-left">
            <thead className="bg-base/50 text-text-secondary border-b border-border font-semibold uppercase text-[11px]">
              <tr>
                <th className="py-3 px-4">Stock</th>
                <th className="py-3 px-4 text-right">Weight in Fund A</th>
                <th className="py-3 px-4 text-right">Weight in Fund B</th>
                <th className="py-3 px-4 text-right">Common Overlap Weight</th>
              </tr>
            </thead>
            <tbody>
              {currentPreset.holdings.map((h) => {
                const commonWeight = Math.min(h.weightA, h.weightB);
                return (
                  <tr key={h.symbol} className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors">
                    <td className="py-3 px-4 font-medium text-text-primary">
                      <Link
                        href={`/stocks/${createStockSlug(h.symbol, h.name)}`}
                        className="font-mono font-bold text-accent hover:underline"
                      >
                        {h.symbol}
                      </Link>
                      <span className="text-text-secondary ml-2 font-normal">({h.name})</span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-primary font-medium">
                      {formatPercent(h.weightA)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-text-primary font-medium">
                      {formatPercent(h.weightB)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-accent">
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
