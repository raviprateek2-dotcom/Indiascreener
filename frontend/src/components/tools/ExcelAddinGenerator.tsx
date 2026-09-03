"use client";

import React, { useState } from "react";
import { FileSpreadsheet, Copy, Check, Download, Code } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface SupportedFormulaMetric {
  key: string;
  label: string;
  category: "PRICE" | "VALUATION" | "QUALITY" | "FORENSICS";
  description: string;
  sampleOutput: string;
}

export const FORMULA_METRICS: SupportedFormulaMetric[] = [
  { key: "CMP", label: "Current Market Price (₹)", category: "PRICE", description: "Real-time delayed NSE equity price", sampleOutput: "₹3,920.50" },
  { key: "PE_RATIO", label: "Price to Earnings (P/E)", category: "VALUATION", description: "Trailing twelve months P/E multiple", sampleOutput: "28.4x" },
  { key: "ROCE_5YR_AVG", label: "5-Year Avg ROCE (%)", category: "QUALITY", description: "5-Year average return on capital employed", sampleOutput: "48.2%" },
  { key: "FCF_YIELD", label: "Free Cash Flow Yield (%)", category: "VALUATION", description: "FCF divided by Market Capitalization", sampleOutput: "5.8%" },
  { key: "PIOTROSKI_FSCORE", label: "Piotroski F-Score (0-9)", category: "FORENSICS", description: "9-factor fundamental health score", sampleOutput: "8 / 9" },
  { key: "ALTMAN_ZSCORE", label: "Altman Z-Score (Zone)", category: "FORENSICS", description: "Distress / Safe zone bankruptcy indicator", sampleOutput: "5.42 (Safe)" },
  { key: "DEBT_TO_EQUITY", label: "Debt to Equity Ratio", category: "QUALITY", description: "Total borrowings divided by shareholder equity", sampleOutput: "0.04" },
  { key: "PROMOTER_PLEDGE", label: "Promoter Pledging (%)", category: "FORENSICS", description: "% of promoter holding encumbered", sampleOutput: "0.0%" },
];

export function ExcelAddinGenerator() {
  const [selectedTicker, setSelectedTicker] = useState("TCS");
  const [selectedMetric, setSelectedMetric] = useState<SupportedFormulaMetric>(FORMULA_METRICS[0]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const generatedFormula = `=THESCREENER("${selectedTicker}", "${selectedMetric.key}")`;

  const handleCopy = (text: string, keyId: string) => {
    triggerHaptic("success");
    navigator.clipboard?.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div className="w-full flex flex-col gap-6 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-gain/10 border border-gain/20">
            <FileSpreadsheet className="w-5 h-5 text-gain" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Excel &amp; Google Sheets Formula Connector</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                LIVE ADD-IN
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Stream live fundamentals, valuations, and forensics directly into Microsoft Excel and Google Sheets models.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => triggerHaptic("medium")}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-surface-muted border border-border/80 text-xs font-semibold text-text-primary hover:bg-surface-elevated transition-colors press-scale"
        >
          <Download className="w-3.5 h-3.5 text-accent" />
          <span>Download 3-Statement Model (.xlsx)</span>
        </button>
      </div>

      {/* Interactive Formula Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Ticker & Metric Selector */}
        <div className="lg:col-span-5 flex flex-col gap-4 p-4 rounded-xl border border-border/70 bg-surface-elevated/40">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-mono uppercase font-bold text-text-muted">1. Target Stock Symbol</label>
            <input
              type="text"
              value={selectedTicker}
              onChange={(e) => setSelectedTicker(e.target.value.toUpperCase())}
              className="h-9 px-3 font-mono font-bold text-sm uppercase rounded-lg border border-border bg-surface focus:outline-none focus:border-accent"
              placeholder="e.g. TCS, INFY, RELIANCE"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-mono uppercase font-bold text-text-muted">2. Choose Metric to Stream</label>
            <div className="flex flex-col gap-1.5 max-h-60 overflow-y-auto pr-1">
              {FORMULA_METRICS.map((m) => {
                const isSelected = m.key === selectedMetric.key;
                return (
                  <div
                    key={m.key}
                    onClick={() => {
                      triggerHaptic("light");
                      setSelectedMetric(m);
                    }}
                    className={`p-2.5 rounded-lg border transition-all cursor-pointer press-scale flex items-center justify-between text-xs ${
                      isSelected
                        ? "bg-accent text-accent-contrast border-accent font-semibold shadow-xs"
                        : "bg-surface border-border/60 hover:bg-surface-elevated text-text-primary"
                    }`}
                  >
                    <span>{m.label}</span>
                    <span className="font-mono text-[10px] opacity-80">{m.key}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Copyable Output & Live Preview */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          {/* Formula Output Box */}
          <div className="p-4 rounded-xl border border-border/80 bg-base flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase text-accent flex items-center gap-1.5">
                <Code className="w-3.5 h-3.5" />
                Live Spreadsheet Formula
              </span>
              <button
                type="button"
                onClick={() => handleCopy(generatedFormula, "main")}
                className="flex items-center gap-1.5 px-3 py-1 rounded-md bg-accent text-accent-contrast text-xs font-bold press-scale"
              >
                {copiedKey === "main" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === "main" ? "Copied Formula!" : "Copy Formula"}</span>
              </button>
            </div>

            <div className="p-3 rounded-lg bg-surface border border-border/60 font-mono text-sm font-bold text-gain tracking-tight select-all">
              {generatedFormula}
            </div>

            <p className="text-xs text-text-secondary leading-relaxed">
              Paste this cell formula anywhere in your Excel workbook or Google Sheet to stream live verified data directly from TheScreener API.
            </p>
          </div>

          {/* Quick Roster of Common Formulas */}
          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2.5">
            <span className="text-xs font-mono font-bold uppercase text-text-muted">
              Popular Financial Modeling Formulas
            </span>
            <div className="flex flex-col gap-2 text-xs">
              {[
                { label: "10-Yr Free Cash Flow Yield", formula: `=THESCREENER("${selectedTicker}", "FCF_YIELD")` },
                { label: "5-Yr Average ROCE", formula: `=THESCREENER("${selectedTicker}", "ROCE_5YR_AVG")` },
                { label: "Piotroski Health Score", formula: `=THESCREENER("${selectedTicker}", "PIOTROSKI_FSCORE")` },
              ].map((row, idx) => (
                <div key={idx} className="flex items-center justify-between p-2 rounded-lg bg-surface-muted border border-border/60">
                  <div>
                    <span className="font-semibold text-text-primary">{row.label}</span>
                    <p className="font-mono text-[11px] text-accent mt-0.5">{row.formula}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy(row.formula, `row-${idx}`)}
                    className="p-1.5 text-text-muted hover:text-text-primary transition-colors press-scale"
                    title="Copy Formula"
                  >
                    {copiedKey === `row-${idx}` ? <Check className="w-3.5 h-3.5 text-gain" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
