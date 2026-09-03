"use client";

import React, { useState } from "react";
import { Play, Pause, Volume2, Calendar, FileText, CheckCircle } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";

export interface EarningsResultItem {
  symbol: string;
  company_name: string;
  result_date: string;
  quarter: string;
  revenue_cr: number;
  revenue_growth_yoy: number;
  revenue_consensus_beat: number; // percentage
  pat_cr: number;
  pat_growth_yoy: number;
  pat_consensus_beat: number; // percentage
  ebitda_margin_pct: number;
  margin_expansion_bps: number;
  verdict: "STRONG_BEAT" | "IN_LINE" | "MISS";
  flash_summary: string[];
  con_call?: {
    duration_min: number;
    audio_url: string;
    key_timestamps: {
      time_sec: number;
      label: string;
      speaker: string;
      quote: string;
    }[];
  };
}

export const SAMPLE_EARNINGS: EarningsResultItem[] = [
  {
    symbol: "TCS",
    company_name: "Tata Consultancy Services Ltd",
    result_date: "10 Jul 2026",
    quarter: "Q1 FY27",
    revenue_cr: 62613,
    revenue_growth_yoy: 5.4,
    revenue_consensus_beat: 1.2,
    pat_cr: 12040,
    pat_growth_yoy: 8.7,
    pat_consensus_beat: 2.1,
    ebitda_margin_pct: 24.7,
    margin_expansion_bps: 150,
    verdict: "STRONG_BEAT",
    flash_summary: [
      "Record TCV deal wins at $8.3 Billion driven by AI/Cloud transformation mandates.",
      "BFSI segment returned to positive sequential growth (+2.1% QoQ in constant currency).",
      "Operating margin expanded to 24.7% despite annual wage increments.",
    ],
    con_call: {
      duration_min: 52,
      audio_url: "https://example.com/audio/tcs-q1fy27.mp3",
      key_timestamps: [
        {
          time_sec: 240,
          label: "Generative AI Deal Pipeline",
          speaker: "K. Krithivasan (CEO)",
          quote: "Our AI pipeline has doubled to over $1.5B with over 150 active enterprise deployments.",
        },
        {
          time_sec: 780,
          label: "North America Demand Rebound",
          speaker: "Samir Seksaria (CFO)",
          quote: "Discretionary spend in US banking is thawing, leading to larger deal conversion cycles.",
        },
        {
          time_sec: 1420,
          label: "FY27 Full Year Margin Target",
          speaker: "Samir Seksaria (CFO)",
          quote: "We remain committed to operating in our aspirational 26-28% EBIT margin corridor.",
        },
      ],
    },
  },
  {
    symbol: "INFY",
    company_name: "Infosys Ltd",
    result_date: "18 Jul 2026",
    quarter: "Q1 FY27",
    revenue_cr: 39315,
    revenue_growth_yoy: 3.8,
    revenue_consensus_beat: 0.8,
    pat_cr: 6368,
    pat_growth_yoy: 7.1,
    pat_consensus_beat: 1.4,
    ebitda_margin_pct: 21.1,
    margin_expansion_bps: 40,
    verdict: "IN_LINE",
    flash_summary: [
      "Raised full-year constant currency revenue growth guidance to 4.0% - 5.0%.",
      "Large deal TCV was $4.1 Billion with 57% net new scope.",
      "Attrition stabilized at 12.7% (LTM basis).",
    ],
    con_call: {
      duration_min: 48,
      audio_url: "https://example.com/audio/infy-q1fy27.mp3",
      key_timestamps: [
        {
          time_sec: 310,
          label: "Guidance Upgrade Rationale",
          speaker: "Salil Parekh (CEO)",
          quote: "Strong momentum in Project Topaz and accelerated client cloud migrations gave us confidence to raise guidance.",
        },
        {
          time_sec: 1100,
          label: "Pricing Realization & Utilization",
          speaker: "Jayesh Sanghrajka (CFO)",
          quote: "Utilization excluding trainees rose to 85.3%, offsetting pricing pressures in legacy ADM.",
        },
      ],
    },
  },
];

