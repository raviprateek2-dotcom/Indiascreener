"use client";

import React, { useState } from "react";
import { DollarSign, TrendingUp, Sparkles, Layers, ArrowRight } from "lucide-react";

interface FlowNode {
  id: string;
  label: string;
  category: "ORIGIN" | "REGION" | "VEHICLE" | "SECTOR";
  amountUsd: string;
  amountInr?: string;
  sharePct?: number;
  flowTrend: "INFLOW" | "NEUTRAL" | "OUTFLOW";
  details: string;
  beneficiaries?: string[];
}

interface FlowLink {
  source: string;
  target: string;
  volumeUsd: string;
  intensity: number; // 1 to 5
}


  const originNodes: FlowNode[] = [
    {
      id: "central_banks",
      label: "Central Banks & Sovereign Wealth Funds",
      category: "ORIGIN",
      amountUsd: "$118.4T Universe",
      flowTrend: "INFLOW",
      details: "US Fed, PBOC, ECB, and Gulf SWFs (ADIA, PIF, QIA) managing global liquidity pipelines.",
    },
    {
      id: "global_pensions",
      label: "Global Pension & Endowment Funds",
      category: "ORIGIN",
      amountUsd: "$42.0T AUM",
      flowTrend: "INFLOW",
      details: "Long-horizon institutional asset managers (CPPIB, CalPERS, GPIF) allocating across emerging markets.",
    },
  ];

  const regionNodes: FlowNode[] = [
    {
      id: "us_markets",
      label: "US Capital Markets",
      category: "REGION",
      amountUsd: "$51.5T",
      sharePct: 43.5,
      flowTrend: "INFLOW",
      details: "Attracting global mega-cap tech liquidity and passive ETF rebalancing flows.",
    },
    {
      id: "europe_markets",
      label: "European Equities",
      category: "REGION",
      amountUsd: "$14.2T",
      sharePct: 12.0,
      flowTrend: "NEUTRAL",
      details: "Experiencing ECB rate-cut driven liquidity rotation into dividend cyclicals.",
    },
    {
      id: "asia_em_markets",
      label: "Asia & Emerging Markets",
      category: "REGION",
      amountUsd: "$32.4T",
      sharePct: 27.4,
      flowTrend: "INFLOW",
      details: "Primary destination for global diversification and secular economic growth seeking capital.",
    },
  ];

  const vehicleNodes: FlowNode[] = [
    {
      id: "india_fii",
      label: "Foreign Portfolio Investors (FII / FPI)",
      category: "VEHICLE",
      amountUsd: "$6.8B YTD Inflow",
      amountInr: "₹58k Cr",
      flowTrend: "INFLOW",
      details: "Active overseas institutional capital entering large-cap Indian indices and mega-caps.",
      beneficiaries: ["HDFC Bank", "ICICI Bank", "Infosys", "TCS", "Reliance"],
    },
    {
      id: "india_dii_sip",
      label: "Domestic DII Mutual Funds & SIPs",
      category: "VEHICLE",
      amountUsd: "$31.2B Annualized",
      amountInr: "₹23,500 Cr / month",
      flowTrend: "INFLOW",
      details: "Structural domestic retail cushion absorbing global risk-off volatility with steady net buying.",
      beneficiaries: ["Larsen & Toubro", "SBI", "M&M", "Bharti Airtel", "Tata Motors"],
    },
    {
      id: "india_fdi",
      label: "Foreign Direct Investment (FDI / PE)",
      category: "VEHICLE",
      amountUsd: "$71.0B Annual Inflow",
      amountInr: "₹5.9 Lakh Cr",
      flowTrend: "INFLOW",
      details: "Long-term capex in electronics (EMS), renewable energy, datacenter, and industrial hubs.",
      beneficiaries: ["Dixon Tech", "Tata Power", "Siemens India", "Adani Ports"],
    },
  ];

  const sectorNodes: FlowNode[] = [
    {
      id: "sector_bfsi",
      label: "Banking & Financial Services",
      category: "SECTOR",
      amountUsd: "28.4% Allocation",
      amountInr: "₹116 Lakh Cr",
      flowTrend: "INFLOW",
      details: "Top FII destination: Credit growth compounders, high CASA franchises, and private corporate lenders.",
      beneficiaries: ["HDFCBANK", "ICICIBANK", "SBIN", "AXISBANK", "KOTAKBANK"],
    },
    {
      id: "sector_it",
      label: "IT & Tech Exporters",
      category: "SECTOR",
      amountUsd: "14.2% Allocation",
      amountInr: "₹58 Lakh Cr",
      flowTrend: "INFLOW",
      details: "Direct US tech budget beneficiaries: Cloud migration, generative AI integration, and BFSI consulting.",
      beneficiaries: ["TCS", "INFY", "WIPRO", "HCLTECH", "TECHM"],
    },
    {
      id: "sector_infra",
      label: "Capital Goods & Infrastructure",
      category: "SECTOR",
      amountUsd: "12.5% Allocation",
      amountInr: "₹51 Lakh Cr",
      flowTrend: "INFLOW",
      details: "Sovereign capex compounders: Power T&D, defence indigenization, railways, and industrial robotics.",
      beneficiaries: ["LT", "BHEL", "SIEMENS", "ABB", "HAL"],
    },
    {
      id: "sector_energy",
      label: "Energy, Oil & Power",
      category: "SECTOR",
      amountUsd: "11.0% Allocation",
      amountInr: "₹45 Lakh Cr",
      flowTrend: "NEUTRAL",
      details: "Crude refining, renewable generation, gas distribution, and grid power transmission.",
      beneficiaries: ["RELIANCE", "ONGC", "NTPC", "POWERGRID", "TATAPOWER"],
    },
    {
      id: "sector_auto",
      label: "Automotive & Ancillaries",
      category: "SECTOR",
      amountUsd: "8.2% Allocation",
      amountInr: "₹34 Lakh Cr",
      flowTrend: "INFLOW",
      details: "Domestic consumption and export hubs: EV transition, commercial vehicles, and auto components.",
      beneficiaries: ["TATAMOTORS", "M&M", "MARUTI", "BHARATFORG", "BAJAJ-AUTO"],
    },
  ];

  const allNodes: FlowNode[] = [...originNodes, ...regionNodes, ...vehicleNodes, ...sectorNodes];

