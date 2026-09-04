"use client";

import React, { useMemo, useState } from "react";
import { Activity } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface OptionStrikeRow {
  strike: number;
  call_oi_lakh: number;
  call_change_oi_lakh: number;
  call_ltp: number;
  call_iv: number;
  put_oi_lakh: number;
  put_change_oi_lakh: number;
  put_ltp: number;
  put_iv: number;
}

export interface OptionChainData {
  symbol: string;
  underlying_price: number;
  expiry_date: string;
  pcr_oi: number;
  pcr_volume: number;
  max_pain_strike: number;
  total_call_oi_lakh: number;
  total_put_oi_lakh: number;
  sentiment: "BULLISH" | "NEUTRAL" | "BEARISH";
  participant_oi: {
    fii_net_contracts: number;
    dii_net_contracts: number;
    pro_net_contracts: number;
    retail_net_contracts: number;
  };
  strikes: OptionStrikeRow[];
}

export const SAMPLE_OPTION_CHAIN: OptionChainData = {
  symbol: "TCS",
  underlying_price: 3920.5,
  expiry_date: "24 Sep 2026",
  pcr_oi: 1.28,
  pcr_volume: 1.15,
  max_pain_strike: 3900,
  total_call_oi_lakh: 42.8,
  total_put_oi_lakh: 54.7,
  sentiment: "BULLISH",
  participant_oi: {
    fii_net_contracts: 34500,
    dii_net_contracts: -12800,
    pro_net_contracts: -8400,
    retail_net_contracts: -13300,
  },
  strikes: [
    { strike: 3800, call_oi_lakh: 2.1, call_change_oi_lakh: -0.4, call_ltp: 142.5, call_iv: 14.8, put_oi_lakh: 14.5, put_change_oi_lakh: 3.2, put_ltp: 18.0, put_iv: 17.2 },
    { strike: 3850, call_oi_lakh: 4.8, call_change_oi_lakh: -0.8, call_ltp: 98.0, call_iv: 14.2, put_oi_lakh: 18.2, put_change_oi_lakh: 4.5, put_ltp: 31.5, put_iv: 16.5 },
    { strike: 3900, call_oi_lakh: 12.5, call_change_oi_lakh: 1.1, call_ltp: 62.0, call_iv: 13.9, put_oi_lakh: 22.4, put_change_oi_lakh: 5.8, put_ltp: 54.0, put_iv: 15.8 },
    { strike: 3950, call_oi_lakh: 18.4, call_change_oi_lakh: 4.2, call_ltp: 34.5, call_iv: 14.1, put_oi_lakh: 11.2, put_change_oi_lakh: 1.2, put_ltp: 86.5, put_iv: 15.2 },
    { strike: 4000, call_oi_lakh: 28.6, call_change_oi_lakh: 7.5, call_ltp: 16.0, call_iv: 14.5, put_oi_lakh: 6.4, put_change_oi_lakh: -0.5, put_ltp: 132.0, put_iv: 16.0 },
    { strike: 4050, call_oi_lakh: 15.2, call_change_oi_lakh: 2.8, call_ltp: 7.5, call_iv: 15.2, put_oi_lakh: 2.1, put_change_oi_lakh: -0.2, put_ltp: 185.0, put_iv: 17.1 },
  ],
};