export function EarningsSeasonCommandCenter({ results = SAMPLE_EARNINGS }: { results?: EarningsResultItem[] }) {
  const [selectedSymbol, setSelectedSymbol] = useState<string>(results[0]?.symbol || "");
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const activeResult = results.find((r) => r.symbol === selectedSymbol) || results[0];

  const handlePlayToggle = () => {
    triggerHaptic("light");
    setIsPlaying(!isPlaying);
  };

  const handleSeek = (sec: number) => {
    triggerHaptic("selection");
    setCurrentTimeSec(sec);
    setIsPlaying(true);
  };

  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Calendar className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Earnings Season Command Center</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-accent/15 text-accent border border-accent/30">
                BEAT/MISS &amp; CON-CALL AUDIO
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              Consensus surprise tracker, 60-second flash takeaways, and con-call audio with timestamped topic bookmarks.
            </p>
          </div>
        </div>

        {/* Company Selector */}
        <div className="flex items-center gap-1.5 p-1 rounded-lg bg-surface-muted border border-border/60">
          {results.map((r) => (
            <button
              key={r.symbol}
              type="button"
              onClick={() => {
                triggerHaptic("selection");
                setSelectedSymbol(r.symbol);
                setCurrentTimeSec(0);
                setIsPlaying(false);
              }}
              className={`px-3 py-1 text-xs font-bold font-mono rounded-md transition-colors press-scale ${
                selectedSymbol === r.symbol
                  ? "bg-accent text-accent-contrast shadow-xs"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {r.symbol}
            </button>
          ))}
        </div>
      </div>

      {activeResult && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Column: Financial Scorecard & Flash Takeaways */}
          <div className="lg:col-span-6 flex flex-col gap-4">
            {/* Header Metrics */}
            <div className="p-4 rounded-xl border border-border/70 bg-surface-elevated/40 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-display font-bold text-base text-text-primary">{activeResult.company_name}</h4>
                  <p className="text-xs text-text-muted">{activeResult.quarter} Results announced on {activeResult.result_date}</p>
                </div>
                <span
                  className={`px-2.5 py-1 rounded-md text-xs font-bold font-mono uppercase ${
                    activeResult.verdict === "STRONG_BEAT"
                      ? "bg-gain/20 text-gain border border-gain/30"
                      : "bg-info/20 text-info border border-info/30"
                  }`}
                >
                  {activeResult.verdict.replace("_", " ")}
                </span>
              </div>

              {/* 4 Metric Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center text-xs tabular-nums mt-1">
                <div className="p-2.5 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">Revenue</p>
                  <p className="font-bold text-text-primary">₹{activeResult.revenue_cr.toLocaleString("en-IN")} Cr</p>
                  <p className="text-[10px] text-gain font-semibold">+{activeResult.revenue_growth_yoy}% YoY</p>
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">Net Profit</p>
                  <p className="font-bold text-text-primary">₹{activeResult.pat_cr.toLocaleString("en-IN")} Cr</p>
                  <p className="text-[10px] text-gain font-semibold">+{activeResult.pat_growth_yoy}% YoY</p>
                </div>
                <div className="p-2.5 rounded-lg bg-surface border border-border/60">
                  <p className="text-[10px] text-text-muted">EBITDA Margin</p>
                  <p className="font-bold text-text-primary">{activeResult.ebitda_margin_pct}%</p>
                  <p className="text-[10px] text-gain font-semibold">+{activeResult.margin_expansion_bps} bps</p>
                </div>
                <div className="p-2.5 rounded-lg bg-accent/10 border border-accent/20">
                  <p className="text-[10px] text-accent font-semibold">PAT Beat %</p>
                  <p className="font-bold text-accent">+{activeResult.pat_consensus_beat}%</p>
                  <p className="text-[10px] text-text-muted">vs Consensus</p>
                </div>
              </div>
            </div>

            {/* 60-Second Flash Takeaways */}
            <div className="p-4 rounded-xl border border-border/70 bg-surface flex flex-col gap-2.5">
              <div className="flex items-center gap-2 text-text-primary">
                <FileText className="w-4 h-4 text-accent" />
                <span className="text-xs font-bold uppercase font-mono tracking-wider">60-Second Post-Earnings Flash Note</span>
              </div>
              <ul className="flex flex-col gap-2 text-xs text-text-secondary">
                {activeResult.flash_summary.map((point, idx) => (
                  <li key={idx} className="flex items-start gap-2 leading-relaxed">
                    <CheckCircle className="w-3.5 h-3.5 text-gain shrink-0 mt-0.5" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Right Column: Interactive Con-Call Audio Player */}
          {activeResult.con_call && (
            <div className="lg:col-span-6 flex flex-col gap-3 p-4 rounded-xl border border-border/80 bg-surface-elevated/40">
              <div className="flex items-center justify-between border-b border-border/60 pb-3">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded bg-accent/10 text-accent">
                    <Volume2 className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="font-mono font-bold text-xs uppercase tracking-wide text-text-primary">
                      Management Con-Call Audio Stream
                    </h4>
                    <p className="text-[10px] text-text-muted">Total Duration: {activeResult.con_call.duration_min} minutes</p>
                  </div>
                </div>

                {/* Play/Pause Button */}
                <button
                  type="button"
                  onClick={handlePlayToggle}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-accent text-accent-contrast font-bold text-xs press-scale"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? "Playing" : "Listen"}</span>
                </button>
              </div>

              {/* Clickable AI Topic Bookmarks */}
              <div className="flex flex-col gap-2">
                <p className="text-[10px] font-mono uppercase tracking-widest text-text-muted font-bold">
                  Click Timestamp to Jump to Topic
                </p>
                <div className="flex flex-col gap-2">
                  {activeResult.con_call.key_timestamps.map((ts, idx) => {
                    const isCurrent = currentTimeSec >= ts.time_sec && currentTimeSec < ts.time_sec + 300;
                    return (
                      <div
                        key={idx}
                        onClick={() => handleSeek(ts.time_sec)}
                        className={`p-3 rounded-lg border transition-all cursor-pointer press-scale flex flex-col gap-1 ${
                          isCurrent
                            ? "bg-accent/10 border-accent/60 shadow-xs"
                            : "bg-surface border-border/60 hover:border-border hover:bg-surface-elevated"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-muted text-accent">
                              {Math.floor(ts.time_sec / 60)}:{(ts.time_sec % 60).toString().padStart(2, "0")}
                            </span>
                            <span className="font-bold text-xs text-text-primary">{ts.label}</span>
                          </div>
                          <span className="text-[10px] text-text-muted">{ts.speaker}</span>
                        </div>
                        <p className="text-xs text-text-secondary italic mt-0.5 pl-2 border-l-2 border-accent/40">
                          &ldquo;{ts.quote}&rdquo;
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
