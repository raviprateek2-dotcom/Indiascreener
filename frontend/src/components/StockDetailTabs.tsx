"use client";

/**
 * Tabbed information architecture for the Company Detail Page — V2 Platform Upgrade.
 *
 * Groups 14 dense sections into 5 clean, focused tabs:
 * 1. Overview (Chart, Extras/Scores, DuPont, Valuation, Peers)
 * 2. Financials (Comprehensive Annual/Quarterly tables)
 * 3. Shareholding (Promoter, FII, DII, Public trends)
 * 4. Corporate (Actions timeline, Dividends, Announcements)
 * 5. News (Curated company news feed)
 *
 * Synchronizes with URL hash (#overview, #financials, etc.) for deep linking and sharing.
 * Uses useSyncExternalStore with getServerSnapshot to prevent SSR hydration mismatches.
 */

import { useState, useSyncExternalStore } from "react";
import type { CompanyDetail, PriceSeries } from "@/lib/types";

import { Announcements } from "@/components/Announcements";
import { CorporateActionsTimeline } from "@/components/CorporateActionsTimeline";
import { DividendHistory } from "@/components/DividendHistory";
import { NewsFeed } from "@/components/NewsFeed";
import { PeerComparison } from "@/components/PeerComparison";
import { SnapshotExtrasSection } from "@/components/SnapshotExtras";
import {
  PriceChart,
  FinancialsTable,
  DuPontBreakdown,
  ShareholdingTrend,
  ValuationHistory,
} from "@/components/ClientDynamicComponents";

export type TabId = "overview" | "financials" | "shareholding" | "corporate" | "news";

interface TabConfig {
  id: TabId;
  label: string;
}

const TABS: TabConfig[] = [
  { id: "overview", label: "Overview" },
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
}: {
  company: CompanyDetail;
  priceSeries: PriceSeries | null;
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
      {/* Sticky Tab Bar */}
      <div className="sticky top-0 z-20 -mx-6 bg-base/95 px-6 py-2.5 backdrop-blur border-b border-border sm:-mx-8 sm:px-8">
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

        {/* 2. Financials Tab */}
        <div
          role="tabpanel"
          id="panel-financials"
          aria-labelledby="tab-financials"
          hidden={activeTab !== "financials"}
          className={activeTab === "financials" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <FinancialsTable financials={company.financials} />
        </div>

        {/* 3. Shareholding Tab */}
        <div
          role="tabpanel"
          id="panel-shareholding"
          aria-labelledby="tab-shareholding"
          hidden={activeTab !== "shareholding"}
          className={activeTab === "shareholding" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <ShareholdingTrend shareholding={company.shareholding} />
        </div>

        {/* 4. Corporate Actions & Filings Tab */}
        <div
          role="tabpanel"
          id="panel-corporate"
          aria-labelledby="tab-corporate"
          hidden={activeTab !== "corporate"}
          className={activeTab === "corporate" ? "flex flex-col gap-8 animate-fade-in" : "hidden"}
        >
          <DividendHistory records={company.dividend_history} />
          <Announcements records={company.announcements} />
          <CorporateActionsTimeline actions={company.corporate_actions} />
        </div>

        {/* 5. News Tab */}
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
