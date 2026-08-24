"use client";

import React, { useState, useEffect } from "react";
import type { CompanyDetail, CompanyForensicsResponse, ValuationModelsResponse } from "@/lib/types";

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
        <span>Factsheet (PDF)</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="factsheet-title"
          aria-describedby="factsheet-desc"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-base/80 backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-border bg-surface p-6 sm:p-8 flex flex-col gap-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
              <div>
                <span className="text-xs font-bold text-accent uppercase tracking-wider">
                  Institutional Research Tear-Sheet
                </span>
                <h2 id="factsheet-title" className="text-xl font-bold text-text-primary mt-0.5">
                  {company.name} ({company.symbol})
                </h2>
                <p id="factsheet-desc" className="text-xs text-text-secondary mt-0.5">
                  {company.sector} • {company.industry}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="6 9 6 2 18 2 18 9" />
                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                    <rect width="12" height="8" x="6" y="14" />
                  </svg>
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-3 py-1.5 rounded-md border border-border bg-base text-text-secondary text-xs hover:text-text-primary transition-colors press-scale"
                  aria-label="Close dialog"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">CMP</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  ₹{company.snapshot.cmp?.toLocaleString() ?? "—"}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">Market Cap</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  ₹{company.snapshot.market_cap ? `${(company.snapshot.market_cap / 100).toFixed(0)} Cr` : "—"}
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">P/E Ratio</span>
                <div className="text-base font-bold font-mono text-text-primary mt-0.5">
                  {company.snapshot.pe?.toFixed(1) ?? "—"}x
                </div>
              </div>

              <div className="p-3 rounded-lg bg-base border border-border">
                <span className="text-[11px] text-text-secondary uppercase">Return on Equity</span>
                <div className="text-base font-bold font-mono text-gain mt-0.5">
                  {company.snapshot.roe?.toFixed(1) ?? "—"}%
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
                    <p className="font-mono font-bold text-text-primary mt-0.5">₹{valuation.dcf_model.fair_value_per_share.toFixed(1)}</p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Graham Number:</span>
                    <p className="font-mono font-bold text-text-primary mt-0.5">₹{valuation.graham_and_lynch.graham_number.toFixed(1)}</p>
                  </div>
                  <div>
                    <span className="text-text-secondary">Reverse DCF CAGR:</span>
                    <p className="font-mono font-bold text-text-primary mt-0.5">{valuation.reverse_dcf.implied_fcf_cagr_5y.toFixed(1)}%</p>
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
