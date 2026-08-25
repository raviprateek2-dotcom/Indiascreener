"use client";

import React, { useState, useEffect } from "react";
import type { CompanyDetail, CompanyForensicsResponse, ValuationModelsResponse } from "@/lib/types";
import { formatCurrency, formatIndianCurrencyScaled, formatPercent, formatRatio, EM_DASH } from "@/lib/format";

interface FactsheetModalProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuation?: ValuationModelsResponse | null;
}

export function FactsheetModal({ company, forensics, valuation }: FactsheetModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-colors press-scale"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
      >
        <svg className="w-3.5 h-3.5 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
          <line x1="16" y1="13" x2="8" y2="13" />
          <line x1="16" y1="17" x2="8" y2="17" />
          <polyline points="10 9 9 9 8 9" />
        </svg>
        <span>1-Page Factsheet</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${company.name} Factsheet`}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/80 backdrop-blur-sm animate-in fade-in duration-150"
        >
          <div
            className="w-full max-w-2xl bg-surface border border-border rounded-xl shadow-2xl p-6 flex flex-col gap-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-display text-xl font-bold text-text-primary">{company.name}</h3>
                  <span className="font-mono text-xs px-2 py-0.5 rounded bg-elevated text-text-secondary border border-border">
                    {company.symbol}
                  </span>
                </div>
                <p className="text-xs text-text-secondary mt-0.5">{company.sector} • {company.industry}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="px-3 py-1.5 rounded border border-border text-xs text-text-primary font-medium hover:bg-elevated transition-colors"
                >
                  Print / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">CMP</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  {formatCurrency(company.snapshot.cmp)}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">Market Cap</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  {company.snapshot.market_cap ? formatIndianCurrencyScaled(company.snapshot.market_cap * 1e7) : EM_DASH}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">P/E Ratio</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  {company.snapshot.pe !== null && company.snapshot.pe !== undefined
                    ? `${formatRatio(company.snapshot.pe)}x`
                    : EM_DASH}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">Return on Equity</span>
                <div className="text-base font-bold font-mono text-gain mt-0.5">
                  {formatPercent(company.snapshot.roe)}
                </div>
              </div>

              {forensics && (
                <div className="p-3 rounded-lg bg-base border border-border col-span-2 sm:col-span-4">
                  <span className="text-[11px] text-text-secondary uppercase">Piotroski F-Score</span>
                  <div className="text-base font-bold font-mono text-gain mt-0.5">
                    {forensics.piotroski_f_score.score} / 9 (Fundamental Quality Compounder)
                  </div>
                </div>
              )}
            </div>

            {valuation && (
              <div className="p-4 rounded-lg bg-base border border-border flex flex-col gap-2">
                <h4 className="text-xs font-bold uppercase text-text-primary tracking-wider">Intrinsic Valuation Summary</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-text-secondary">DCF Fair Value:</span>
                    <p className="font-mono font-bold text-text-primary mt-0.5">
                      {formatCurrency(valuation.dcf_model.fair_value_per_share)}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Graham Number:</span>
                    <p className="font-mono font-bold text-text-primary mt-0.5">
                      {formatCurrency(valuation.graham_and_lynch.graham_number)}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Reverse DCF CAGR:</span>
                    <p className="font-mono font-bold text-text-primary mt-0.5">
                      {formatPercent(valuation.reverse_dcf.implied_fcf_cagr_5y)}
                    </p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Verdict:</span>
                    <p className={`font-bold mt-0.5 ${valuation.dcf_model.valuation_verdict === "Undervalued" ? "text-gain" : "text-loss"}`}>
                      {valuation.dcf_model.valuation_verdict}
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="text-[11px] text-text-secondary border-t border-border pt-3">
              Indiscreener Institutional Platform • For informational and educational research purposes only. Not SEBI investment advice.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
