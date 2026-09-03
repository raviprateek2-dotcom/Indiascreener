"use client";

import React from "react";
import { ArrowDownLeft, ArrowUpRight, DollarSign } from "lucide-react";
import { GlobalFxCarryRadar } from "./GlobalFxCarryRadar";

export const GlobalCapitalFlowsMatrix: React.FC = () => {
  const emFlows = [
    { country: "India", iso2: "IN", flag: "🇮🇳", ytdFlowUsdBillions: 6.8, mtdFlowUsdBillions: 1.4, trend: "INFLOW", catalyst: "DII SIP stability ($2.6B/mo) + resilient capex growth." },
    { country: "Taiwan", iso2: "TW", flag: "🇹🇼", ytdFlowUsdBillions: 11.2, mtdFlowUsdBillions: 2.1, trend: "INFLOW", catalyst: "Global AI semiconductor capex boom (TSMC supplier ecosystem)." },
    { country: "South Korea", iso2: "KR", flag: "🇰🇷", ytdFlowUsdBillions: 4.5, mtdFlowUsdBillions: -0.3, trend: "NEUTRAL", catalyst: "HBM memory chip demand offset by domestic political shifts." },
    { country: "China (HK/A-Share)", iso2: "CN", flag: "🇨🇳", ytdFlowUsdBillions: -14.2, mtdFlowUsdBillions: 3.5, trend: "TACTICAL ROTATION", catalyst: "PBOC monetary stimulus and fiscal support driving tactical rebounds." },
    { country: "Brazil", iso2: "BR", flag: "🇧🇷", ytdFlowUsdBillions: -2.1, mtdFlowUsdBillions: -0.8, trend: "OUTFLOW", catalyst: "High real interest rates (Selic 11.25%) and commodity softness." },
  ];

  return (
    <div className="space-y-6">
      {/* Foreign Exchange & Carry Radar */}
      <GlobalFxCarryRadar />

      <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
              <DollarSign className="h-3.5 w-3.5" />
              <span>FII / FPI Cross-Border Liquidity Flows</span>
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
              Emerging Markets Capital Flows & Rotation
            </h2>
            <p className="text-sm text-surface-text-secondary mt-1">
              Tracking comparative foreign portfolio flows across major Emerging Markets and global asset reallocation dynamics.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {emFlows.map((flow) => {
            const isPositive = flow.ytdFlowUsdBillions > 0;
            const isIndia = flow.iso2 === "IN";

            return (
              <div
                key={flow.country}
                className={`rounded-xl border p-4 flex flex-col justify-between ${
                  isIndia
                    ? "border-brand-primary/60 bg-brand-primary/[0.04] ring-1 ring-brand-primary/20"
                    : "border-surface-border/80 bg-surface-bg-subtle/40"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl leading-none">{flow.flag}</span>
                      <div>
                        <div className="text-sm font-bold text-surface-text-primary">{flow.country}</div>
                        <div className="text-[10px] text-surface-text-muted uppercase font-semibold">
                          {flow.trend}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-[10px] text-surface-text-muted uppercase font-bold">2026 YTD FII Net</div>
                      <div
                        className={`text-base font-extrabold flex items-center justify-end gap-1 ${
                          isPositive ? "text-gain" : "text-loss"
                        }`}
                      >
                        {isPositive ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                        {isPositive ? `+$${flow.ytdFlowUsdBillions}B` : `-$${Math.abs(flow.ytdFlowUsdBillions)}B`}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 p-2.5 rounded-lg bg-surface-bg-card border border-surface-border/60 flex items-center justify-between text-xs">
                    <span className="text-surface-text-muted">Trailing 30D Flow:</span>
                    <span
                      className={`font-bold ${
                        flow.mtdFlowUsdBillions > 0 ? "text-gain" : "text-loss"
                      }`}
                    >
                      {flow.mtdFlowUsdBillions > 0 ? `+$${flow.mtdFlowUsdBillions}B` : `-$${Math.abs(flow.mtdFlowUsdBillions)}B`}
                    </span>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-surface-border/50 text-xs text-surface-text-secondary leading-relaxed">
                  <strong className="text-surface-text-primary">Driver:</strong> {flow.catalyst}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
