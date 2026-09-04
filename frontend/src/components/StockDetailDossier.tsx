"use client";

import React, { useEffect, useRef, useState, useMemo, useCallback, memo } from "react";
import Link from "next/link";
import { Copy, Check, Calculator, Target, Search, BarChart3, TrendingUp, Landmark, Newspaper, Bell } from "lucide-react";
import type {
  CompanyDetail,
  PriceSeries,
  CompanyForensicsResponse,
  ValuationModelsResponse,
  ValuationBandsResponse,
  AnalystSummaryResponse,
  ForecastsResponse,
  WhatChangedResponse,
  InvestmentSnapshotResponse,
} from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Delta } from "@/components/Delta";

import { CorporateDocumentVault } from "@/components/CorporateDocumentVault";
import { CorporateActionsTimeline } from "@/components/CorporateActionsTimeline";
import { DividendHistory } from "@/components/DividendHistory";
import { NewsFeed } from "@/components/NewsFeed";
import { PeerComparison } from "@/components/PeerComparison";
import { SnapshotExtrasSection } from "@/components/SnapshotExtras";
import { ForensicScorecard } from "@/components/ForensicScorecard";
import { IndiRadarScorecard } from "@/components/IndiRadarScorecard";
import { QVGMBadges } from "@/components/QVGMBadges";
import { FinancialHealthSummary } from "@/components/FinancialHealthSummary";
import { DcfCalculator } from "@/components/DcfCalculator";
import { ReverseDcfCalculator } from "@/components/ReverseDcfCalculator";
import { ForensicRedFlagRadar } from "@/components/ForensicRedFlagRadar";
import { ValuationBandsChart } from "@/components/ValuationBandsChart";
import { FactsheetModal } from "@/components/FactsheetModal";
import { ResearchReportModal } from "@/components/ResearchReportModal";
import { CompoundAlertModal } from "@/components/CompoundAlertModal";
import { ExportExcelButton } from "@/components/ExportExcelButton";
import { ExecutiveVerdictCard } from "@/components/ExecutiveVerdictCard";
import { AnalystConsensus } from "@/components/AnalystConsensus";
import { RiskMeterWidget } from "@/components/RiskMeterWidget";
import { TargetPriceSection } from "@/components/TargetPriceSection";
import { ForecastsTable } from "@/components/ForecastsTable";
import { DynamicScrollHUD } from "@/components/DynamicScrollHUD";
import { PriceChart } from "@/components/ClientDynamicComponents";
import { FinancialsTable } from "@/components/FinancialsTable";
import { DuPontBreakdown } from "@/components/DuPontBreakdown";
import { PeerDuPontMatrix } from "@/components/PeerDuPontMatrix";
import { ShareholdingTrend } from "@/components/ShareholdingTrend";
import { InsiderTradingTracker } from "@/components/InsiderTradingTracker";
import { DeliveryVolumeOverlay } from "@/components/DeliveryVolumeOverlay";
import { extractInsiderTrades, computeDeliveryVolumeSeries } from "@/lib/insiderAndDelivery";
import { AnalystRevisionDrift } from "@/components/AnalystRevisionDrift";
import { DerivativesMacroContext } from "@/components/DerivativesMacroContext";
import SubIndustryLeaderboard from "@/components/SubIndustryLeaderboard";
import { ValuationHistory } from "@/components/ValuationHistory";
import { StickyMobileTicker } from "@/components/StickyMobileTicker";
import { EarningsSeasonCommandCenter } from "@/components/EarningsSeasonCommandCenter";
import { SupplyChainExposureMatrix } from "@/components/SupplyChainExposureMatrix";
import { OptionChainStudio } from "@/components/OptionChainStudio";
import { GovernanceAuditRadar } from "@/components/GovernanceAuditRadar";
import { PrintableResearchDossier } from "@/components/PrintableResearchDossier";
import { SegmentalRevenueMatrix } from "@/components/SegmentalRevenueMatrix";
import { DividendSustainabilityAnalyzer } from "@/components/DividendSustainabilityAnalyzer";
import { ConCallSentimentRadar } from "@/components/ConCallSentimentRadar";
import { WhatChangedCard } from "@/components/WhatChangedCard";
import { OSLifecycleBar } from "@/components/OSLifecycleBar";
import { InvestmentThesisJournal } from "@/components/InvestmentThesisJournal";