function OptionOIDistributionChart({
  strikes,
  underlyingPrice,
  maxPainStrike,
}: {
  strikes: OptionStrikeRow[];
  underlyingPrice: number;
  maxPainStrike: number;
}) {
  const maxOI = useMemo(() => {
    return Math.max(...strikes.map((s) => Math.max(s.call_oi_lakh, s.put_oi_lakh)), 1);
  }, [strikes]);

  return (
    <div className="rounded-xl border border-border/80 bg-surface-elevated/40 p-4 flex flex-col gap-3 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-2 w-2 rounded-full bg-accent" />
          <span className="text-xs font-bold text-text-primary uppercase tracking-wider">
            Open Interest Distribution (Resistance vs Support)
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono">
          <span className="flex items-center gap-1.5 text-loss">
            <span className="w-2.5 h-2.5 rounded-xs bg-loss/80" /> Call OI (Resistance)
          </span>
          <span className="flex items-center gap-1.5 text-gain">
            <span className="w-2.5 h-2.5 rounded-xs bg-gain/80" /> Put OI (Support)
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-2 pt-1">
        {strikes.map((s) => {
          const callWidth = Math.max(2, (s.call_oi_lakh / maxOI) * 100);
          const putWidth = Math.max(2, (s.put_oi_lakh / maxOI) * 100);
          const isATM = Math.abs(s.strike - underlyingPrice) < 30;
          const isMaxPain = s.strike === maxPainStrike;

          return (
            <div key={s.strike} className="flex items-center gap-2 text-xs">
              {/* Call OI Bar (extends to left) */}
              <div className="flex-1 flex items-center justify-end gap-1.5">
                <span className="font-mono text-[11px] text-text-muted tabular-nums hidden sm:inline">
                  {s.call_oi_lakh.toFixed(1)}L
                </span>
                <div className="w-full max-w-[160px] bg-surface-muted h-3 rounded-l-full overflow-hidden flex justify-end">
                  <div
                    style={{ width: `${callWidth}%` }}
                    className="h-full bg-loss/80 rounded-l-full transition-all duration-300"
                  />
                </div>
              </div>

              {/* Center Strike Badge */}
              <div
                className={`w-20 text-center font-mono font-bold py-0.5 rounded text-[11px] border shrink-0 ${
                  isATM
                    ? "bg-accent/15 text-accent border-accent/40 shadow-xs"
                    : isMaxPain
                      ? "bg-warning/15 text-warning border-warning/40"
                      : "bg-surface text-text-primary border-border"
                }`}
              >
                ₹{s.strike}
              </div>

              {/* Put OI Bar (extends to right) */}
              <div className="flex-1 flex items-center justify-start gap-1.5">
                <div className="w-full max-w-[160px] bg-surface-muted h-3 rounded-r-full overflow-hidden flex justify-start">
                  <div
                    style={{ width: `${putWidth}%` }}
                    className="h-full bg-gain/80 rounded-r-full transition-all duration-300"
                  />
                </div>
                <span className="font-mono text-[11px] text-text-muted tabular-nums hidden sm:inline">
                  {s.put_oi_lakh.toFixed(1)}L
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function OptionChainStudio({ data = SAMPLE_OPTION_CHAIN }: { data?: OptionChainData }) {
  const [activeTab, setActiveTab] = useState<"CHAIN" | "PARTICIPANTS">("CHAIN");

  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Activity className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Derivatives &amp; F&amp;O Positioning Studio</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                PCR {data.pcr_oi.toFixed(2)} • {data.sentiment}
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Live NSE Option Chain, Strike-wise Call/Put Open Interest, Max Pain, and Participant-wise Net Institutional Flow.
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-muted border border-border/60">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("CHAIN");
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors press-scale ${
              activeTab === "CHAIN"
                ? "bg-accent text-accent-contrast shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Option Chain
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("PARTICIPANTS");
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors press-scale ${
              activeTab === "PARTICIPANTS"
                ? "bg-accent text-accent-contrast shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            FII / DII Net Contracts
          </button>
        </div>
      </div>

      {/* KPI Ribbon: PCR, Max Pain, Total Open Interest */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center text-xs tabular-nums">
        <div className="p-3 rounded-lg bg-surface-elevated border border-border/70">
          <p className="text-[10px] text-text-muted">Put-Call Ratio (PCR)</p>
          <p className="text-base font-black text-gain">{data.pcr_oi.toFixed(2)}</p>
          <p className="text-[10px] text-text-muted mt-0.5">Bullish Bias &gt; 1.0</p>
        </div>
        <div className="p-3 rounded-lg bg-surface-elevated border border-border/70">
          <p className="text-[10px] text-text-muted">Max Pain Strike</p>
          <p className="text-base font-black text-accent">₹{data.max_pain_strike}</p>
          <p className="text-[10px] text-text-muted mt-0.5">Expiry Gravity Center</p>
        </div>
        <div className="p-3 rounded-lg bg-surface-elevated border border-border/70">
          <p className="text-[10px] text-text-muted">Total Call OI (Resistance)</p>
          <p className="text-base font-black text-loss">{data.total_call_oi_lakh} L</p>
          <p className="text-[10px] text-text-muted mt-0.5">Max at ₹4,000 Strike</p>
        </div>
        <div className="p-3 rounded-lg bg-surface-elevated border border-border/70">
          <p className="text-[10px] text-text-muted">Total Put OI (Support)</p>
          <p className="text-base font-black text-gain">{data.total_put_oi_lakh} L</p>
          <p className="text-[10px] text-text-muted mt-0.5">Max at ₹3,900 Strike</p>
        </div>
      </div>

      {activeTab === "CHAIN" ? (
        <div className="flex flex-col gap-4">
          {/* Visual Open Interest Distribution Bar Chart */}
          <OptionOIDistributionChart
            strikes={data.strikes}
            underlyingPrice={data.underlying_price}
            maxPainStrike={data.max_pain_strike}
          />

          {/* Option Chain Matrix Table */}
          <div className="scroll-momentum-x rounded-lg border border-border bg-base overflow-hidden">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border/80 bg-surface-muted/60 text-center select-none">
                <th colSpan={3} className="py-2 px-3 border-r border-border/60 text-loss font-bold uppercase text-[11px]">
                  CALL OPTIONS (CE - Resistance)
                </th>
                <th className="py-2 px-4 bg-accent/10 font-mono font-bold text-accent uppercase text-[11px]">
                  STRIKE
                </th>
                <th colSpan={3} className="py-2 px-3 border-l border-border/60 text-gain font-bold uppercase text-[11px]">
                  PUT OPTIONS (PE - Support)
                </th>
              </tr>
              <tr className="border-b border-border/60 bg-surface/80 text-[10px] uppercase text-text-muted">
                <th className="py-1.5 px-3 text-right">OI (Lakh)</th>
                <th className="py-1.5 px-3 text-right">Chg OI</th>
                <th className="py-1.5 px-3 text-right border-r border-border/60">LTP</th>
                <th className="py-1.5 px-4 bg-accent/5 font-mono text-center">₹ Strike</th>
                <th className="py-1.5 px-3 text-left border-l border-border/60">LTP</th>
                <th className="py-1.5 px-3 text-left">Chg OI</th>
                <th className="py-1.5 px-3 text-left">OI (Lakh)</th>
              </tr>
            </thead>
            <tbody>
              {data.strikes.map((row) => {
                const isATM = Math.abs(row.strike - data.underlying_price) < 30;
                const isMaxPain = row.strike === data.max_pain_strike;
                return (
                  <tr
                    key={row.strike}
                    className={`border-b border-border/40 hover:bg-surface-elevated/60 transition-colors ${
                      isATM ? "bg-accent/5 font-semibold" : ""
                    }`}
                  >
                    {/* CALLS */}
                    <td className="py-2.5 px-3 text-right font-semibold text-text-primary">
                      {row.call_oi_lakh.toFixed(1)}
                    </td>
                    <td className={`py-2.5 px-3 text-right font-medium ${row.call_change_oi_lakh >= 0 ? "text-gain" : "text-loss"}`}>
                      {row.call_change_oi_lakh > 0 ? `+${row.call_change_oi_lakh}` : row.call_change_oi_lakh}
                    </td>
                    <td className="py-2.5 px-3 text-right border-r border-border/60 font-bold text-text-primary">
                      ₹{row.call_ltp.toFixed(1)}
                    </td>

                    {/* STRIKE */}
                    <td className="py-2.5 px-4 text-center font-mono font-bold bg-surface-muted/50 border-r border-border/60">
                      <div className="inline-flex items-center gap-1">
                        <span>₹{row.strike}</span>
                        {isMaxPain && (
                          <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-accent/20 text-accent font-bold">
                            PAIN
                          </span>
                        )}
                      </div>
                    </td>

                    {/* PUTS */}
                    <td className="py-2.5 px-3 text-left border-r border-border/60 font-bold text-text-primary">
                      ₹{row.put_ltp.toFixed(1)}
                    </td>
                    <td className={`py-2.5 px-3 text-left font-medium ${row.put_change_oi_lakh >= 0 ? "text-gain" : "text-loss"}`}>
                      {row.put_change_oi_lakh > 0 ? `+${row.put_change_oi_lakh}` : row.put_change_oi_lakh}
                    </td>
                    <td className="py-2.5 px-3 text-left font-semibold text-text-primary">
                      {row.put_oi_lakh.toFixed(1)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      ) : (
        /* Participant-Wise Net Contracts Panel */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2">
            <span className="text-[11px] font-mono font-bold uppercase text-text-muted">FII (Foreign Inst.)</span>
            <p className={`text-xl font-black tabular-nums ${data.participant_oi.fii_net_contracts >= 0 ? "text-gain" : "text-loss"}`}>
              {data.participant_oi.fii_net_contracts > 0 ? `+${data.participant_oi.fii_net_contracts.toLocaleString("en-IN")}` : data.participant_oi.fii_net_contracts.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-text-secondary">Net Long Index &amp; Stock Contracts</p>
          </div>

          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2">
            <span className="text-[11px] font-mono font-bold uppercase text-text-muted">DII (Domestic Mutual Funds)</span>
            <p className={`text-xl font-black tabular-nums ${data.participant_oi.dii_net_contracts >= 0 ? "text-gain" : "text-loss"}`}>
              {data.participant_oi.dii_net_contracts > 0 ? `+${data.participant_oi.dii_net_contracts.toLocaleString("en-IN")}` : data.participant_oi.dii_net_contracts.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-text-secondary">Hedged Equity Mutual Fund Positions</p>
          </div>

          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2">
            <span className="text-[11px] font-mono font-bold uppercase text-text-muted">Pro Desks (Prop Trading)</span>
            <p className={`text-xl font-black tabular-nums ${data.participant_oi.pro_net_contracts >= 0 ? "text-gain" : "text-loss"}`}>
              {data.participant_oi.pro_net_contracts > 0 ? `+${data.participant_oi.pro_net_contracts.toLocaleString("en-IN")}` : data.participant_oi.pro_net_contracts.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-text-secondary">Market Maker &amp; Arbitrage Positioning</p>
          </div>

          <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2">
            <span className="text-[11px] font-mono font-bold uppercase text-text-muted">Client (Retail Traders)</span>
            <p className={`text-xl font-black tabular-nums ${data.participant_oi.retail_net_contracts >= 0 ? "text-gain" : "text-loss"}`}>
              {data.participant_oi.retail_net_contracts > 0 ? `+${data.participant_oi.retail_net_contracts.toLocaleString("en-IN")}` : data.participant_oi.retail_net_contracts.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-text-secondary">Retail Sentiment Aggregate</p>
          </div>
        </div>
      )}
    </div>
  );
}
