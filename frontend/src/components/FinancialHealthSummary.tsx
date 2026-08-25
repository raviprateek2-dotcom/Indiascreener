"use client";

import React from "react";
import type { FinancialHealth } from "@/lib/types";

interface FinancialHealthSummaryProps {
  health: FinancialHealth;
}

export function FinancialHealthSummary({ health }: FinancialHealthSummaryProps) {
  const { pros, cons } = health;

  if (pros.length === 0 && cons.length === 0) {
    return null;
  }

  const isCleanGovernance = !cons.some((c) =>
    c.toLowerCase().includes("pledge") ||
    c.toLowerCase().includes("encumbrance") ||
    c.toLowerCase().includes("persistent negative")
  );

  return (
    <div
      className="rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm flex flex-col gap-5"
      data-testid="financial-health-summary"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex h-2 w-2 rounded-full bg-accent" />
            <h3 className="font-display text-base sm:text-lg font-bold text-text-primary tracking-tight">
              Accounting Health & Governance Quality Radar
            </h3>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Algorithmic accounting analysis across balance sheet solvency, cash conversion efficiency, and ownership stability.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isCleanGovernance ? (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold font-mono bg-gain/10 text-gain border border-gain/30">
              <span className="h-1.5 w-1.5 rounded-full bg-gain" />
              Clean Governance & Solvency
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold font-mono bg-loss/10 text-loss border border-loss/30">
              <span className="h-1.5 w-1.5 rounded-full bg-loss" />
              Governance Watchouts Flagged
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Strengths / Pros */}
        <div className="rounded-xl border border-gain/30 bg-gain/5 p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-gain font-bold text-xs uppercase tracking-wider">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              <span>Financial Strengths & Catalysts</span>
            </div>
            <span className="text-xs font-mono font-bold text-gain bg-gain/15 px-2 py-0.5 rounded">
              {pros.length} {pros.length === 1 ? "Factor" : "Factors"}
            </span>
          </div>

          {pros.length > 0 ? (
            <ul className="flex flex-col gap-2.5 mt-1">
              {pros.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-text-primary leading-relaxed">
                  <span className="text-gain font-bold mt-0.5 select-none shrink-0">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-secondary italic mt-1">
              No major financial catalysts identified in recent reporting periods.
            </p>
          )}
        </div>

        {/* Risks / Cons */}
        <div className="rounded-xl border border-loss/30 bg-loss/5 p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-loss font-bold text-xs uppercase tracking-wider">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
              <span>Risk Factors & Watchouts</span>
            </div>
            <span className="text-xs font-mono font-bold text-loss bg-loss/15 px-2 py-0.5 rounded">
              {cons.length} {cons.length === 1 ? "Watchout" : "Watchouts"}
            </span>
          </div>

          {cons.length > 0 ? (
            <ul className="flex flex-col gap-2.5 mt-1">
              {cons.map((item, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs sm:text-sm text-text-primary leading-relaxed">
                  <span className="text-loss font-bold mt-0.5 select-none shrink-0">•</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-secondary italic mt-1">
              Clean profile: No major debt, leverage, or working capital red flags detected.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
