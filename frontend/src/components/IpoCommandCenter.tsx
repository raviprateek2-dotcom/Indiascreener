"use client";

import React, { useState } from "react";
import { Sparkles, AlertTriangle } from "lucide-react";
import { formatPercent } from "@/lib/format";
import { triggerHaptic } from "@/lib/haptics";

export interface IpoOpportunity {
  symbol: string;
  name: string;
  issue_size_cr: number;
  price_band_min: number;
  price_band_max: number;
  gmp_price: number;
  gmp_percent: number;
  open_date: string;
  close_date: string;
  listing_date: string;
  status: "UPCOMING" | "OPEN" | "CLOSED" | "LISTED";
  subscription: {
    qib_x: number;
    nii_x: number;
    retail_x: number;
    total_x: number;
  };
  anchor_lock_in: {
    lock_in_30d_date: string;
    lock_in_30d_shares_cr: number;
    lock_in_90d_date: string;
    lock_in_90d_shares_cr: number;
    days_to_30d: number;
    days_to_90d: number;
  };
  pe_multiple: number;
  peer_avg_pe: number;
  verdict: "SUBSCRIBE" | "NEUTRAL" | "AVOID";
  highlights: string[];
}

export const SAMPLE_IPOS: IpoOpportunity[] = [
  {
    symbol: "BAJAJHFL",
    name: "Bajaj Housing Finance Ltd",
    issue_size_cr: 6560,
    price_band_min: 66,
    price_band_max: 70,
    gmp_price: 78,
    gmp_percent: 111.4,
    open_date: "09 Sep 2026",
    close_date: "11 Sep 2026",
    listing_date: "16 Sep 2026",
    status: "LISTED",
    subscription: {
      qib_x: 209.3,
      nii_x: 41.5,
      retail_x: 7.4,
      total_x: 63.6,
    },
    anchor_lock_in: {
      lock_in_30d_date: "16 Oct 2026",
      lock_in_30d_shares_cr: 12.4,
      lock_in_90d_date: "16 Dec 2026",
      lock_in_90d_shares_cr: 12.4,
      days_to_30d: 43,
      days_to_90d: 104,
    },
    pe_multiple: 28.4,
    peer_avg_pe: 34.2,
    verdict: "SUBSCRIBE",
    highlights: ["Strong parentage of Bajaj Group", "Industry-leading asset quality (GNPA < 0.3%)", "Robust AUM CAGR of 31%"],
  },
  {
    symbol: "PREMIEREN",
    name: "Premier Energies Ltd",
    issue_size_cr: 2830,
    price_band_min: 427,
    price_band_max: 450,
    gmp_price: 430,
    gmp_percent: 95.5,
    open_date: "27 Aug 2026",
    close_date: "29 Aug 2026",
    listing_date: "03 Sep 2026",
    status: "LISTED",
    subscription: {
      qib_x: 216.7,
      nii_x: 50.0,
      retail_x: 7.7,
      total_x: 74.4,
    },
    anchor_lock_in: {
      lock_in_30d_date: "03 Oct 2026",
      lock_in_30d_shares_cr: 4.8,
      lock_in_90d_date: "03 Dec 2026",
      lock_in_90d_shares_cr: 4.8,
      days_to_30d: 30,
      days_to_90d: 91,
    },
    pe_multiple: 22.1,
    peer_avg_pe: 48.6,
    verdict: "SUBSCRIBE",
    highlights: ["Integrated solar cell & module manufacturer", "Order book 1.6x FY26 revenue", "Key beneficiary of ALMM & PLI scheme"],
  },
  {
    symbol: "ECOSIND",
    name: "Ecos (India) Mobility & Hospitality",
    issue_size_cr: 601,
    price_band_min: 318,
    price_band_max: 334,
    gmp_price: 155,
    gmp_percent: 46.4,
    open_date: "28 Aug 2026",
    close_date: "30 Aug 2026",
    listing_date: "04 Sep 2026",
    status: "LISTED",
    subscription: {
      qib_x: 136.8,
      nii_x: 71.2,
      retail_x: 19.8,
      total_x: 64.2,
    },
    anchor_lock_in: {
      lock_in_30d_date: "04 Oct 2026",
      lock_in_30d_shares_cr: 1.1,
      lock_in_90d_date: "04 Dec 2026",
      lock_in_90d_shares_cr: 1.1,
      days_to_30d: 31,
      days_to_90d: 92,
    },
    pe_multiple: 32.5,
    peer_avg_pe: 31.0,
    verdict: "NEUTRAL",
    highlights: ["Largest corporate chauffeur-car rental in India", "Pure OFS (no fresh growth capital)", "Asset-light fleet model"],
  },
];