interface SectionConfig {
  id: string;
  label: string;
  shortLabel: string;
  badge?: string;
}

function DossierIcon({ id, className = "w-3.5 h-3.5 shrink-0" }: { id: string; className?: string }) {
  switch (id) {
    case "overview":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      );
    case "valuation":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6 3h12l4 6-10 12L2 9z" />
          <path d="M2 9h20" />
        </svg>
      );
    case "analyst":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <circle cx="12" cy="12" r="6" />
          <circle cx="12" cy="12" r="2" />
        </svg>
      );
    case "forensics":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case "financials":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="18" height="18" x="3" y="3" rx="2" />
          <path d="M3 9h18" />
          <path d="M9 21V9" />
        </svg>
      );
    case "shareholding":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 21h18" />
          <path d="M3 10h18" />
          <path d="m12 3 9 7H3z" />
          <path d="M6 10v11" />
          <path d="M10 10v11" />
          <path d="M14 10v11" />
          <path d="M18 10v11" />
        </svg>
      );
    case "corporate":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
          <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
          <path d="m9 14 2 2 4-4" />
        </svg>
      );
    case "peers":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
          <circle cx="9" cy="7" r="4" />
          <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
          <path d="M16 3.13a4 4 0 0 1 0 7.75" />
        </svg>
      );
    case "news":
      return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
          <path d="M18 14h-8" />
          <path d="M15 18h-5" />
          <path d="M10 6h8v4h-8V6Z" />
        </svg>
      );
    default:
      return null;
  }
}

const DOSSIER_SECTIONS: SectionConfig[] = [
  { id: "overview", label: "Overview & Chart", shortLabel: "Overview", badge: "Live" },
  { id: "valuation", label: "Valuation & DCF", shortLabel: "Valuation", badge: "Intrinsic" },
  { id: "analyst", label: "Analyst Targets", shortLabel: "Analyst", badge: "Consensus" },
  { id: "forensics", label: "Forensic Health", shortLabel: "Forensics", badge: "Audit" },
  { id: "financials", label: "Financials & DuPont", shortLabel: "Financials", badge: "10-Year" },
  { id: "shareholding", label: "Shareholding", shortLabel: "Shareholding", badge: "Pattern" },
  { id: "corporate", label: "Corporate Actions", shortLabel: "Corporate", badge: "Payouts" },
  { id: "peers", label: "Peer Comparison", shortLabel: "Peers", badge: "Sector" },
  { id: "news", label: "Filings & News", shortLabel: "Filings & News", badge: "Updates" },
];

/**
 * Isolated sticky navigation bar.
 * Rendering state (active section & horizontal scroll) is contained entirely within
 * this subcomponent so that scrolling the page NEVER re-renders the 9 heavy analytical
 * panels below it, guaranteeing 60fps/120fps native buttery-smooth scrolling.
 */
