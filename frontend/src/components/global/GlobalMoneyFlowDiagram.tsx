"use client";

import React, { useState } from "react";
import { DollarSign, TrendingUp } from "lucide-react";

interface FlowNode {
  id: string;
  label: string;
  category: "ORIGIN" | "REGION" | "VEHICLE" | "SECTOR";
  amountUsd: string;
  amountInr?: string;
  sharePct?: number;
  flowTrend: "INFLOW" | "NEUTRAL" | "OUTFLOW";
  details: string;
}

export const GlobalMoneyFlowDiagram: React.FC = () => {
  const [activeNodeId, setActiveNodeId] = useState<string>("india_fii");

  const originNodes: FlowNode[] = [
    { id: "central_banks", label: "Central Banks & Sovereign Wealth Funds", category: "ORIGIN", amountUsd: "$118.4T Universe", flowTrend: "INFLOW", details: "US Fed, PBOC, ECB, and Gulf SWFs managing global liquidity pipelines." },
    { id: "global_pensions", label: "Global Pension & Endowment Funds", category: "ORIGIN", amountUsd: "$42.0T AUM", flowTrend: "INFLOW", details: "Long-horizon institutional asset managers allocating across emerging markets." },
  ];

  const regionNodes: FlowNode[] = [
    { id: "us_markets", label: "US Capital Markets", category: "REGION", amountUsd: "$51.5T", sharePct: 43.5, flowTrend: "INFLOW", details: "Attracting 60%+ of global mega-cap tech liquidity and passive ETF allocations." },
    { id: "europe_markets", label: "European Equities", category: "REGION", amountUsd: "$14.2T", sharePct: 12.0, flowTrend: "NEUTRAL", details: "Experiencing ECB rate-cut driven liquidity rotation into dividend cyclicals." },
    { id: "asia_em_markets", label: "Asia & Emerging Markets", category: "REGION", amountUsd: "$32.4T", sharePct: 27.4, flowTrend: "INFLOW", details: "Primary destination for global diversification and growth seeking capital." },
  ];

  const vehicleNodes: FlowNode[] = [
    { id: "india_fii", label: "Foreign Portfolio Investors (FII / FPI)", category: "VEHICLE", amountUsd: "$6.8B YTD Inflow", amountInr: "₹58k Cr", flowTrend: "INFLOW", details: "Active overseas institutional capital entering large-cap Indian indices." },
    { id: "india_dii_sip", label: "Domestic DII Mutual Funds & SIPs", category: "VEHICLE", amountUsd: "$31.2B Annualized", amountInr: "₹23,500 Cr / month", flowTrend: "INFLOW", details: "Structural domestic retail cushion absorbing global risk-off volatility." },
    { id: "india_fdi", label: "Foreign Direct Investment (FDI / PE)", category: "VEHICLE", amountUsd: "$71.0B Annual Inflow", amountInr: "₹5.9 Lakh Cr", flowTrend: "INFLOW", details: "Long-term capex in electronics (EMS), renewable energy, and infrastructure." },
  ];

  const sectorNodes: FlowNode[] = [
    { id: "sector_bfsi", label: "Banking & Financial Services", category: "SECTOR", amountUsd: "28.4% Allocation", amountInr: "₹116 Lakh Cr", flowTrend: "INFLOW", details: "Top FII destination: HDFC Bank, ICICI Bank, SBI, Axis Bank, Kotak." },
    { id: "sector_it", label: "IT & Tech Exporters", category: "SECTOR", amountUsd: "14.2% Allocation", amountInr: "₹58 Lakh Cr", flowTrend: "INFLOW", details: "Direct US tech budget beneficiaries: TCS, Infosys, Wipro, HCL Tech." },
    { id: "sector_infra", label: "Capital Goods & Infrastructure", category: "SECTOR", amountUsd: "12.5% Allocation", amountInr: "₹51 Lakh Cr", flowTrend: "INFLOW", details: "Sovereign capex compounders: Larsen & Toubro, BHEL, Siemens India." },
    { id: "sector_energy", label: "Energy, Oil & Power", category: "SECTOR", amountUsd: "11.0% Allocation", amountInr: "₹45 Lakh Cr", flowTrend: "NEUTRAL", details: "Global crude and renewable utilities: Reliance, ONGC, NTPC, PowerGrid." },
    { id: "sector_auto", label: "Automotive & Ancillaries", category: "SECTOR", amountUsd: "8.2% Allocation", amountInr: "₹34 Lakh Cr", flowTrend: "INFLOW", details: "Domestic consumption and export hubs: Tata Motors, M&M, Bharat Forge." },
  ];

  const allNodes = [...originNodes, ...regionNodes, ...vehicleNodes, ...sectorNodes];
  const activeNode = allNodes.find((n) => n.id === activeNodeId) || vehicleNodes[0];

  return (
    <div className="rounded-2xl border border-surface-border/80 bg-surface-bg-card p-6 md:p-8 shadow-sm space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-surface-border/60 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-brand-primary mb-1">
            <DollarSign className="h-3.5 w-3.5" />
            <span>Interactive Capital Flow Architecture</span>
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-surface-text-primary">
            Global Money Flow & Liquidity Transmission Diagram
          </h2>
          <p className="text-sm text-surface-text-secondary mt-1">
            Visualizing the multi-tier pipeline from \$118T+ global liquidity into Indian absorption vehicles and final listed equity sectors.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-lg text-xs font-bold bg-gain/10 text-gain border border-gain/20 flex items-center gap-1.5">
            <TrendingUp className="h-3.5 w-3.5" />
            <span>India Net Liquidity: Strong Inflow</span>
          </span>
        </div>
      </div>

      {/* 4-Tier Interactive Visual Pipeline */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
        {/* Tier 1: Global Origin */}
        <div className="space-y-3">
          <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider flex items-center gap-1">
            <span>Tier 1 • Capital Origin</span>
          </div>
          <div className="space-y-2.5">
            {originNodes.map((node) => (
              <div
                key={node.id}
                onClick={() => setActiveNodeId(node.id)}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                  activeNodeId === node.id
                    ? "border-brand-primary bg-brand-primary/10 shadow-md ring-2 ring-brand-primary/40"
                    : "border-surface-border bg-surface-bg-subtle/50 hover:bg-surface-bg-subtle"
                }`}
              >
                <div className="text-xs font-bold text-surface-text-primary leading-tight">{node.label}</div>
                <div className="text-xs font-extrabold text-accent mt-1.5">{node.amountUsd}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Tier 2: Regional Reallocation */}
        <div className="space-y-3">
          <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider flex items-center gap-1">
            <span>Tier 2 • Regional Split</span>
          </div>
          <div className="space-y-2.5">
            {regionNodes.map((node) => (
              <div
                key={node.id}
                onClick={() => setActiveNodeId(node.id)}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                  activeNodeId === node.id
                    ? "border-brand-primary bg-brand-primary/10 shadow-md ring-2 ring-brand-primary/40"
                    : "border-surface-border bg-surface-bg-subtle/50 hover:bg-surface-bg-subtle"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-surface-text-primary leading-tight">{node.label}</span>
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-bg-card border border-surface-border text-surface-text-muted">
                    {node.sharePct}%
                  </span>
                </div>
                <div className="text-xs font-extrabold text-surface-text-primary mt-1.5">{node.amountUsd}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Tier 3: India Absorption Vehicles */}
        <div className="space-y-3">
          <div className="text-[11px] font-bold text-brand-primary uppercase tracking-wider flex items-center gap-1">
            <span>Tier 3 • India Entry Channel</span>
          </div>
          <div className="space-y-2.5">
            {vehicleNodes.map((node) => (
              <div
                key={node.id}
                onClick={() => setActiveNodeId(node.id)}
                className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all ${
                  activeNodeId === node.id
                    ? "border-brand-primary bg-brand-primary/15 shadow-md ring-2 ring-brand-primary/50"
                    : "border-brand-primary/40 bg-brand-primary/[0.03] hover:bg-brand-primary/[0.06]"
                }`}
              >
                <div className="text-xs font-bold text-surface-text-primary leading-tight">{node.label}</div>
                <div className="text-xs font-extrabold text-brand-primary mt-1.5">
                  {node.amountInr} ({node.amountUsd})
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Tier 4: Sector Destination */}
        <div className="space-y-3">
          <div className="text-[11px] font-bold text-surface-text-muted uppercase tracking-wider flex items-center gap-1">
            <span>Tier 4 • Sector Destination</span>
          </div>
          <div className="space-y-2.5">
            {sectorNodes.map((node) => (
              <div
                key={node.id}
                onClick={() => setActiveNodeId(node.id)}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  activeNodeId === node.id
                    ? "border-brand-primary bg-brand-primary/10 shadow-md ring-2 ring-brand-primary/40"
                    : "border-surface-border bg-surface-bg-subtle/50 hover:bg-surface-bg-subtle"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-surface-text-primary leading-tight truncate">{node.label}</span>
                </div>
                <div className="flex items-center justify-between mt-1 text-[11px]">
                  <span className="text-gain font-bold">{node.amountUsd}</span>
                  <span className="text-surface-text-muted font-medium">{node.amountInr}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Active Flow Node Detail Inspection Panel */}
      {activeNode && (
        <div className="rounded-xl border border-brand-primary/40 bg-surface-bg-subtle/70 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in-50 duration-200">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-brand-primary text-white">
                {activeNode.category}
              </span>
              <h3 className="text-sm font-bold text-surface-text-primary">{activeNode.label}</h3>
            </div>
            <p className="text-xs text-surface-text-secondary leading-relaxed">
              {activeNode.details}
            </p>
          </div>

          <div className="shrink-0 text-left sm:text-right border-t sm:border-t-0 sm:border-l border-surface-border/60 pt-2 sm:pt-0 sm:pl-4">
            <div className="text-[10px] text-surface-text-muted font-bold uppercase">Volume / Allocation</div>
            <div className="text-sm font-extrabold text-brand-primary mt-0.5">
              {activeNode.amountInr ? `${activeNode.amountInr} (${activeNode.amountUsd})` : activeNode.amountUsd}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
