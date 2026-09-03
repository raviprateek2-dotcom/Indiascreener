"use client";

import React, { useState } from "react";
import { GLOBAL_FEEDER_FUNDS } from "@/lib/globalMarketsData";
import { Briefcase, Landmark, CheckCircle2 } from "lucide-react";

export const GlobalInvestabilityLrsBridge: React.FC = () => {
  const [showTaxDetails, setShowTaxDetails] = useState(false);

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <Landmark className="h-3.5 w-3.5" />
            <span>Pillar 11 • Domestic Feeder Funds & RBI LRS Investability Bridge</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            How an Indian Resident Can Invest in Global Markets
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Direct INR-denominated mutual funds & ETFs listed on NSE/BSE vs RBI Liberalised Remittance Scheme ($250k/year LRS).
          </p>
        </div>

        <button
          onClick={() => setShowTaxDetails(!showTaxDetails)}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
            showTaxDetails
              ? "bg-brand-primary text-white border-brand-primary"
              : "bg-surface-bg-subtle text-surface-text-secondary border-surface-border hover:text-surface-text-primary"
          }`}
        >
          <Briefcase className="h-3.5 w-3.5" />
          {showTaxDetails ? "Hide Tax & LRS Rules" : "View LRS Tax & TCS Rules"}
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {GLOBAL_FEEDER_FUNDS.map((fund) => {
          return (
            <div
              key={fund.tickerOrCode}
              className="rounded-xl border border-surface-border/80 bg-surface-bg-subtle/40 p-4 space-y-3 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="text-sm font-bold text-surface-text-primary">{fund.fundName}</h4>
                    <div className="text-[11px] text-brand-primary font-bold mt-0.5">NSE/BSE: {fund.tickerOrCode}</div>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-bg-subtle border border-surface-border/60 text-surface-text-secondary">
                    {fund.structure}
                  </span>
                </div>

                <div className="mt-3 p-2.5 rounded-lg bg-surface-bg-card border border-surface-border/60 space-y-1 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-surface-text-muted">Target Index:</span>
                    <strong className="text-surface-text-primary">{fund.targetGlobalIndex}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-surface-text-muted">Target Region:</span>
                    <strong className="text-surface-text-secondary">{fund.targetRegion}</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-surface-text-muted">AUM:</span>
                    <strong className="text-surface-text-secondary">₹{fund.aumInrCr} Cr</strong>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-surface-text-muted">Expense Ratio:</span>
                    <strong className="text-surface-text-secondary">{fund.expenseRatioPct}%</strong>
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-surface-border/50 flex items-center justify-between text-xs">
                <div>
                  <span className="text-[10px] text-surface-text-muted font-semibold uppercase">1Y Return</span>
                  <div className="font-extrabold text-gain">+{fund.return1YPct}%</div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-surface-text-muted font-semibold uppercase">3Y CAGR</span>
                  <div className={`font-extrabold ${fund.return3YCagrPct >= 0 ? "text-gain" : "text-loss"}`}>
                    {fund.return3YCagrPct >= 0 ? `+${fund.return3YCagrPct}%` : `${fund.return3YCagrPct}%`}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showTaxDetails && (
        <div className="rounded-xl border border-surface-border bg-surface-bg-subtle/60 p-5 space-y-4 animate-in fade-in-50 duration-200">
          <h3 className="text-sm font-bold text-surface-text-primary flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-brand-primary" /> Indian Regulatory & Taxation Guidelines for Foreign Investing
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-surface-text-secondary leading-relaxed">
            <div className="p-3 rounded-lg bg-surface-bg-card border border-surface-border space-y-1">
              <strong className="text-surface-text-primary text-xs">1. Domestic INR Feeder Funds & ETFs (No LRS needed):</strong>
              <p>
                Can be bought directly through regular Demat / Mutual Fund accounts in Indian Rupees (INR). No foreign remittances or FEMA compliance forms required. Taxed at investor slab rates (as per Finance Act amendments).
              </p>
            </div>
            <div className="p-3 rounded-lg bg-surface-bg-card border border-surface-border space-y-1">
              <strong className="text-surface-text-primary text-xs">2. Direct Foreign Stocks via RBI LRS ($250,000 / FY):</strong>
              <p>
                Allows Indian resident individuals to remit up to USD 250,000 per financial year for buying foreign equities (e.g. US stocks). Remittances above ₹7 Lakhs attract 20% Tax Collected at Source (TCS), which can be adjusted against income tax return liability.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
