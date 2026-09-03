"use client";

import React, { useState } from "react";
import { Layers } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface IndexRebalanceCandidate {
  symbol: string;
  name: string;
  index_target: "NIFTY_50" | "NIFTY_NEXT_50" | "MSCI_INDIA" | "FTSE_EM";
  action: "ADDITION" | "DELETION" | "WEIGHT_INCREASE" | "WEIGHT_DECREASE";
  probability_pct: number;
  expected_flow_usd_mn: number;
  expected_flow_cr: number;
  impact_days_to_cover: number;
  effective_date: string;
  rationale: string;
}

export interface MutualFundHoldingChange {
  fund_name: string;
  amc: string;
  action: "ENTERED" | "INCREASED" | "TRIMMED" | "EXITED";
  shares_delta_lakh: number;
  total_holding_value_cr: number;
  portfolio_weight_pct: number;
  month: string;
}

export interface RebalanceData {
  rebalances: IndexRebalanceCandidate[];
  top_fund_flows: MutualFundHoldingChange[];
}

export const SAMPLE_REBALANCE_DATA: RebalanceData = {
  rebalances: [
    {
      symbol: "ZOMATO",
      name: "Zomato Ltd",
      index_target: "NIFTY_50",
      action: "ADDITION",
      probability_pct: 94,
      expected_flow_usd_mn: 215,
      expected_flow_cr: 1805,
      impact_days_to_cover: 3.4,
      effective_date: "27 Sep 2026",
      rationale: "Eligible for F&O inclusion and meets 6-month average free-float market cap threshold.",
    },
    {
      symbol: "JIOFIN",
      name: "Jio Financial Services Ltd",
      index_target: "NIFTY_50",
      action: "ADDITION",
      probability_pct: 88,
      expected_flow_usd_mn: 185,
      expected_flow_cr: 1550,
      impact_days_to_cover: 2.8,
      effective_date: "27 Sep 2026",
      rationale: "Free float market cap exceeds threshold; high institutional turnover.",
    },
    {
      symbol: "BPCL",
      name: "Bharat Petroleum Corp Ltd",
      index_target: "NIFTY_50",
      action: "DELETION",
      probability_pct: 85,
      expected_flow_usd_mn: -120,
      expected_flow_cr: -1005,
      impact_days_to_cover: 4.2,
      effective_date: "27 Sep 2026",
      rationale: "Lowest free float rank in Nifty 50 universe.",
    },
  ],
  top_fund_flows: [
    {
      fund_name: "SBI Bluechip Fund",
      amc: "SBI Mutual Fund",
      action: "INCREASED",
      shares_delta_lakh: 14.5,
      total_holding_value_cr: 1420,
      portfolio_weight_pct: 4.8,
      month: "July 2026",
    },
    {
      fund_name: "HDFC Top 100 Fund",
      amc: "HDFC AMC",
      action: "ENTERED",
      shares_delta_lakh: 8.2,
      total_holding_value_cr: 810,
      portfolio_weight_pct: 2.9,
      month: "July 2026",
    },
    {
      fund_name: "Nippon India Large Cap Fund",
      amc: "Nippon Life India",
      action: "INCREASED",
      shares_delta_lakh: 5.1,
      total_holding_value_cr: 640,
      portfolio_weight_pct: 3.1,
      month: "July 2026",
    },
    {
      fund_name: "Kotak Flexicap Fund",
      amc: "Kotak Mahindra AMC",
      action: "TRIMMED",
      shares_delta_lakh: -3.4,
      total_holding_value_cr: 510,
      portfolio_weight_pct: 1.8,
      month: "July 2026",
    },
  ],
};

