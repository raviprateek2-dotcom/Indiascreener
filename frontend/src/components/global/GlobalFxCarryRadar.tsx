"use client";

import React from "react";

export const GlobalFxCarryRadar: React.FC = () => {
  const currencies = [
    { pair: "USD / INR", flag: "🇺🇸🇮🇳", spot: "86.40", ret1M: 0.4, ret3M: 1.2, ret1Y: 3.2, carrySpread: 2.28, carryAttractive: true },
    { pair: "EUR / INR", flag: "🇪🇺🇮🇳", spot: "93.31", ret1M: -0.2, ret3M: 0.8, ret1Y: 2.7, carrySpread: 3.78, carryAttractive: true },
    { pair: "GBP / INR", flag: "🇬🇧🇮🇳", spot: "110.59", ret1M: 0.6, ret3M: 1.5, ret1Y: 4.8, carrySpread: 2.03, carryAttractive: true },
    { pair: "JPY / INR (100¥)", flag: "🇯🇵🇮🇳", spot: "57.14", ret1M: -1.2, ret3M: -2.4, ret1Y: -1.5, carrySpread: 6.53, carryAttractive: true },
    { pair: "CNY / INR", flag: "🇨🇳🇮🇳", spot: "11.93", ret1M: 0.1, ret3M: 0.4, ret1Y: 1.4, carrySpread: 3.68, carryAttractive: true },
  ];

  return (
    <div className="rounded-xl border border-surface-border bg-surface-bg-card p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-border/60 pb-3">
        <div>
          <h4 className="text-xs font-bold uppercase tracking-wider text-surface-text-primary">
            Foreign Exchange (FX) Relative Strength & Carry-Trade Yield Radar
          </h4>
          <p className="text-[11px] text-surface-text-muted mt-0.5">
            Trailing currency moves against the Indian Rupee and implied carry-trade yield incentives.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-gain bg-gain/10 px-2.5 py-1 rounded-lg border border-gain/20">
            JPY Carry Spread: +6.53% (High Inflow Incentive)
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        {currencies.map((c) => (
          <div
            key={c.pair}
            className="rounded-lg border border-surface-border bg-surface-bg-subtle/40 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="text-base">{c.flag}</span>
                <span className="text-xs font-bold text-surface-text-primary">{c.pair}</span>
              </div>
              <span className="text-xs font-extrabold text-surface-text-primary">{c.spot}</span>
            </div>

            <div className="space-y-1 text-[11px] pt-2 border-t border-surface-border/50">
              <div className="flex items-center justify-between">
                <span className="text-surface-text-muted">1Y INR Return:</span>
                <span className={`font-bold ${c.ret1Y > 0 ? "text-loss" : "text-gain"}`}>
                  {c.ret1Y > 0 ? `+${c.ret1Y}%` : `${c.ret1Y}%`}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-surface-text-muted">Carry Yield Spread:</span>
                <span className="font-extrabold text-gain">+{c.carrySpread.toFixed(2)}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