export function IpoCommandCenter({ ipos = SAMPLE_IPOS }: { ipos?: IpoOpportunity[] }) {
  const [filter, setFilter] = useState<"ALL" | "OPEN" | "LISTED">("ALL");
  const [selectedSymbol, setSelectedSymbol] = useState<string>(ipos[0]?.symbol || "");

  const filteredIpos = ipos.filter((ipo) => {
    if (filter === "ALL") return true;
    return ipo.status === filter;
  });

  const activeIpo = ipos.find((i) => i.symbol === selectedSymbol) || ipos[0];

  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Sparkles className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>IPO &amp; Primary Market Intelligence</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                LIVE GMP &amp; LOCK-IN
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Real-time Grey Market Premium, subscription demand multipliers, and anchor supply cliffs.
            </p>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-muted border border-border/60">
          {(["ALL", "OPEN", "LISTED"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setFilter(f);
              }}
              className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors press-scale ${
                filter === f
                  ? "bg-accent text-accent-contrast shadow-xs"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Grid: IPO List Cards + Deep Dive Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left Column: IPO Roster Cards */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {filteredIpos.map((ipo) => {
            const isSelected = ipo.symbol === activeIpo.symbol;
            return (
              <div
                key={ipo.symbol}
                onClick={() => {
                  triggerHaptic("light");
                  setSelectedSymbol(ipo.symbol);
                }}
                className={`p-3.5 rounded-lg border transition-all cursor-pointer press-scale ${
                  isSelected
                    ? "bg-surface-elevated border-accent/60 shadow-md shadow-accent/5"
                    : "bg-surface-muted/40 border-border/70 hover:border-border hover:bg-surface-elevated/50"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-text-primary">{ipo.symbol}</span>
                      <span
                        className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold uppercase ${
                          ipo.status === "OPEN"
                            ? "bg-gain/15 text-gain"
                            : ipo.status === "LISTED"
                            ? "bg-info/15 text-info"
                            : "bg-surface-muted text-text-muted"
                        }`}
                      >
                        {ipo.status}
                      </span>
                    </div>
                    <p className="text-xs text-text-secondary truncate max-w-[200px] mt-0.5">{ipo.name}</p>
                  </div>

                  {/* GMP Badge */}
                  <div className="text-right tabular-nums">
                    <span className="text-[11px] font-bold text-gain">+{formatPercent(ipo.gmp_percent)}</span>
                    <p className="text-[10px] text-text-muted">GMP: ₹{ipo.gmp_price}</p>
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-border/40 grid grid-cols-3 gap-2 text-center text-xs tabular-nums">
                  <div>
                    <p className="text-[10px] text-text-muted">Issue Size</p>
                    <p className="font-semibold text-text-primary">₹{ipo.issue_size_cr} Cr</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-text-muted">Price Band</p>
                    <p className="font-semibold text-text-primary">₹{ipo.price_band_min}-{ipo.price_band_max}</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-text-muted">Subscribed</p>
                    <p className="font-bold text-accent">{ipo.subscription.total_x}x</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Column: Active IPO Detail Teardown */}
        {activeIpo && (
          <div className="lg:col-span-7 flex flex-col gap-4 p-4 rounded-xl border border-border/80 bg-surface-elevated/40">
            {/* Header Strip */}
            <div className="flex items-center justify-between gap-3 border-b border-border/60 pb-3">
              <div>
                <h4 className="font-display font-bold text-base text-text-primary">{activeIpo.name}</h4>
                <p className="text-xs text-text-secondary">
                  Listing Date: <span className="font-semibold text-text-primary">{activeIpo.listing_date}</span>
                </p>
              </div>
              <div
                className={`px-3 py-1 rounded-md text-xs font-bold font-mono ${
                  activeIpo.verdict === "SUBSCRIBE"
                    ? "bg-gain/20 text-gain border border-gain/30"
                    : activeIpo.verdict === "NEUTRAL"
                    ? "bg-accent/20 text-accent border border-accent/30"
                    : "bg-loss/20 text-loss border border-loss/30"
                }`}
              >
                {activeIpo.verdict}
              </div>
            </div>

            {/* Subscription Demand Matrix */}
            <div>
              <p className="text-[11px] font-mono uppercase tracking-widest text-text-muted mb-2 font-semibold">
                Institutional &amp; Retail Subscription Demand
              </p>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">QIB (Inst.)</p>
                  <p className="text-sm font-black text-text-primary tabular-nums">{activeIpo.subscription.qib_x}x</p>
                </div>
                <div className="p-2 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">NII / HNI</p>
                  <p className="text-sm font-black text-text-primary tabular-nums">{activeIpo.subscription.nii_x}x</p>
                </div>
                <div className="p-2 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">Retail</p>
                  <p className="text-sm font-black text-text-primary tabular-nums">{activeIpo.subscription.retail_x}x</p>
                </div>
                <div className="p-2 rounded-lg bg-accent/10 border border-accent/30">
                  <p className="text-[10px] text-accent font-semibold">Total Book</p>
                  <p className="text-sm font-black text-accent tabular-nums">{activeIpo.subscription.total_x}x</p>
                </div>
              </div>
            </div>

            {/* Anchor Investor Lock-In Cliff Alert */}
            <div className="p-3.5 rounded-lg bg-base border border-border/80 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-accent">
                <AlertTriangle className="w-4 h-4" />
                <span className="text-xs font-bold uppercase font-mono">Anchor Investor Lock-In Expiry Radar</span>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">
                Anticipate institutional supply overhang when early anchor funds unlock:
              </p>
              <div className="grid grid-cols-2 gap-3 mt-1 text-xs">
                <div className="p-2.5 rounded bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">30-Day Lock-In (50% Anchor)</p>
                  <p className="font-bold text-text-primary">{activeIpo.anchor_lock_in.lock_in_30d_date}</p>
                  <p className="text-[10px] text-accent font-mono mt-0.5">
                    {activeIpo.anchor_lock_in.days_to_30d} days left ({activeIpo.anchor_lock_in.lock_in_30d_shares_cr} Cr shares)
                  </p>
                </div>
                <div className="p-2.5 rounded bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">90-Day Lock-In (Remaining 50%)</p>
                  <p className="font-bold text-text-primary">{activeIpo.anchor_lock_in.lock_in_90d_date}</p>
                  <p className="text-[10px] text-text-muted font-mono mt-0.5">
                    {activeIpo.anchor_lock_in.days_to_90d} days left ({activeIpo.anchor_lock_in.lock_in_90d_shares_cr} Cr shares)
                  </p>
                </div>
              </div>
            </div>

            {/* Valuation vs Peer Benchmark */}
            <div className="flex items-center justify-between p-3 rounded-lg bg-surface border border-border/60 text-xs">
              <div>
                <span className="text-text-muted">IPO Asking P/E: </span>
                <span className="font-bold text-text-primary tabular-nums">{activeIpo.pe_multiple}x</span>
              </div>
              <div>
                <span className="text-text-muted">Sector Peer Avg P/E: </span>
                <span className="font-bold text-text-primary tabular-nums">{activeIpo.peer_avg_pe}x</span>
              </div>
              <span className={`font-semibold ${activeIpo.pe_multiple < activeIpo.peer_avg_pe ? "text-gain" : "text-accent"}`}>
                {activeIpo.pe_multiple < activeIpo.peer_avg_pe ? "Discounted vs Peers" : "Premium Valuation"}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