export const GlobalMoneyFlowDiagram: React.FC = () => {
  const [activeNodeId, setActiveNodeId] = useState<string>("india_fii");
  const activeNode = allNodes.find((n) => n.id === activeNodeId) || vehicleNodes[0];

  // Network connection links across tiers
  const flowLinks: FlowLink[] = [
    // Tier 1 -> Tier 2
    { source: "central_banks", target: "us_markets", volumeUsd: "$45T", intensity: 5 },
    { source: "central_banks", target: "asia_em_markets", volumeUsd: "$22T", intensity: 4 },
    { source: "central_banks", target: "europe_markets", volumeUsd: "$11T", intensity: 3 },
    { source: "global_pensions", target: "us_markets", volumeUsd: "$20T", intensity: 4 },
    { source: "global_pensions", target: "asia_em_markets", volumeUsd: "$14T", intensity: 4 },
    { source: "global_pensions", target: "europe_markets", volumeUsd: "$8T", intensity: 2 },

    // Tier 2 -> Tier 3
    { source: "us_markets", target: "india_fii", volumeUsd: "$4.2B", intensity: 4 },
    { source: "us_markets", target: "india_fdi", volumeUsd: "$28B", intensity: 4 },
    { source: "asia_em_markets", target: "india_fii", volumeUsd: "$2.6B", intensity: 3 },
    { source: "asia_em_markets", target: "india_dii_sip", volumeUsd: "$31B (Domestic)", intensity: 5 },
    { source: "europe_markets", target: "india_fdi", volumeUsd: "$18B", intensity: 3 },

    // Tier 3 -> Tier 4
    { source: "india_fii", target: "sector_bfsi", volumeUsd: "₹33k Cr", intensity: 5 },
    { source: "india_fii", target: "sector_it", volumeUsd: "₹16k Cr", intensity: 4 },
    { source: "india_dii_sip", target: "sector_bfsi", volumeUsd: "₹45k Cr", intensity: 5 },
    { source: "india_dii_sip", target: "sector_infra", volumeUsd: "₹32k Cr", intensity: 4 },
    { source: "india_dii_sip", target: "sector_auto", volumeUsd: "₹21k Cr", intensity: 3 },
    { source: "india_fdi", target: "sector_infra", volumeUsd: "₹1.8L Cr", intensity: 5 },
    { source: "india_fdi", target: "sector_energy", volumeUsd: "₹1.4L Cr", intensity: 4 },
    { source: "india_fdi", target: "sector_auto", volumeUsd: "₹85k Cr", intensity: 3 },
  ];

  // Helper to determine if a link connects to the active node
  const isLinkActive = (link: FlowLink) => {
    if (link.source === activeNodeId || link.target === activeNodeId) return true;
    // Check 2-degree propagation for deeper highlight
    const connectsDown = flowLinks.some((l) => l.source === activeNodeId && l.target === link.source);
    const connectsUp = flowLinks.some((l) => l.target === activeNodeId && l.source === link.target);
    return connectsDown || connectsUp;
  };

  return (
    <div
      data-testid="global-money-flow-diagram"
      className="rounded-2xl border border-surface-border bg-surface-bg-card p-6 md:p-8 shadow-xl space-y-6 relative overflow-hidden"
    >
      {/* Background Subtle Gradient Glow */}
      <div className="absolute top-0 right-1/4 w-96 h-96 bg-brand-primary/[0.04] rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-gain/[0.03] rounded-full blur-3xl pointer-events-none" />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border pb-5 relative z-10">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <DollarSign className="h-3.5 w-3.5" />
            <span>Interactive Capital Flow Architecture</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-surface-text-primary">
            Global Money Flow & Liquidity Transmission Diagram
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1 max-w-3xl leading-relaxed">
            Visualizing the multi-tier transmission conduits from $118T+ global institutional capital into Indian entry absorption channels and final listed NSE sector destinations. Click any node to trace its liquidity stream.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-gain/10 text-gain border border-gain/30 flex items-center gap-1.5 shadow-sm">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>India Net Absorption: +$77.8B Combined</span>
          </span>
        </div>
      </div>

      {/* Active Node Intelligence Synthesis Banner */}
      {activeNode && (
        <div className="rounded-xl border border-brand-primary/40 bg-brand-primary/[0.06] p-4 relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-brand-primary/10 border border-brand-primary/30 flex items-center justify-between p-2 shrink-0">
              <Sparkles className="h-full w-full text-brand-primary" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-extrabold uppercase px-2 py-0.5 rounded bg-brand-primary text-black">
                  {activeNode.category}
                </span>
                <span className="text-sm font-bold text-surface-text-primary">{activeNode.label}</span>
              </div>
              <p className="text-xs text-surface-text-secondary mt-1 leading-relaxed">
                {activeNode.details}
              </p>
            </div>
          </div>

          <div className="shrink-0 flex items-center gap-4 text-right pl-4 border-l border-surface-border">
            <div>
              <div className="text-[10px] text-surface-text-muted uppercase font-bold">Capital Volume</div>
              <div className="text-base font-extrabold text-brand-primary">{activeNode.amountUsd}</div>
              {activeNode.amountInr && (
                <div className="text-[11px] text-surface-text-muted font-mono">{activeNode.amountInr}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Visual SVG Flow Diagram & Node Pipeline */}
      <div className="relative z-10 space-y-4">
        {/* Tier Stage Headers */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs font-extrabold text-surface-text-muted uppercase tracking-wider">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-accent" />
            <span>Tier 1 • Capital Origin</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-info" />
            <span>Tier 2 • Regional Split</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-brand-primary" />
            <span>Tier 3 • India Entry Channel</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-gain" />
            <span>Tier 4 • NSE Sector Targets</span>
          </div>
        </div>

        {/* 4-Tier Interactive Node Columns */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          {/* Tier 1: Capital Origin */}
          <div className="space-y-3">
            {originNodes.map((node) => {
              const isSelected = activeNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setActiveNodeId(node.id)}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-200 ${
                    isSelected
                      ? "border-accent bg-accent/15 shadow-lg ring-2 ring-accent/40 translate-x-1"
                      : "border-surface-border bg-surface-bg-subtle/70 hover:bg-surface-bg-subtle hover:border-surface-border"
                  }`}
                >
                  <div className="text-xs font-bold text-surface-text-primary leading-snug">
                    {node.label}
                  </div>
                  <div className="text-sm font-extrabold text-accent mt-2 font-mono">
                    {node.amountUsd}
                  </div>
                  <div className="text-[10px] text-surface-text-muted mt-1 flex items-center justify-between">
                    <span>Global Reserve Pool</span>
                    <ArrowRight className="h-3 w-3 opacity-60" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tier 2: Regional Reallocation */}
          <div className="space-y-3">
            {regionNodes.map((node) => {
              const isSelected = activeNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setActiveNodeId(node.id)}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-200 ${
                    isSelected
                      ? "border-info bg-info/15 shadow-lg ring-2 ring-info/40 translate-x-1"
                      : "border-surface-border bg-surface-bg-subtle/70 hover:bg-surface-bg-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-surface-text-primary leading-snug">
                      {node.label}
                    </span>
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-surface-bg-card border border-surface-border text-info">
                      {node.sharePct}%
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-surface-text-primary mt-2 font-mono">
                    {node.amountUsd}
                  </div>
                  <div className="text-[10px] text-surface-text-muted mt-1 flex items-center justify-between">
                    <span>Global Pool Share</span>
                    <ArrowRight className="h-3 w-3 opacity-60" />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tier 3: India Absorption Vehicles */}
          <div className="space-y-3">
            {vehicleNodes.map((node) => {
              const isSelected = activeNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setActiveNodeId(node.id)}
                  className={`p-4 rounded-xl border text-left cursor-pointer transition-all duration-200 ${
                    isSelected
                      ? "border-brand-primary bg-brand-primary/20 shadow-lg ring-2 ring-brand-primary/50 translate-x-1"
                      : "border-brand-primary/30 bg-brand-primary/[0.04] hover:bg-brand-primary/[0.08]"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-surface-text-primary leading-snug">
                      {node.label}
                    </span>
                    <span className="text-[9px] font-extrabold px-1.5 py-0.5 rounded bg-brand-primary text-black">
                      INDIA ENTRY
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-brand-primary mt-2 font-mono">
                    {node.amountUsd}
                  </div>
                  <div className="text-[11px] font-bold text-surface-text-muted font-mono mt-0.5">
                    {node.amountInr}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Tier 4: Listed Target Sectors */}
          <div className="space-y-2.5">
            {sectorNodes.map((node) => {
              const isSelected = activeNodeId === node.id;
              return (
                <div
                  key={node.id}
                  onClick={() => setActiveNodeId(node.id)}
                  className={`p-3 rounded-xl border text-left cursor-pointer transition-all duration-200 ${
                    isSelected
                      ? "border-gain bg-gain/15 shadow-lg ring-2 ring-gain/40 translate-x-1"
                      : "border-surface-border bg-surface-bg-subtle/70 hover:bg-surface-bg-subtle"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-surface-text-primary leading-snug">
                      {node.label}
                    </span>
                    <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-gain/10 text-gain border border-gain/20">
                      {node.amountUsd.split(" ")[0]}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-surface-text-secondary mt-1 font-mono">
                    {node.amountInr}
                  </div>
                  {node.beneficiaries && (
                    <div className="text-[10px] text-surface-text-muted mt-1 truncate">
                      Proxies: <span className="font-semibold text-surface-text-primary">{node.beneficiaries.slice(0, 3).join(", ")}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* SVG Interactive Ribbon Conduits Visualizer (Visible on Desktop) */}
      <div className="hidden lg:block relative z-10 pt-2 border-t border-surface-border/60">
        <div className="text-[11px] font-extrabold text-surface-text-muted uppercase tracking-wider mb-2 flex items-center justify-between">
          <span>Active Liquidity Conduits & Flow Intensity</span>
          <span className="text-brand-primary flex items-center gap-1 font-semibold normal-case">
            <Layers className="h-3 w-3" /> Live Active Path Traced: {activeNode.label}
          </span>
        </div>

        <div className="p-4 rounded-xl border border-surface-border bg-surface-bg-subtle/40 overflow-hidden">
          <svg viewBox="0 0 800 120" className="w-full h-24 select-none">
            <defs>
              <linearGradient id="flow-grad-primary" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgb(245 158 11)" stopOpacity="0.8" />
                <stop offset="100%" stopColor="rgb(52 211 153)" stopOpacity="0.9" />
              </linearGradient>
              <linearGradient id="flow-grad-dim" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="rgb(48 54 61)" stopOpacity="0.3" />
                <stop offset="100%" stopColor="rgb(48 54 61)" stopOpacity="0.15" />
              </linearGradient>
            </defs>

            {/* Bezier Conduit Streams */}
            {flowLinks.map((link, idx) => {
              const active = isLinkActive(link);
              // Calculate tier positions: Tier 1 (40), Tier 2 (280), Tier 3 (520), Tier 4 (760)
              let x1 = 40;
              let x2 = 280;
              if (link.source.startsWith("us_") || link.source.startsWith("europe_") || link.source.startsWith("asia_")) {
                x1 = 280;
                x2 = 520;
              } else if (link.source.startsWith("india_")) {
                x1 = 520;
                x2 = 760;
              }

              const y1 = 20 + (idx % 4) * 25;
              const y2 = 20 + ((idx + 2) % 4) * 25;
              const cx1 = x1 + (x2 - x1) * 0.5;
              const cx2 = x2 - (x2 - x1) * 0.5;

              return (
                <g key={`${link.source}-${link.target}`}>
                  <path
                    d={`M ${x1} ${y1} C ${cx1} ${y1}, ${cx2} ${y2}, ${x2} ${y2}`}
                    fill="none"
                    stroke={active ? "url(#flow-grad-primary)" : "url(#flow-grad-dim)"}
                    strokeWidth={active ? link.intensity * 1.5 : 1}
                    strokeDasharray={active ? "6 4" : undefined}
                    className={active ? "animate-pulse" : ""}
                  />
                  {active && (
                    <circle cx={(x1 + x2) / 2} cy={(y1 + y2) / 2} r="3" fill="rgb(245 158 11)" />
                  )}
                </g>
              );
            })}

            {/* Tier Milestone Anchor Nodes */}
            <circle cx="40" cy="60" r="6" fill="rgb(245 158 11)" />
            <text x="40" y="85" textAnchor="middle" className="text-[9px] font-bold fill-surface-text-muted">Origin</text>

            <circle cx="280" cy="60" r="6" fill="rgb(56 189 248)" />
            <text x="280" y="85" textAnchor="middle" className="text-[9px] font-bold fill-surface-text-muted">Region</text>

            <circle cx="520" cy="60" r="7" fill="rgb(245 158 11)" />
            <text x="520" y="85" textAnchor="middle" className="text-[9px] font-bold fill-brand-primary">India Inflow</text>

            <circle cx="760" cy="60" r="6" fill="rgb(52 211 153)" />
            <text x="760" y="85" textAnchor="middle" className="text-[9px] font-bold fill-surface-text-muted">Sectors</text>
          </svg>
        </div>
      </div>
    </div>
  );
};