export function IndexRebalanceRadar({ data = SAMPLE_REBALANCE_DATA }: { data?: RebalanceData }) {
  const [activeTab, setActiveTab] = useState<"REBALANCE" | "FUNDS">("REBALANCE");

  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Layers className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Index Rebalancing Arbitrage &amp; Fund Flow Radar</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20">
                PASSIVE INFLOW PREDICTOR
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              MSCI, FTSE, and Nifty 50/Next 50 semi-annual rebalance forecasts with estimated institutional buying pressure.
            </p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-muted border border-border/60">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("REBALANCE");
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors press-scale ${
              activeTab === "REBALANCE"
                ? "bg-accent text-accent-contrast shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Index Rebalancing Inflow
          </button>
          <button
            type="button"
            onClick={() => {
              triggerHaptic("selection");
              setActiveTab("FUNDS");
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors press-scale ${
              activeTab === "FUNDS"
                ? "bg-accent text-accent-contrast shadow-xs"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            AMC Mutual Fund X-Ray
          </button>
        </div>
      </div>

      {activeTab === "REBALANCE" ? (
        /* Index Rebalance Matrix */
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {data.rebalances.map((item) => {
            const isAddition = item.action === "ADDITION" || item.action === "WEIGHT_INCREASE";
            return (
              <div
                key={item.symbol + item.index_target}
                className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col justify-between gap-3 hover:border-accent/50 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-text-primary">{item.symbol}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface border border-border text-text-secondary">
                        {item.index_target.replace("_", " ")}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                        isAddition ? "bg-gain/15 text-gain" : "bg-loss/15 text-loss"
                      }`}
                    >
                      {item.action}
                    </span>
                  </div>

                  <p className="text-xs text-text-secondary mt-1">{item.name}</p>

                  <div className="mt-3 p-2.5 rounded-lg bg-surface border border-border/60 flex flex-col gap-1.5 text-xs tabular-nums">
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Estimated Flow:</span>
                      <span className={`font-bold ${isAddition ? "text-gain" : "text-loss"}`}>
                        {isAddition ? "+" : ""}${item.expected_flow_usd_mn}M (₹{item.expected_flow_cr} Cr)
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Days to Cover:</span>
                      <span className="font-semibold text-text-primary">{item.impact_days_to_cover} days</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-text-muted">Probability:</span>
                      <span className="font-bold text-accent">{item.probability_pct}%</span>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-text-muted leading-relaxed border-t border-border/40 pt-2">
                  {item.rationale}
                </p>
              </div>
            );
          })}
        </div>
      ) : (
        /* Mutual Fund Scheme X-Ray */
        <div className="scroll-momentum-x rounded-lg border border-border bg-base overflow-hidden">
          <table className="w-full border-collapse text-xs tabular-nums">
            <thead>
              <tr className="border-b border-border bg-surface-muted/60 text-left text-text-muted text-[10px] uppercase">
                <th className="py-2 px-3">Mutual Fund Scheme</th>
                <th className="py-2 px-3">Asset Management Company</th>
                <th className="py-2 px-3 text-center">Action</th>
                <th className="py-2 px-3 text-right">Shares Delta</th>
                <th className="py-2 px-3 text-right">Holding Value</th>
                <th className="py-2 px-3 text-right">Fund Weight</th>
              </tr>
            </thead>
            <tbody>
              {data.top_fund_flows.map((fund, idx) => (
                <tr key={idx} className="border-b border-border/40 hover:bg-surface-elevated/60 transition-colors">
                  <td className="py-2.5 px-3 font-semibold text-text-primary">{fund.fund_name}</td>
                  <td className="py-2.5 px-3 text-text-secondary">{fund.amc}</td>
                  <td className="py-2.5 px-3 text-center font-mono">
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded font-bold uppercase ${
                        fund.action === "ENTERED" || fund.action === "INCREASED"
                          ? "bg-gain/15 text-gain"
                          : "bg-loss/15 text-loss"
                      }`}
                    >
                      {fund.action}
                    </span>
                  </td>
                  <td className={`py-2.5 px-3 text-right font-medium ${fund.shares_delta_lakh > 0 ? "text-gain" : "text-loss"}`}>
                    {fund.shares_delta_lakh > 0 ? `+${fund.shares_delta_lakh}` : fund.shares_delta_lakh} Lakh
                  </td>
                  <td className="py-2.5 px-3 text-right font-bold text-text-primary">
                    ₹{fund.total_holding_value_cr} Cr
                  </td>
                  <td className="py-2.5 px-3 text-right font-semibold text-accent">
                    {fund.portfolio_weight_pct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