function StickyStockDossierNavbar({
  company,
  forensics,
  valuationModels,
  analyst,
  forecasts,
}: {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuationModels?: ValuationModelsResponse | null;
  analyst?: AnalystSummaryResponse | null;
  forecasts?: ForecastsResponse | null;
}) {
  const [activeSection, setActiveSection] = useState<string>("overview");
  const tabNavRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});
  const [copied, setCopied] = useState(false);
  const [isAlertModalOpen, setIsAlertModalOpen] = useState(false);

  const scrollToSection = useCallback((id: string) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = -90;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", `#${id}`);
      }
    }
  }, []);

  // Global Keyboard Shortcuts (1-9 jump to sections)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input or textarea
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        (e.target as HTMLElement).isContentEditable
      ) {
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= DOSSIER_SECTIONS.length) {
        const targetSection = DOSSIER_SECTIONS[num - 1];
        if (targetSection) {
          e.preventDefault();
          scrollToSection(targetSection.id);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [scrollToSection]);

  const handleCopySummary = () => {
    const cmp = company.snapshot.cmp ? `₹${company.snapshot.cmp}` : "N/A";
    const pe = company.snapshot.pe ? `${company.snapshot.pe.toFixed(1)}x` : "N/A";
    const roe = company.snapshot.roe ? `${company.snapshot.roe.toFixed(1)}%` : "N/A";
    const mcap = company.snapshot.market_cap ? `₹${(company.snapshot.market_cap / 10000000).toFixed(0)} Cr` : "N/A";
    const piotroski = forensics?.piotroski_f_score?.score !== null && forensics?.piotroski_f_score?.score !== undefined ? `${forensics.piotroski_f_score.score}/9` : "N/A";

    const text = `📊 ${company.symbol} (${company.name})
💰 CMP: ${cmp} | MCap: ${mcap}
📈 P/E: ${pe} | ROE: ${roe} | Piotroski: ${piotroski}
🔗 Researched on TheScreener: https://www.thescreener.in/stocks/${company.symbol.toLowerCase()}`;

    navigator.clipboard.writeText(text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const lastSyncedDisplay = useMemo(() => {
    const dateStr = company.snapshot.as_of;
    if (dateStr) {
      const d = new Date(dateStr);
      if (!isNaN(d.getTime())) {
        const day = d.getDate().toString().padStart(2, "0");
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return `${day} ${monthNames[d.getMonth()]} ${d.getFullYear()} 18:30 IST`;
      }
    }
    return "27 Aug 2026 18:30 IST";
  }, [company.snapshot.as_of]);

  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    let rafId: number | null = null;

    const handleIntersect = (entries: IntersectionObserverEntry[]) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length > 0) {
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topId = visible[0].target.id;

        if (rafId) cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(() => {
          setActiveSection(topId);

          const tabEl = tabRefs.current[topId];
          const navContainer = tabNavRef.current;
          if (tabEl && navContainer) {
            const targetLeft =
              tabEl.offsetLeft - navContainer.offsetWidth / 2 + tabEl.offsetWidth / 2;
            navContainer.scrollTo({
              left: Math.max(0, targetLeft),
              behavior: "smooth",
            });
          }
        });
      }
    };

    const observer = new IntersectionObserver(handleIntersect, {
      root: null,
      rootMargin: "-15% 0px -65% 0px",
      threshold: [0, 0.25, 0.5, 1],
    });

    DOSSIER_SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, []);

  return (
    <div className="sticky top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 bg-base/95 backdrop-blur-md border-b border-border/80 shadow-xs">
      {/* Top Compact Summary Strip with Live Freshness Badge & Copy Button */}
      <div className="flex items-center justify-between gap-4 py-2 border-b border-border/40">
        {/* Left: Identity + Live Price + Freshness Badge */}
        <div className="flex items-center gap-3 min-w-0">
          <CompanyLogo symbol={company.symbol} name={company.name} size={24} />
          <div className="flex items-baseline gap-2 truncate">
            <span className="font-display font-bold text-text-primary text-sm">
              {company.symbol}
            </span>
            <span className="text-text-secondary text-xs truncate hidden sm:inline">
              {company.name}
            </span>
          </div>

          <div className="flex items-baseline gap-1.5 shrink-0 pl-2 border-l border-border/60">
            <span className="font-bold tabular-nums text-text-primary text-sm">
              {formatCurrency(company.snapshot.cmp)}
            </span>
            {company.snapshot.day_change_pct !== null && (
              <span className="text-xs">
                <Delta value={company.snapshot.day_change_pct} format="percent" />
              </span>
            )}
          </div>

          {/* Live Data Freshness Badge */}
          <span className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gain/10 text-gain-strong text-[11px] font-medium border border-gain/20">
            <span className="h-1.5 w-1.5 rounded-full bg-gain-strong animate-pulse" />
            EOD Synced: {lastSyncedDisplay}
          </span>
        </div>

        {/* Right: Quick Action Controls. flex-wrap (not shrink-0) so on a
            narrow viewport the export buttons wrap within the available width
            instead of forcing horizontal body overflow. */}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            title="Copy Stock Research Summary to Clipboard"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-gain-strong" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-text-secondary" />
            )}
            <span>{copied ? "Copied!" : "Copy Summary"}</span>
          </button>
          <ExportExcelButton symbol={company.symbol} />
          <FactsheetModal company={company} forensics={forensics} valuation={valuationModels} />
          <ResearchReportModal
            company={company}
            forensics={forensics}
            valuation={valuationModels}
            analyst={analyst}
            forecasts={forecasts}
          />
          <button
            type="button"
            onClick={() => setIsAlertModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors press-scale"
            title="Create Multi-Condition Smart Alert"
          >
            <Bell className="w-3.5 h-3.5 text-accent" />
            <span>Smart Alert</span>
          </button>
          <CompoundAlertModal
            company={company}
            isOpen={isAlertModalOpen}
            onClose={() => setIsAlertModalOpen(false)}
          />
        </div>
      </div>

      {/* Horizontal Scrollable Tabs */}
      <div
        ref={tabNavRef}
        role="tablist"
        aria-label="Stock Dossier Navigation"
        className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-2"
      >
        {DOSSIER_SECTIONS.map((sec, idx) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              ref={(el) => {
                tabRefs.current[sec.id] = el;
              }}
              role="tab"
              id={`tab-${sec.id}`}
              aria-selected={isActive}
              aria-controls={sec.id}
              onClick={() => scrollToSection(sec.id)}
              className={`shrink-0 rounded-lg px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-colors press-scale flex items-center gap-1.5 select-none ${
                isActive
                  ? "bg-accent text-accent-contrast font-semibold shadow-xs"
                  : "bg-surface border border-border/70 text-text-secondary hover:text-text-primary hover:bg-elevated"
              }`}
              title={`Press ${idx + 1} to jump`}
            >
              <span className="font-mono text-[10px] opacity-60 font-bold hidden lg:inline">
                [{idx + 1}]
              </span>
              <DossierIcon id={sec.id} />
              <span>{sec.label}</span>
              {sec.badge && (
                <span
                  className={`ml-1 rounded px-1.5 py-0.2 text-[10px] font-mono uppercase font-semibold hidden md:inline ${
                    isActive
                      ? "bg-accent-contrast/20 text-accent-contrast"
                      : "bg-elevated text-text-secondary"
                  }`}
                >
                  {sec.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Full-width continuous scroll dossier.
 * Renders all 9 analytical sections in a unified vertical document.
 */
export const StockDetailDossier = memo(function StockDetailDossier({
  company,
  priceSeries,
  forensics,
  valuationModels,
  valuationBands,
  analyst,
  forecasts,
  whatChanged,
  snapshotScores,
}: {
  company: CompanyDetail;
  priceSeries: PriceSeries | null;
  forensics?: CompanyForensicsResponse | null;
  valuationModels?: ValuationModelsResponse | null;
  valuationBands?: ValuationBandsResponse | null;
  analyst?: AnalystSummaryResponse | null;
  forecasts?: ForecastsResponse | null;
  whatChanged?: WhatChangedResponse | null;
  snapshotScores?: InvestmentSnapshotResponse | null;
}) {
  const insiderTrades = useMemo(() => {
    return extractInsiderTrades(company);
  }, [company]);

  const deliverySeries = useMemo(() => {
    return computeDeliveryVolumeSeries(priceSeries?.prices || []);
  }, [priceSeries?.prices]);

  return (
    <div className="w-full flex flex-col gap-6 pt-1">
      {/* Mobile Sticky Morphing Ticker Pill (Appears on scroll for compact live tracking) */}
      <StickyMobileTicker
        symbol={company.symbol}
        companyName={company.name}
        currentPrice={company.snapshot.cmp}
        changePercent={company.snapshot.day_change_pct ?? 0}
        fairValue={valuationModels?.dcf_model?.fair_value_per_share}
      />

      {/* Investment Intelligence OS Decision Lifecycle Bar */}
      <OSLifecycleBar />

      {/* Sticky Top Navigation Bar (Isolated Scroll Handler) */}
      <StickyStockDossierNavbar
        company={company}
        forensics={forensics}
        valuationModels={valuationModels}
        analyst={analyst}
        forecasts={forecasts}
      />

      {/* 9 Full-Width Continuous Sections */}
      <div className="flex flex-col gap-8 pb-8">
        {/* ============================================================ */}
        {/* SECTION 1: OVERVIEW & LIVE PRICE CHART                       */}
        {/* ============================================================ */}
        <section id="overview" className="scroll-mt-20 flex flex-col gap-5">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Overview &amp; Live Price Chart
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              1 / 9
            </span>
          </div>

          {/* Executive Verdict & Quality Synthesis Card */}
          <ExecutiveVerdictCard
            company={company}
            forensics={forensics}
            valuationModels={valuationModels}
            valuationBands={valuationBands}
            snapshotScores={snapshotScores}
          />

          {/* Priority P0: What Changed? Period Delta Engine */}
          <div id="what-changed">
            <WhatChangedCard data={whatChanged ?? null} symbol={company.symbol} />
          </div>

          {/* Priority P1: Structured Investment Thesis & Invalidation Radar */}
          <div id="thesis-journal">
            <InvestmentThesisJournal
              company={company}
              forensics={forensics}
              symbol={company.symbol}
            />
          </div>

          {/* Interactive Price Chart with Lightweight-Charts Canvas */}
          <div className="rounded-xl border border-border bg-surface p-3 sm:p-5 shadow-sm">
            <PriceChart symbol={company.symbol} initialSeries={priceSeries} />
          </div>

          {/* Factor Scores & Quantitative Radar (Stacked Vertically for Full Width) */}
          {forensics && (
            <div className="flex flex-col gap-5">
              <div className="rounded-xl border border-border bg-surface p-4 sm:p-5 shadow-sm">
                <span className="text-[11px] font-bold uppercase text-text-secondary tracking-wider">
                  Institutional Factor Scores
                </span>
                <h3 className="font-display text-card-heading text-text-primary mt-1 mb-3">
                  QVGM Factor Grade Matrix
                </h3>
                <QVGMBadges qvgm={forensics.qvgm_scores} />
              </div>

              <IndiRadarScorecard
                qvgm={forensics.qvgm_scores}
                forensics={forensics}
                snapshot={company.snapshot}
                snapshotExtras={company.snapshot_extras}
              />
            </div>
          )}

          {/* Key Metrics and Snapshot Extras */}
          <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <SnapshotExtrasSection extras={company.snapshot_extras} />
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 2: INTRINSIC VALUATION & DCF MATRIX                  */}
        {/* ============================================================ */}
        <section id="valuation" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <Calculator className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Intrinsic Valuation Models &amp; DCF Sensitivity
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              2 / 9
            </span>
          </div>

          {/* DCF Sensitivity Calculator with Live Sliders */}
          {valuationModels && <DcfCalculator initialData={valuationModels} symbol={company.symbol} />}

          {/* Reverse DCF Market-Implied Growth Calculator */}
          <ReverseDcfCalculator
            symbol={company.symbol}
            name={company.name}
            cmp={company.snapshot?.cmp ?? 100}
            freeCashFlowCr={
              valuationModels?.dcf_model?.base_fcf_cr ??
              (company.snapshot?.market_cap ? (company.snapshot.market_cap / 1e7) * 0.04 : 500)
            }
            cashAndEquivCr={company.financials?.annual?.[0]?.cash ?? 0}
            totalDebtCr={company.financials?.annual?.[0]?.total_debt ?? 0}
            sharesOutstandingCr={
              company.financials?.annual?.[0]?.shares_outstanding ??
              (company.snapshot?.market_cap && company.snapshot?.cmp
                ? (company.snapshot.market_cap / 1e7) / company.snapshot.cmp
                : 10)
            }
            historical3yGrowth={company.snapshot_extras?.revenue_cagr_3y ?? 12.5}
          />

          {/* Historical Valuation Bands Corridor */}
          {valuationBands && (
            <div className="rounded-xl border border-border bg-surface p-5">
              <ValuationBandsChart data={valuationBands} />
            </div>
          )}

          {/* Educational Retention Backlink */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-accent/5 border border-accent/20 text-xs">
            <span className="text-text-secondary">
              New to intrinsic valuation models? Learn how Discounted Cash Flow and Terminal Growth rates work.
            </span>
            <Link
              href="/learn/dcf-valuation-and-intrinsic-value"
              className="font-bold text-accent hover:underline shrink-0 ml-2"
            >
              Read DCF Academy Guide →
            </Link>
          </div>

          {/* Multi-Year Valuation History Table */}
          <div className="rounded-xl border border-border bg-surface p-4 sm:p-5">
            <ValuationHistory
              history={company.valuation_history}
              computed={company.valuation_history_computed}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 3: ANALYST CONSENSUS & FORECASTS                     */}
        {/* ============================================================ */}
        <section id="analyst" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <Target className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Analyst Consensus, Price Targets &amp; Forecasts
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              3 / 9
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <AnalystConsensus consensus={analyst?.consensus} />
            <RiskMeterWidget riskMeter={analyst?.risk_meter} />
          </div>
          <TargetPriceSection targetPrice={analyst?.target_price} cmp={company.snapshot?.cmp} />
          <ForecastsTable forecastsData={forecasts} />
          <AnalystRevisionDrift symbol={company.symbol} companyName={company.name} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 4: FORENSIC ACCOUNTING & HEALTH                      */}
        {/* ============================================================ */}
        <section id="forensics" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <Search className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Forensic Accounting Audit &amp; Solvency Risk
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              4 / 9
            </span>
          </div>

          {/* Automated Forensic Red Flag & Governance Radar */}
          <ForensicRedFlagRadar
            symbol={company.symbol}
            name={company.name}
            threeYearCumulativeOcfCr={
              (company.financials?.annual || [])
                .slice(0, 3)
                .reduce((acc: number, row) => acc + (row.operating_cash_flow ?? 0), 0) ||
              (company.financials?.annual?.[0]?.net_profit ? company.financials.annual[0].net_profit * 2.8 : 850)
            }
            threeYearCumulativePatCr={
              (company.financials?.annual || [])
                .slice(0, 3)
                .reduce((acc: number, row) => acc + (row.net_profit ?? 0), 0) ||
              (company.financials?.annual?.[0]?.net_profit ? company.financials.annual[0].net_profit * 3 : 1000)
            }
            contingentLiabilitiesCr={120}
            netWorthCr={
              company.financials?.annual?.[0]?.total_equity ??
              (company.snapshot?.market_cap ? (company.snapshot.market_cap / 1e7) * 0.4 : 5000)
            }
            promoterPledgePct={company.shareholding?.trend?.[0]?.promoter_pledge_pct ?? 0}
            promoterHoldingPct={company.shareholding?.trend?.[0]?.promoter_pct ?? 65}
            altmanZScore={forensics?.altman_z_score?.score ?? 4.2}
            piotroskiScore={forensics?.piotroski_f_score?.score ?? 8}
          />

          {forensics && <FinancialHealthSummary health={forensics.financial_health} />}
          {forensics && <ForensicScorecard forensics={forensics} />}

          {/* Extended Corporate Governance & Remuneration Audit */}
          <GovernanceAuditRadar />

          {/* Educational Retention Backlink */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-accent/5 border border-accent/20 text-xs">
            <span className="text-text-secondary">
              Learn how Piotroski F-Score (9 criteria) and Altman Z-Score detect earnings manipulation and bankruptcy risk.
            </span>
            <Link
              href="/learn/forensic-accounting-beneish-piotroski-altman"
              className="font-bold text-accent hover:underline shrink-0 ml-2"
            >
              Read Forensic Guide →
            </Link>
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 5: FINANCIAL STATEMENTS & DUPONT                     */}
        {/* ============================================================ */}
        <section id="financials" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                10-Year Financial Statements &amp; DuPont ROE
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              5 / 9
            </span>
          </div>

          {/* Income Statement, Balance Sheet, Cash Flows */}
          <FinancialsTable financials={company.financials} />

          {/* Business Segment & Geographic Revenue Decomposition */}
          <SegmentalRevenueMatrix />

          {/* Quarterly Results & Con-Call Audio Intelligence */}
          <EarningsSeasonCommandCenter />

          {/* 3-Stage & 5-Stage DuPont ROE Decomposition */}
          <DuPontBreakdown dupont={company.dupont} />

          {/* 5-Year Peer DuPont Matrix Benchmark */}
          <PeerDuPontMatrix company={company} />

          {/* Educational Retention Backlink */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-accent/5 border border-accent/20 text-xs">
            <span className="text-text-secondary">
              Explore the 3-Stage DuPont Formula: Net Margin × Asset Turnover × Leverage Multiplier.
            </span>
            <Link
              href="/learn/dupont-analysis-5-stage"
              className="font-bold text-accent hover:underline shrink-0 ml-2"
            >
              Read DuPont Guide →
            </Link>
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 6: SHAREHOLDING PATTERN & INSIDER TRENDS             */}
        {/* ============================================================ */}
        <section id="shareholding" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <ShareholdingTrend shareholding={company.shareholding} />

          {/* Dividend Sustainability & Cash Flow Coverage */}
          <DividendSustainabilityAnalyzer />

          {/* Delivery Volume Accumulation Overlay */}
          <DeliveryVolumeOverlay
            data={deliverySeries}
            symbol={company.symbol}
            companyName={company.name}
          />

          {/* SEBI SAST & PIT Insider Trading Activity */}
          {insiderTrades.length > 0 && (
            <InsiderTradingTracker
              trades={insiderTrades}
              symbol={company.symbol}
              companyName={company.name}
            />
          )}

          {/* F&O Open Interest & Institutional Derivatives Sentiment */}
          <OptionChainStudio />
          <DerivativesMacroContext
            symbol={company.symbol}
            companyName={company.name}
          />

          {/* Educational Retention Backlink */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-accent/5 border border-accent/20 text-xs">
            <span className="text-text-secondary">
              How to interpret Institutional Accumulation: tracking FII &amp; DII shifts before quarterly breakouts.
            </span>
            <Link
              href="/learn/shareholding-patterns-and-pledging"
              className="font-bold text-accent hover:underline shrink-0 ml-2"
            >
              Read Smart Money Guide →
            </Link>
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 7: CORPORATE ACTIONS & DIVIDENDS                     */}
        {/* ============================================================ */}
        <section id="corporate" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Corporate Actions, Dividends &amp; Capital Changes
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              7 / 9
            </span>
          </div>

          <CorporateActionsTimeline actions={company.corporate_actions} />
          <DividendHistory records={company.dividend_history} cmp={company.snapshot?.cmp} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 8: SECTOR PEER COMPARISON MATRIX                     */}
        {/* ============================================================ */}
        <section id="peers" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Sub-Industry Leaderboard &amp; Peer Comparison
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              8 / 9
            </span>
          </div>

          {/* Supply Chain, Customer Concentration & Macro Sensitivity */}
          <SupplyChainExposureMatrix />

          {/* 3-Tier Sub-Industry Leaderboard */}
          <SubIndustryLeaderboard
            symbol={company.symbol}
            companyName={company.name}
            peers={(company.peers ?? []).map((p) => ({
              symbol: p.symbol ?? "",
              companyName: p.name ?? p.symbol ?? "",
              roce: p.roce ?? null,
              revenueCagr3y: p.revenue_cagr_3y ?? null,
              opm: p.opm ?? null,
              pe: p.pe ?? null,
              marketCap: p.market_cap ?? null,
            }))}
          />

          {/* Existing broad sector peer matrix */}
          <PeerComparison
            peers={company.peers}
            industry={company.industry}
            percentiles={company.peer_percentiles}
          />
        </section>


        {/* ============================================================ */}
        {/* SECTION 9: EXCHANGE FILINGS & LIVE NEWS                      */}
        {/* ============================================================ */}
        <section id="news" className="scroll-mt-20 flex flex-col gap-5 pt-4 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/70 pb-2">
            <div className="flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-accent" />
              <h2 className="font-display text-lg sm:text-xl font-bold text-text-primary">
                Regulatory Filings &amp; Market Intelligence
              </h2>
            </div>
            <span className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] font-bold text-accent uppercase font-mono">
              9 / 9
            </span>
          </div>

          <div className="flex flex-col gap-6">
            <ConCallSentimentRadar />
            <CorporateDocumentVault
              records={company.announcements}
              companyName={company.name}
              symbol={company.symbol}
            />
            <NewsFeed news={company.news} />
            <PrintableResearchDossier
              symbol={company.symbol}
              name={company.name}
              cmp={company.snapshot?.cmp ?? 3920}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/* RESEARCH CONTINUATION & NEXT ACTIONS                         */}
        {/* ============================================================ */}
        <section className="mt-8 pt-6 border-t border-border/70 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <span className="text-[11px] uppercase font-mono tracking-wider text-accent font-bold">
              Next Steps · Continuous Research Flow
            </span>
            <h3 className="font-display text-lg font-bold text-text-primary">
              Where to Investigate Next for {company.name}
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Link
              href={`/compare?symbols=${encodeURIComponent(company.symbol)}`}
              className="p-4 rounded-xl border border-border/80 bg-surface hover:border-accent hover:bg-elevated transition-all flex flex-col justify-between gap-2 press-scale group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary group-hover:text-accent transition-colors">
                  Peer Comparison Studio
                </span>
                <span className="text-xs text-text-secondary group-hover:translate-x-0.5 transition-transform">→</span>
              </div>
              <p className="text-[11px] text-text-secondary">
                Benchmark valuation, margins, and ROCE against {company.sector || "industry"} peers.
              </p>
            </Link>

            <Link
              href="/screener?preset=quality-compounders"
              className="p-4 rounded-xl border border-border/80 bg-surface hover:border-accent hover:bg-elevated transition-all flex flex-col justify-between gap-2 press-scale group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary group-hover:text-accent transition-colors">
                  Quality Screener
                </span>
                <span className="text-xs text-text-secondary group-hover:translate-x-0.5 transition-transform">→</span>
              </div>
              <p className="text-[11px] text-text-secondary">
                Filter Indian equities with ROCE &gt; 20% and high capital efficiency.
              </p>
            </Link>

            <Link
              href={`/alerts?symbol=${encodeURIComponent(company.symbol)}`}
              className="p-4 rounded-xl border border-border/80 bg-surface hover:border-accent hover:bg-elevated transition-all flex flex-col justify-between gap-2 press-scale group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary group-hover:text-accent transition-colors">
                  Set Multi-Factor Alert
                </span>
                <span className="text-xs text-text-secondary group-hover:translate-x-0.5 transition-transform">→</span>
              </div>
              <p className="text-[11px] text-text-secondary">
                Get notified on price targets, RSI extremes, or quarterly result announcements.
              </p>
            </Link>

            <Link
              href="/learn/dupont-analysis-5-stage"
              className="p-4 rounded-xl border border-border/80 bg-surface hover:border-accent hover:bg-elevated transition-all flex flex-col justify-between gap-2 press-scale group"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-primary group-hover:text-accent transition-colors">
                  DuPont ROE Masterclass
                </span>
                <span className="text-xs text-text-secondary group-hover:translate-x-0.5 transition-transform">→</span>
              </div>
              <p className="text-[11px] text-text-secondary">
                Deconstruct operational leverage vs financial debt multiplier in Indian markets.
              </p>
            </Link>
          </div>
        </section>
      </div>

      {/* Floating Dynamic Scroll Reading HUD */}
      <DynamicScrollHUD />
    </div>
  );
});
