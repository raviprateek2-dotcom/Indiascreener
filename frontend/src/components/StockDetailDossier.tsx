"use client";

import React, { useEffect, useRef, useState } from "react";
import type {
  CompanyDetail,
  PriceSeries,
  CompanyForensicsResponse,
  ValuationModelsResponse,
  ValuationBandsResponse,
  AnalystSummaryResponse,
  ForecastsResponse,
  SegmentalRevenueResponse,
} from "@/lib/types";
import { formatCurrency } from "@/lib/format";
import { CompanyLogo } from "@/components/CompanyLogo";
import { Delta } from "@/components/Delta";

import { Announcements } from "@/components/Announcements";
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
import { ValuationBandsChart } from "@/components/ValuationBandsChart";
import { FactsheetModal } from "@/components/FactsheetModal";
import { AnalystConsensus } from "@/components/AnalystConsensus";
import { RiskMeterWidget } from "@/components/RiskMeterWidget";
import { TargetPriceSection } from "@/components/TargetPriceSection";
import { ForecastsTable } from "@/components/ForecastsTable";
import { SegmentalRevenueBreakdown } from "@/components/SegmentalRevenueBreakdown";
import {
  PriceChart,
  FinancialsTable,
  DuPontBreakdown,
  ShareholdingTrend,
  ValuationHistory,
} from "@/components/ClientDynamicComponents";

interface SectionConfig {
  id: string;
  label: string;
  shortLabel: string;
  icon: string;
  badge?: string;
}

const DOSSIER_SECTIONS: SectionConfig[] = [
  { id: "overview", label: "Overview & Chart", shortLabel: "Overview", icon: "📌", badge: "Live" },
  { id: "valuation", label: "Valuation & DCF", shortLabel: "Valuation", icon: "💎", badge: "Intrinsic" },
  { id: "analyst", label: "Analyst Targets", shortLabel: "Analyst", icon: "🎯", badge: "Consensus" },
  { id: "forensics", label: "Forensic Health", shortLabel: "Forensics", icon: "🔍", badge: "Audit" },
  { id: "financials", label: "Financials & DuPont", shortLabel: "Financials", icon: "📊", badge: "10-Year" },
  { id: "shareholding", label: "Shareholding", shortLabel: "Shareholding", icon: "🏛️", badge: "Pattern" },
  { id: "corporate", label: "Corporate Actions", shortLabel: "Corporate", icon: "📋", badge: "Payouts" },
  { id: "peers", label: "Peer Comparison", shortLabel: "Peers", icon: "👥", badge: "Sector" },
  { id: "news", label: "Filings & News", shortLabel: "Filings & News", icon: "📰", badge: "Updates" },
];

