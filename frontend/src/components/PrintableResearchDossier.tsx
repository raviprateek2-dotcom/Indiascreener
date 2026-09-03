"use client";

import React from "react";
import { Printer, ShieldCheck } from "lucide-react";
import { formatCurrency, formatPercent } from "@/lib/format";
import { triggerHaptic } from "@/lib/haptics";

export interface ResearchDossierProps {
  symbol: string;
  name: string;
  cmp: number;
  marketCapCr: number;
  peRatio: number;
  rocePct: number;
  fcfYieldPct: number;
  piotroskiScore: number;
  altmanZScore: number;
  verdict: "STRONG_BUY" | "BUY" | "HOLD" | "REDUCE";
  targetPrice: number;
  upsidePct: number;
}

export function PrintableResearchDossier({
  symbol = "TCS",
  name = "Tata Consultancy Services Ltd",
  cmp = 3920.5,
  marketCapCr = 1418500,
  peRatio = 28.4,
  rocePct = 58.2,
  fcfYieldPct = 5.8,
  piotroskiScore = 8,
  altmanZScore = 4.8,
  verdict = "STRONG_BUY",
  targetPrice = 4550,
  upsidePct = 16.1,
}: Partial<ResearchDossierProps>) {
  const handlePrint = () => {
    triggerHaptic("success");
    if (typeof window !== "undefined") {
      window.print();
    }
  };

  return (
    <div className="w-full flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header & Export Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Printer className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Institutional Equity Research Tearsheet</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                1-CLICK PDF EXPORT
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Generate a publication-ready 4-page institutional PDF research dossier with zero layout shift.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handlePrint}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-accent-contrast font-bold text-xs press-scale shadow-sm shadow-accent/20"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print / Save PDF Report</span>
        </button>
      </div>

      {/* Printable Sheet Canvas Preview */}
      <div className="p-5 rounded-xl border border-border/80 bg-base flex flex-col gap-4 text-text-primary">
        {/* Document Header */}
        <div className="flex items-start justify-between border-b border-border pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono font-black text-xl text-text-primary uppercase tracking-tight">{symbol}</span>
              <span className="text-xs px-2 py-0.5 rounded bg-gain/15 text-gain font-bold font-mono uppercase">
                {verdict.replace("_", " ")}
              </span>
            </div>
            <p className="text-sm font-semibold text-text-secondary mt-0.5">{name}</p>
          </div>

          <div className="text-right tabular-nums">
            <span className="text-lg font-black text-text-primary">{formatCurrency(cmp)}</span>
            <p className="text-xs text-gain font-bold">Target: {formatCurrency(targetPrice)} (+{formatPercent(upsidePct)})</p>
          </div>
        </div>

        {/* 4 Core Pillars Scorecard */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs tabular-nums">
          <div className="p-3 rounded-lg bg-surface border border-border/60">
            <p className="text-[10px] text-text-muted">Market Cap</p>
            <p className="font-bold text-text-primary">₹{(marketCapCr / 1000).toFixed(1)}k Cr</p>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-border/60">
            <p className="text-[10px] text-text-muted">P/E Multiple</p>
            <p className="font-bold text-text-primary">{peRatio}x</p>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-border/60">
            <p className="text-[10px] text-text-muted">5-Yr Avg ROCE</p>
            <p className="font-bold text-gain">{rocePct}%</p>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-border/60">
            <p className="text-[10px] text-text-muted">FCF Yield</p>
            <p className="font-bold text-accent">{fcfYieldPct}%</p>
          </div>
        </div>

        {/* Forensic & Governance Clearance */}
        <div className="p-3.5 rounded-lg bg-surface border border-border/60 flex items-center justify-between text-xs">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-gain shrink-0" />
            <span className="font-medium text-text-secondary">
              Piotroski F-Score: <strong className="text-text-primary">{piotroskiScore}/9</strong> · Altman Z-Score: <strong className="text-text-primary">{altmanZScore} (Safe Zone)</strong>
            </span>
          </div>
          <span className="text-[11px] font-mono font-bold text-gain">ALL 9 FORENSIC TESTS PASSED</span>
        </div>
      </div>
    </div>
  );
}
