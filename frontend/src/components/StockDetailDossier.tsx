"use client";

import Link from "next/link";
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
  { id: "overview", label: "Overview & Price Chart", shortLabel: "Overview", icon: "📌", badge: "Live" },
  { id: "valuation", label: "Intrinsic Valuation & DCF", shortLabel: "Valuation", icon: "💎", badge: "Intrinsic" },
  { id: "analyst", label: "Analyst Consensus & Targets", shortLabel: "Analyst", icon: "🎯", badge: "Consensus" },
  { id: "forensics", label: "Forensic Audit & Health", shortLabel: "Forensics", icon: "🔍", badge: "Audit" },
  { id: "financials", label: "Financial Statements & DuPont", shortLabel: "Financials", icon: "📊", badge: "10-Year" },
  { id: "shareholding", label: "Shareholding & Pledging", shortLabel: "Shareholding", icon: "🏛️", badge: "Pattern" },
  { id: "corporate", label: "Corporate Actions & Dividends", shortLabel: "Corporate", icon: "📋", badge: "Payouts" },
  { id: "peers", label: "Peer & Sector Comparison", shortLabel: "Peers", icon: "👥", badge: "Sector" },
  { id: "news", label: "Regulatory Filings & News", shortLabel: "News & Filings", icon: "📰", badge: "Updates" },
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
  const observerRef = useRef<IntersectionObserver | null>(null);

  // Set up ScrollSpy IntersectionObserver
  useEffect(() => {
    if (typeof window === "undefined" || !("IntersectionObserver" in window)) {
      return;
    }

    const handleIntersect = (entries: IntersectionObserverEntry[]) => {
      const visible = entries.filter((entry) => entry.isIntersecting);
      if (visible.length > 0) {
        visible.sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        setActiveSection(visible[0].target.id);
      }
    };

    observerRef.current = new IntersectionObserver(handleIntersect, {
      root: null,
      rootMargin: "-15% 0px -65% 0px",
      threshold: [0, 0.25, 0.5, 1],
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
      const yOffset = -80;
      const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      if (history.pushState) {
        history.pushState(null, "", `#${id}`);
      }
    }
  };

  return (
    <div className="w-full">
      {/* Mobile Sticky Navigation Pill Bar */}
      <div className="lg:hidden sticky top-14 z-20 -mx-6 px-6 py-2.5 bg-base/95 backdrop-blur border-b border-border/80 overflow-x-auto flex items-center gap-2 scrollbar-none shadow-sm">
        {DOSSIER_SECTIONS.map((sec) => {
          const isActive = activeSection === sec.id;
          return (
            <button
              key={sec.id}
              onClick={() => scrollToSection(sec.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-all press-scale flex items-center gap-1.5 ${
                isActive
                  ? "bg-accent text-accent-contrast font-semibold shadow-xs"
                  : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-elevated"
              }`}
            >
              <span>{sec.icon}</span>
              <span>{sec.shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* Main Continuous Dossier Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 pt-6">
        {/* Left Sticky Sidebar Index (Desktop) */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="sticky top-20 flex flex-col gap-4">
            {/* Table of Contents Card */}
            <div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between border-b border-border/60 pb-3 mb-3">
                <span className="text-label font-bold uppercase tracking-wider text-text-secondary text-xs">
                  Stock Dossier Index
                </span>
                <span className="rounded bg-accent/10 px-2 py-0.5 text-label font-mono text-accent text-xs font-semibold">
                  {company.symbol}
                </span>
              </div>

              <nav aria-label="Stock Dossier Navigation" className="flex flex-col gap-1">
                {DOSSIER_SECTIONS.map((sec) => {
                  const isActive = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      onClick={() => scrollToSection(sec.id)}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-all press-scale ${
                        isActive
                          ? "bg-accent/10 text-accent font-semibold border-l-2 border-accent pl-2.5 shadow-xs"
                          : "text-text-secondary hover:text-text-primary hover:bg-elevated/60"
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate">
                        <span className="text-sm">{sec.icon}</span>
                        <span className="truncate">{sec.label}</span>
                      </div>
                      {sec.badge && (
                        <span
                          className={`rounded px-1.5 py-0.2 text-xs font-mono font-medium ${
                            isActive
                              ? "bg-accent text-accent-contrast"
                              : "bg-elevated text-text-secondary text-xs"
                          }`}
                        >
                          {sec.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>

              {/* Quick Actions at bottom of Sidebar */}
              <div className="mt-4 pt-3 border-t border-border/60 flex flex-col gap-2">
                <FactsheetModal company={company} forensics={forensics} valuation={valuationModels} />
                <a
                  href={`/api/backend/companies/${encodeURIComponent(company.symbol)}/export-excel`}
                  download
                  className="w-full flex items-center justify-center gap-1.5 rounded-md border border-border bg-base px-3 py-1.5 text-label font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors text-xs press-scale"
                  title="Download 10-Year Financial Statements and DCF valuation model in Excel (.xlsx)"
                >
                  <span>📊 10Y Excel Model</span>
                </a>
                <Link
                  href="/compare?symbols="
                  className="w-full flex items-center justify-center gap-1.5 rounded-md border border-border bg-base px-3 py-1.5 text-label font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors text-xs press-scale"
                >
                  <span>Open in Compare Studio →</span>
                </Link>
              </div>
            </div>

            {/* Quick Summary Pill */}
            <div className="rounded-lg border border-border/60 bg-base p-3 text-xs text-text-secondary leading-relaxed">
              <span className="font-semibold text-text-primary block mb-0.5">Continuous Analysis View</span>
              Scroll through all 9 sections or jump directly using the index on the left.
            </div>
          </div>
        </aside>

        {/* Right Main Dossier Content Stream */}
        <div className="lg:col-span-9 space-y-12 pb-16">
          {/* ============================================================ */}
          {/* SECTION 1: OVERVIEW & LIVE PRICE CHART                       */}
          {/* ============================================================ */}
          <section id="overview" className="scroll-mt-20 flex flex-col gap-6">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📌</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Company Overview & Live Price Chart
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 1 of 9
              </span>
            </div>

            {/* Quick Metrics Header */}
            <SnapshotExtrasSection extras={company.snapshot_extras} />

            {/* Main Interactive Lightweight-Charts Canvas */}
            <div className="rounded-xl border border-border bg-surface p-4 sm:p-6 shadow-sm">
              <PriceChart symbol={company.symbol} initialSeries={priceSeries} />
            </div>

            {/* Factor Scores & Quantitative Radar */}
            {forensics && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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

            {/* Segmental Revenue Breakdown (if available) */}
            {segments && <SegmentalRevenueBreakdown data={segments} />}
          </section>

          {/* ============================================================ */}
          {/* SECTION 2: INTRINSIC VALUATION & DCF MATRIX                  */}
          {/* ============================================================ */}
          <section id="valuation" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">💎</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Intrinsic Valuation Models & DCF Sensitivity Matrix
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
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
            <ValuationHistory
              history={company.valuation_history}
              computed={company.valuation_history_computed}
            />
          </section>

          {/* ============================================================ */}
          {/* SECTION 3: ANALYST CONSENSUS & FORECASTS                     */}
          {/* ============================================================ */}
          <section id="analyst" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🎯</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Analyst Consensus, Price Targets & Forecasts
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 3 of 9
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <AnalystConsensus consensus={analyst?.consensus} />
              <RiskMeterWidget riskMeter={analyst?.risk_meter} />
            </div>
            <TargetPriceSection targetPrice={analyst?.target_price} cmp={company.snapshot?.cmp} />
            <ForecastsTable forecastsData={forecasts} />
          </section>

          {/* ============================================================ */}
          {/* SECTION 4: FORENSIC ACCOUNTING & HEALTH                      */}
          {/* ============================================================ */}
          <section id="forensics" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🔍</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Forensic Accounting Audit & Solvency Risk
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 4 of 9
              </span>
            </div>

            {forensics && <FinancialHealthSummary health={forensics.financial_health} />}
            {forensics && <ForensicScorecard forensics={forensics} />}
          </section>

          {/* ============================================================ */}
          {/* SECTION 5: FINANCIAL STATEMENTS & DUPONT                     */}
          {/* ============================================================ */}
          <section id="financials" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📊</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  10-Year Financial Statements & DuPont ROE Breakdown
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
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
          <section id="shareholding" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">🏛️</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Institutional Shareholding Evolution & Promoter Pledging
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 6 of 9
              </span>
            </div>

            <ShareholdingTrend shareholding={company.shareholding} />
          </section>

          {/* ============================================================ */}
          {/* SECTION 7: CORPORATE ACTIONS & DIVIDENDS                     */}
          {/* ============================================================ */}
          <section id="corporate" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📋</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Corporate Actions, Dividends, Splits & Bonus Issues
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 7 of 9
              </span>
            </div>

            <DividendHistory records={company.dividend_history} />
            <CorporateActionsTimeline actions={company.corporate_actions} />
          </section>

          {/* ============================================================ */}
          {/* SECTION 8: PEER & SECTOR COMPARISON                          */}
          {/* ============================================================ */}
          <section id="peers" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">👥</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Peer Comparison & Sector Valuation Spread
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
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
          <section id="news" className="scroll-mt-20 flex flex-col gap-6 pt-4 border-t border-border/60">
            <div className="flex items-center justify-between border-b border-border/80 pb-3">
              <div className="flex items-center gap-2">
                <span className="text-lg">📰</span>
                <h2 className="font-display text-section-heading text-text-primary">
                  Regulatory Corporate Filings & Curated News
                </h2>
              </div>
              <span className="rounded bg-accent/10 px-2.5 py-0.5 text-label font-medium text-accent uppercase">
                Section 9 of 9
              </span>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <NewsFeed news={company.news} />
              <Announcements records={company.announcements} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