export function StockDetailDossier({
  company,
  priceSeries,
  forensics,
  valuationModels,
  valuationBands,
  analyst,
  forecasts,
  segments,
}: {
  company: CompanyDetail;
  priceSeries: PriceSeries | null;
  forensics?: CompanyForensicsResponse | null;
  valuationModels?: ValuationModelsResponse | null;
  valuationBands?: ValuationBandsResponse | null;
  analyst?: AnalystSummaryResponse | null;
  forecasts?: ForecastsResponse | null;
  segments?: SegmentalRevenueResponse | null;
}) {
  const [activeSection, setActiveSection] = useState<string>("overview");
  const [isScrolled, setIsScrolled] = useState<boolean>(false);
  const observerRef = useRef<IntersectionObserver | null>(null);
  const tabRefs = useRef<{ [key: string]: HTMLButtonElement | null }>({});

  // Detect scroll offset to trigger compact header animation
  useEffect(() => {
    const handleScroll = () => {
      const offset = window.scrollY || document.documentElement.scrollTop;
      setIsScrolled(offset > 160);
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();

    return () => {
      window.removeEventListener("scroll", handleScroll);
    };
  }, []);

  // Set up ScrollSpy IntersectionObserver for the 9 sections
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    const handleIntersect = (entries: IntersectionObserverEntry[]) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length > 0) {
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        const topId = visible[0].target.id;
        setActiveSection(topId);

        // Auto-scroll the horizontal active tab pill into view
        const tabEl = tabRefs.current[topId];
        if (tabEl) {
          tabEl.scrollIntoView({
            behavior: "smooth",
            block: "nearest",
            inline: "center",
          });
        }
      }
    };

    observerRef.current = new IntersectionObserver(handleIntersect, {
      root: null,
      rootMargin: "-10% 0px -60% 0px",
      threshold: [0, 0.2, 0.5, 1],
    });

    DOSSIER_SECTIONS.forEach((sec) => {
      const el = document.getElementById(sec.id);
      if (el) observerRef.current?.observe(el);
    });

    return () => {
      observerRef.current?.disconnect();
    };
  }, []);

  const scrollToSection = (id: string) => {
    setActiveSection(id);
    const element = document.getElementById(id);
    if (element) {
      const yOffset = isScrolled ? -105 : -75;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      if (history.pushState) {
        history.pushState(null, "", `#${id}`);
      }
    }
  };

  return (
    <div className="w-full flex flex-col gap-6 pt-2">
      {/* ============================================================ */}
      {/* STICKY HORIZONTAL NAVIGATION BAR WITH FLUSH CONTAINER WIDTH */}
      {/* ============================================================ */}
      <div
        className="sticky top-0 z-30 -mx-4 px-4 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8 bg-base/95 backdrop-blur-md border-b border-border/80 transition-all duration-300 shadow-sm"
      >
        {/* Animated Compact Stock Strip (slides in smoothly when scrolled) */}
        <div
          className={`transition-all duration-300 ease-in-out overflow-hidden ${
            isScrolled
              ? "max-h-14 opacity-100 py-2 border-b border-border/50"
              : "max-h-0 opacity-0 py-0"
          }`}
        >
          <div className="flex items-center justify-between gap-4">
            {/* Left: Identity + Live CMP & Delta */}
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

              {/* Live Price Tag */}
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
            </div>

            {/* Right: Quick Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`/api/backend/companies/${encodeURIComponent(company.symbol)}/export-excel`}
                download
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-colors"
                title="Download 10Y Financial Statements and DCF valuation model in Excel (.xlsx)"
              >
                <span>📊</span>
                <span>10Y Excel</span>
              </a>
              <FactsheetModal company={company} forensics={forensics} valuation={valuationModels} />
            </div>
          </div>
        </div>

        {/* Horizontal Scrollable Tabs & ScrollSpy */}
        <nav
          role="tablist"
          aria-label="Stock Dossier Navigation"
          className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-2"
        >
          {DOSSIER_SECTIONS.map((sec) => {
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
                className={`shrink-0 rounded-lg px-3 sm:px-3.5 py-1.5 text-xs sm:text-sm font-medium transition-all press-scale flex items-center gap-1.5 select-none ${
                  isActive
                    ? "bg-accent text-accent-contrast font-semibold shadow-xs"
                    : "bg-surface border border-border/70 text-text-secondary hover:text-text-primary hover:bg-elevated"
                }`}
              >
                <span>{sec.icon}</span>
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
        </nav>
      </div>

      {/* ============================================================ */}
      {/* FULL-WIDTH CONTINUOUS DOSSIER SECTIONS                       */}
      {/* ============================================================ */}
      <div className="space-y-10 pb-16">
        {/* ============================================================ */}
        {/* SECTION 1: OVERVIEW & LIVE PRICE CHART                       */}
        {/* ============================================================ */}
        <section id="overview" className="scroll-mt-24 flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📌</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Overview &amp; Live Price Chart
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 1 of 9
            </span>
          </div>

          {/* Interactive Price Chart with Lightweight-Charts Canvas */}
          <div className="rounded-xl border border-border bg-surface p-3 sm:p-5 shadow-sm">
            <PriceChart symbol={company.symbol} initialSeries={priceSeries} />
          </div>

          {/* Factor Scores & Quantitative Radar */}
          {forensics && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="rounded-xl border border-border bg-surface p-5 flex flex-col justify-between">
                <div>
                  <span className="text-label font-bold uppercase text-text-secondary text-xs">
                    Institutional Factor Scores
                  </span>
                  <h3 className="font-display text-card-heading text-text-primary mt-1 mb-3">
                    QVGM Factor Grade Matrix
                  </h3>
                  <QVGMBadges qvgm={forensics.qvgm_scores} />
                </div>
              </div>

              <div className="rounded-xl border border-border bg-surface p-5">
                <span className="text-label font-bold uppercase text-text-secondary text-xs">
                  5-Axis Quantitative Radar
                </span>
                <h3 className="font-display text-card-heading text-text-primary mt-1 mb-3">
                  Relative Strength Profile
                </h3>
                <IndiRadarScorecard qvgm={forensics.qvgm_scores} forensics={forensics} />
              </div>
            </div>
          )}

          {/* Key Metrics and Snapshot Extras */}
          <div className="rounded-xl border border-border bg-surface p-4 sm:p-6">
            <SnapshotExtrasSection extras={company.snapshot_extras} />
          </div>

          {/* Segmental Revenue Breakdown (if available) */}
          {segments && <SegmentalRevenueBreakdown data={segments} />}
        </section>

        {/* ============================================================ */}
        {/* SECTION 2: INTRINSIC VALUATION & DCF MATRIX                  */}
        {/* ============================================================ */}
        <section id="valuation" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">💎</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Intrinsic Valuation Models &amp; DCF Sensitivity Matrix
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 2 of 9
            </span>
          </div>

          {/* DCF Sensitivity Calculator with Live Sliders */}
          {valuationModels && <DcfCalculator initialData={valuationModels} symbol={company.symbol} />}

          {/* Historical Valuation Bands Corridor */}
          {valuationBands && (
            <div className="rounded-xl border border-border bg-surface p-5">
              <ValuationBandsChart data={valuationBands} />
            </div>
          )}

          {/* Multi-Year Valuation History Table */}
          <div className="rounded-xl border border-border bg-surface p-4 sm:p-6">
            <ValuationHistory
              history={company.valuation_history}
              computed={company.valuation_history_computed}
            />
          </div>
        </section>

        {/* ============================================================ */}
        {/* SECTION 3: ANALYST CONSENSUS & FORECASTS                     */}
        {/* ============================================================ */}
        <section id="analyst" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🎯</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Analyst Consensus, Price Targets &amp; Forecasts
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 3 of 9
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <AnalystConsensus consensus={analyst?.consensus} />
            <RiskMeterWidget riskMeter={analyst?.risk_meter} />
          </div>
          <TargetPriceSection targetPrice={analyst?.target_price} cmp={company.snapshot?.cmp} />
          <ForecastsTable forecastsData={forecasts} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 4: FORENSIC ACCOUNTING & HEALTH                      */}
        {/* ============================================================ */}
        <section id="forensics" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🔍</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Forensic Accounting Audit &amp; Solvency Risk
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 4 of 9
            </span>
          </div>

          {forensics && <FinancialHealthSummary health={forensics.financial_health} />}
          {forensics && <ForensicScorecard forensics={forensics} />}
        </section>

        {/* ============================================================ */}
        {/* SECTION 5: FINANCIAL STATEMENTS & DUPONT                     */}
        {/* ============================================================ */}
        <section id="financials" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📊</span>
              <h2 className="font-display text-section-heading text-text-primary">
                10-Year Financial Statements &amp; DuPont ROE Breakdown
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 5 of 9
            </span>
          </div>

          {/* Income Statement, Balance Sheet, Cash Flows */}
          <FinancialsTable financials={company.financials} />

          {/* 3-Stage & 5-Stage DuPont ROE Decomposition */}
          <DuPontBreakdown dupont={company.dupont} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 6: SHAREHOLDING PATTERN & PLEDGING                   */}
        {/* ============================================================ */}
        <section id="shareholding" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">🏛️</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Institutional Shareholding Evolution &amp; Promoter Pledging
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 6 of 9
            </span>
          </div>

          <ShareholdingTrend shareholding={company.shareholding} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 7: CORPORATE ACTIONS & DIVIDENDS                     */}
        {/* ============================================================ */}
        <section id="corporate" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📋</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Corporate Actions, Dividends, Splits &amp; Bonus Issues
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 7 of 9
            </span>
          </div>

          <DividendHistory records={company.dividend_history} />
          <CorporateActionsTimeline actions={company.corporate_actions} />
        </section>

        {/* ============================================================ */}
        {/* SECTION 8: PEER & SECTOR COMPARISON                          */}
        {/* ============================================================ */}
        <section id="peers" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">👥</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Peer Comparison &amp; Sector Valuation Spread
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 8 of 9
            </span>
          </div>

          <PeerComparison
            peers={company.peers}
            industry={company.industry}
            percentiles={company.peer_percentiles}
          />
        </section>

        {/* ============================================================ */}
        {/* SECTION 9: REGULATORY FILINGS & NEWS                         */}
        {/* ============================================================ */}
        <section id="news" className="scroll-mt-24 flex flex-col gap-6 pt-2 border-t border-border/60">
          <div className="flex items-center justify-between border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-lg">📰</span>
              <h2 className="font-display text-section-heading text-text-primary">
                Regulatory Corporate Filings &amp; Curated News
              </h2>
            </div>
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-medium text-accent uppercase text-xs">
              Section 9 of 9
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <NewsFeed news={company.news} />
            <Announcements records={company.announcements} />
          </div>
        </section>
      </div>
    </div>
  );
}
