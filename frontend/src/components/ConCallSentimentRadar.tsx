"use client";

import React from "react";
import { Mic, CheckCircle2, MessageSquare } from "lucide-react";

export interface ConCallTheme {
  topic: string;
  mentionCount: number;
  sentiment: "BULLISH" | "NEUTRAL" | "CAUTIOUS";
  executiveQuote: string;
}

export interface GuidanceItem {
  quarter: string;
  metric: string;
  guidedTarget: string;
  actualDelivered: string;
  verdict: "BEAT" | "MET" | "MISSED";
}

export interface ConCallSentimentData {
  symbol: string;
  company_name: string;
  current_quarter: string;
  overall_management_tone: "CONFIDENT" | "BALANCED" | "DEFENSIVE";
  key_themes: ConCallTheme[];
  guidance_track_record: GuidanceItem[];
}

export const SAMPLE_CONCALL_DATA: ConCallSentimentData = {
  symbol: "TCS",
  company_name: "Tata Consultancy Services Ltd",
  current_quarter: "Q3 FY26",
  overall_management_tone: "CONFIDENT",
  key_themes: [
    {
      topic: "Generative AI Deal Pipeline",
      mentionCount: 38,
      sentiment: "BULLISH",
      executiveQuote: "Our GenAI pipeline doubled this quarter to $1.2B with over 150 enterprise engagements moving into production scaling.",
    },
    {
      topic: "North America BFS Demand",
      mentionCount: 24,
      sentiment: "BULLISH",
      executiveQuote: "Decision cycles in US banking and insurance have accelerated, with discretionary tech spend seeing sequential revival.",
    },
    {
      topic: "Operating Margin Corridors",
      mentionCount: 19,
      sentiment: "NEUTRAL",
      executiveQuote: "We remain confident of defending our 26-28% medium-term margin aspiration despite annual wage revisions.",
    },
    {
      topic: "Employee Attrition & Utilization",
      mentionCount: 12,
      sentiment: "BULLISH",
      executiveQuote: "LTM attrition declined to 12.3%, well within our comfort band, allowing utilization optimization.",
    },
  ],
  guidance_track_record: [
    { quarter: "Q3 FY26", metric: "EBIT Margin", guidedTarget: "25.0% - 25.5%", actualDelivered: "25.3%", verdict: "MET" },
    { quarter: "Q2 FY26", metric: "Constant Currency Growth", guidedTarget: "1.5% - 2.0% QoQ", actualDelivered: "2.2% QoQ", verdict: "BEAT" },
    { quarter: "Q1 FY26", metric: "Large Deal TCV", guidedTarget: "$8.0B - $9.0B", actualDelivered: "$9.2B", verdict: "BEAT" },
    { quarter: "Q4 FY25", metric: "EBIT Margin", guidedTarget: "26.0%", actualDelivered: "25.8%", verdict: "MET" },
  ],
};

export function ConCallSentimentRadar({
  data = SAMPLE_CONCALL_DATA,
}: {
  data?: ConCallSentimentData;
}) {
  return (
    <div className="w-full flex flex-col gap-5 rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-xs">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/70 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-accent/10 border border-accent/20">
            <Mic className="w-5 h-5 text-accent" />
          </div>
          <div>
            <h3 className="font-display font-bold text-lg text-text-primary flex items-center gap-2">
              <span>Earnings Call NLP Topic Radar &amp; Guidance Scorecard</span>
              <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-gain/10 text-gain border border-gain/20">
                {data.overall_management_tone} TONE
              </span>
            </h3>
            <p className="text-xs text-text-secondary">
              AI thematic frequency extraction from management transcripts and historical guidance execution credibility.
            </p>
          </div>
        </div>
      </div>

      {/* 2-Column Grid: Themes vs Guidance Execution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left 7 cols: Key Themes & Quotes */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          <span className="text-xs font-mono font-bold uppercase text-text-muted flex items-center gap-1.5">
            <MessageSquare className="w-3.5 h-3.5 text-accent" />
            Top Earnings Call Discussion Themes ({data.current_quarter})
          </span>

          <div className="flex flex-col gap-2.5">
            {data.key_themes.map((theme, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-surface-elevated/40 border border-border/70 flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-text-primary">{theme.topic}</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-muted border border-border/60 text-text-secondary">
                      {theme.mentionCount} mentions
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                        theme.sentiment === "BULLISH"
                          ? "bg-gain/15 text-gain"
                          : theme.sentiment === "CAUTIOUS"
                          ? "bg-loss/15 text-loss"
                          : "bg-surface-muted text-text-secondary"
                      }`}
                    >
                      {theme.sentiment}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-text-secondary italic leading-relaxed">
                  &ldquo;{theme.executiveQuote}&rdquo;
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Right 5 cols: Historical Guidance Credibility */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          <span className="text-xs font-mono font-bold uppercase text-text-muted flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-gain" />
            Management Guidance Delivery Track Record
          </span>

          <div className="flex flex-col gap-2">
            {data.guidance_track_record.map((item, idx) => (
              <div key={idx} className="p-3 rounded-xl bg-surface border border-border/60 flex items-center justify-between text-xs tabular-nums">
                <div className="flex flex-col">
                  <span className="font-bold text-text-primary">{item.metric} ({item.quarter})</span>
                  <span className="text-[10px] text-text-muted">Target: {item.guidedTarget}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono font-bold text-text-primary">{item.actualDelivered}</span>
                  <div>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded font-mono ${
                        item.verdict === "BEAT"
                          ? "bg-gain/15 text-gain"
                          : item.verdict === "MET"
                          ? "bg-accent/15 text-accent"
                          : "bg-loss/15 text-loss"
                      }`}
                    >
                      {item.verdict}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-2.5 rounded-lg bg-gain/10 border border-gain/20 text-xs text-gain flex items-center gap-2 mt-auto">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-semibold text-[11px]">
              100% Management Guidance Credibility score over last 4 quarters.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
