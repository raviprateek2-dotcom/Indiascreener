"use client";

import { useState, useSyncExternalStore } from "react";
import { FileSpreadsheet } from "lucide-react";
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
import { InsiderTradingTracker } from "@/components/InsiderTradingTracker";
import { DeliveryVolumeOverlay } from "@/components/DeliveryVolumeOverlay";
import { extractInsiderTrades, computeDeliveryVolumeSeries } from "@/lib/insiderAndDelivery";

export type TabId = "overview" | "valuation" | "analyst" | "forensics" | "financials" | "shareholding" | "corporate" | "news";

interface TabConfig {
  id: TabId;
  label: string;
}

const TABS: TabConfig[] = [
  { id: "overview", label: "Overview" },
  { id: "valuation", label: "Intrinsic Valuation & DCF" },
  { id: "analyst", label: "Analyst & Forecasts" },
  { id: "forensics", label: "Forensic Audit & Health" },
  { id: "financials", label: "Financials" },
  { id: "shareholding", label: "Shareholding" },
  { id: "corporate", label: "Corporate Actions & Filings" },
  { id: "news", label: "News" },
];

function isValidTab(tab: string): tab is TabId {
  return TABS.some((t) => t.id === tab);
}

function getHashSnapshot(): TabId {
  if (typeof window !== "undefined") {
    const hash = window.location.hash.replace("#", "").toLowerCase();
    if (isValidTab(hash)) return hash;
  }
  return "overview";
}

function getHashServerSnapshot(): TabId {
  return "overview";
}

function subscribeHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export function StockDetailTabs({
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
  const hashTab = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);
  const [selectedTab, setSelectedTab] = useState<TabId | null>(null);

  const activeTab = selectedTab ?? hashTab;

  const handleTabChange = (tabId: TabId) => {
    setSelectedTab(tabId);
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", `#${tabId}`);
    }
  };

  return (
    <div className="flex flex-col gap-6 pt-6">
      {/* Sticky Tab Bar & Action Deck */}
      <div className="sticky top-0 z-20 -mx-6 bg-base/95 px-6 py-2.5 backdrop-blur border-b border-border sm:-mx-8 sm:px-8 flex items-center justify-between gap-4">
        <nav
          role="tablist"
          aria-label="Company sections"
          className="flex items-center gap-1 sm:gap-2 overflow-x-auto no-scrollbar py-1"
        >
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                id={`tab-${tab.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${tab.id}`}
                tabIndex={isActive ? 0 : -1}
                onClick={() => handleTabChange(tab.id)}
                className={[
                  "whitespace-nowrap px-3.5 py-2 text-body rounded-md font-medium transition-all select-none press-scale",
                  isActive
                    ? "bg-surface text-text-primary border border-border shadow-sm underline decoration-accent underline-offset-8"
                    : "text-text-secondary hover:text-text-primary hover:bg-surface/50",
                ].join(" ")}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* 1-Click Institutional Factsheet PDF & 10Y Excel Model */}
        <div className="hidden sm:flex items-center gap-2 shrink-0">
          <a
            href={`/api/backend/companies/${encodeURIComponent(company.symbol)}/export-excel`}
            download
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface text-text-primary text-xs font-semibold hover:bg-elevated transition-all"
            title="Download 10-Year Financial Statements and DCF valuation model in Excel (.xlsx)"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-accent" />
            <span>10Y Excel Model (.xlsx)</span>
          </a>
          <FactsheetModal company={company} forensics={forensics} valuation={valuationModels} />
        </div>
      </div>

      {/* Tab Panels */}
      <div className="flex flex-col gap-8">
        {/* 1. Overview Tab */}
        <div
          role="tabpanel"
          id="panel-overview"
          aria-labelledby="tab-overview"
          hidden={activeTab !== "overview"}
          className={activeTab === "overview" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <PriceChart symbol={company.symbol} initialSeries={priceSeries} />
          {analyst && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <AnalystConsensus consensus={analyst.consensus} />
              <RiskMeterWidget riskMeter={analyst.risk_meter} />
            </div>
          )}
          {analyst?.target_price && (
            <TargetPriceSection targetPrice={analyst.target_price} cmp={company.snapshot?.cmp} />
          )}
          {forensics && (
            <IndiRadarScorecard
              qvgm={forensics.qvgm_scores}
              forensics={forensics}
              snapshot={company.snapshot}
              snapshotExtras={company.snapshot_extras}
            />
          )}
          {forensics && <QVGMBadges qvgm={forensics.qvgm_scores} />}
          {forensics && <FinancialHealthSummary health={forensics.financial_health} />}
          <SnapshotExtrasSection extras={company.snapshot_extras} />
          <DuPontBreakdown dupont={company.dupont} />
          <ValuationHistory
            history={company.valuation_history}
            computed={company.valuation_history_computed}
          />
          <PeerComparison
            peers={company.peers}
            industry={company.industry}
            percentiles={company.peer_percentiles}
          />
        </div>

        {/* 2. Intrinsic Valuation & DCF Tab */}
        <div
          role="tabpanel"
          id="panel-valuation"
          aria-labelledby="tab-valuation"
          hidden={activeTab !== "valuation"}
          className={activeTab === "valuation" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          {valuationModels && <DcfCalculator initialData={valuationModels} symbol={company.symbol} />}
          {valuationBands && <ValuationBandsChart data={valuationBands} />}
        </div>

        {/* 3. Analyst & Forecasts Tab */}
        <div
          role="tabpanel"
          id="panel-analyst"
          aria-labelledby="tab-analyst"
          hidden={activeTab !== "analyst"}
          className={activeTab === "analyst" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AnalystConsensus consensus={analyst?.consensus} />
            <RiskMeterWidget riskMeter={analyst?.risk_meter} />
          </div>
          <TargetPriceSection targetPrice={analyst?.target_price} cmp={company.snapshot?.cmp} />
          <ForecastsTable forecastsData={forecasts} />
        </div>

        {/* 3. Forensic Audit & Health Tab */}
        <div
          role="tabpanel"
          id="panel-forensics"
          aria-labelledby="tab-forensics"
          hidden={activeTab !== "forensics"}
          className={activeTab === "forensics" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          {forensics && <ForensicScorecard forensics={forensics} />}
          {forensics && <QVGMBadges qvgm={forensics.qvgm_scores} />}
          {forensics && <FinancialHealthSummary health={forensics.financial_health} />}
        </div>

        {/* 4. Financials Tab */}
        <div
          role="tabpanel"
          id="panel-financials"
          aria-labelledby="tab-financials"
          hidden={activeTab !== "financials"}
          className={activeTab === "financials" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          {segments && <SegmentalRevenueBreakdown data={segments} />}
          <FinancialsTable financials={company.financials} />
        </div>

        {/* 5. Shareholding Tab */}
        <div
          role="tabpanel"
          id="panel-shareholding"
          aria-labelledby="tab-shareholding"
          hidden={activeTab !== "shareholding"}
          className={activeTab === "shareholding" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <ShareholdingTrend shareholding={company.shareholding} />
          <DeliveryVolumeOverlay
            data={computeDeliveryVolumeSeries(priceSeries?.prices || [])}
            symbol={company.symbol}
            companyName={company.name}
          />
          {extractInsiderTrades(company).length > 0 && (
            <InsiderTradingTracker
              trades={extractInsiderTrades(company)}
              symbol={company.symbol}
              companyName={company.name}
            />
          )}
        </div>

        {/* 6. Corporate Actions & Filings Tab */}
        <div
          role="tabpanel"
          id="panel-corporate"
          aria-labelledby="tab-corporate"
          hidden={activeTab !== "corporate"}
          className={activeTab === "corporate" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <DividendHistory records={company.dividend_history} />
          <CorporateDocumentVault
            records={company.announcements}
            companyName={company.name}
            symbol={company.symbol}
          />
          <CorporateActionsTimeline actions={company.corporate_actions} />
        </div>

        {/* 7. News Tab */}
        <div
          role="tabpanel"
          id="panel-news"
          aria-labelledby="tab-news"
          hidden={activeTab !== "news"}
          className={activeTab === "news" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <NewsFeed news={company.news} />
        </div>
      </div>
    </div>
  );
}
