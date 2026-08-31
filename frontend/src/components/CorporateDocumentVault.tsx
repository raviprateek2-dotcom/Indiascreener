"use client";

import React, { useState, useMemo } from "react";
import {
  FileText,
  Search,
  Download,
  Eye,
  ExternalLink,
  Filter,
  Calendar,
  Building,
  Headphones,
  BookOpen,
  Briefcase,
  Layers,
  Sparkles,
} from "lucide-react";
import { formatDate } from "@/lib/format";
import type { AnnouncementRecord } from "@/lib/types";
import { DocumentPreviewModal } from "./filings/DocumentPreviewModal";

export type DocumentCategoryFilter =
  | "all"
  | "annual_reports"
  | "presentations"
  | "concalls"
  | "board_outcomes"
  | "regulatory";

interface CorporateDocumentVaultProps {
  records: AnnouncementRecord[];
  companyName: string;
  symbol: string;
}

function classifyRecord(r: AnnouncementRecord): DocumentCategoryFilter {
  const cat = (r.category || "").toLowerCase();
  const title = (r.title || "").toLowerCase();

  if (
    cat.includes("annual report") ||
    title.includes("annual report") ||
    title.includes("integrated report")
  ) {
    return "annual_reports";
  }
  if (
    cat.includes("presentation") ||
    title.includes("presentation") ||
    title.includes("investor presentation") ||
    title.includes("earnings deck")
  ) {
    return "presentations";
  }
  if (
    cat.includes("concall") ||
    cat.includes("transcript") ||
    title.includes("concall") ||
    title.includes("conference call") ||
    title.includes("transcript") ||
    title.includes("audio recording")
  ) {
    return "concalls";
  }
  if (
    cat.includes("board meeting") ||
    cat.includes("outcome") ||
    title.includes("board meeting") ||
    title.includes("outcome") ||
    title.includes("dividend declaration")
  ) {
    return "board_outcomes";
  }
  return "regulatory";
}

function getCategoryBadge(type: DocumentCategoryFilter, rawCat: string) {
  switch (type) {
    case "annual_reports":
      return {
        label: "Annual Report",
        className: "bg-series-3/15 text-series-3 border-series-3/30",
        icon: BookOpen,
      };
    case "presentations":
      return {
        label: "Investor Deck",
        className: "bg-accent/15 text-accent border-accent/30",
        icon: Layers,
      };
    case "concalls":
      return {
        label: "Concall Transcript",
        className: "bg-gain/15 text-gain-strong border-gain/30",
        icon: Headphones,
      };
    case "board_outcomes":
      return {
        label: "Board Outcome",
        className: "bg-series-4/15 text-series-4 border-series-4/30",
        icon: Briefcase,
      };
    default:
      return {
        label: rawCat || "Exchange Filing",
        className: "bg-surface-elevated text-text-secondary border-border/80",
        icon: FileText,
      };
  }
}

export function CorporateDocumentVault({
  records,
  companyName,
  symbol,
}: CorporateDocumentVaultProps) {
  const [activeTab, setActiveTab] = useState<DocumentCategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [previewDoc, setPreviewDoc] = useState<AnnouncementRecord | null>(null);

  const classifiedRecords = useMemo(() => {
    return records.map((r) => ({
      record: r,
      categoryType: classifyRecord(r),
    }));
  }, [records]);

  const tabCounts = useMemo(() => {
    const counts: Record<DocumentCategoryFilter, number> = {
      all: records.length,
      annual_reports: 0,
      presentations: 0,
      concalls: 0,
      board_outcomes: 0,
      regulatory: 0,
    };
    for (const item of classifiedRecords) {
      counts[item.categoryType]++;
    }
    return counts;
  }, [records.length, classifiedRecords]);

  const filteredRecords = useMemo(() => {
    return classifiedRecords.filter((item) => {
      const matchesTab =
        activeTab === "all" || item.categoryType === activeTab;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        item.record.title.toLowerCase().includes(q) ||
        item.record.category.toLowerCase().includes(q);
      return matchesTab && matchesSearch;
    });
  }, [classifiedRecords, activeTab, searchQuery]);

  if (records.length === 0) {
    return (
      <section
        className="rounded-xl border border-border bg-surface p-6 flex flex-col items-center justify-center text-center gap-3"
        aria-labelledby="document-vault-heading"
      >
        <Building className="w-8 h-8 text-text-secondary" />
        <h3
          id="document-vault-heading"
          className="font-display text-base font-bold text-text-primary"
        >
          Corporate Document &amp; Filings Vault
        </h3>
        <p className="text-xs text-text-secondary max-w-md">
          No statutory exchange announcements or PDF filings have been recorded for {symbol} yet.
        </p>
      </section>
    );
  }

  return (
    <section
      className="flex flex-col gap-5 rounded-2xl border border-border/80 bg-surface p-5 sm:p-6 shadow-xs"
      aria-labelledby="document-vault-heading"
    >
      {/* Header & Stats Banner */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/60 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <h2
              id="document-vault-heading"
              className="font-display text-section-heading text-text-primary"
            >
              Corporate Filings &amp; Document Vault
            </h2>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-accent/15 text-accent border border-accent/30">
              <Sparkles className="w-3 h-3" /> SEBI LODR Verified
            </span>
          </div>
          <p className="text-xs text-text-secondary mt-1">
            Audited Annual Reports, Investor Decks, Earnings Concall Transcripts, and Board Resolutions for {companyName} ({symbol})
          </p>
        </div>

        {/* Global Stats */}
        <div className="flex items-center gap-3">
          <div className="px-3 py-1.5 rounded-lg border border-border/60 bg-elevated/40 text-right">
            <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">
              Indexed Documents
            </span>
            <span className="text-sm font-bold font-mono text-accent">
              {records.length} Filings
            </span>
          </div>
          {records[0] && (
            <div className="px-3 py-1.5 rounded-lg border border-border/60 bg-elevated/40 text-right">
              <span className="text-[10px] font-bold text-text-secondary uppercase tracking-wider block">
                Latest Disclosure
              </span>
              <span className="text-sm font-bold font-mono text-text-primary">
                {formatDate(records[0].date)}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Control Bar: Category Tabs & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Category Tabs */}
        <div
          role="tablist"
          aria-label="Document categories"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none"
        >
          {(
            [
              { id: "all", label: "All Documents" },
              { id: "annual_reports", label: "Annual Reports" },
              { id: "presentations", label: "Investor Presentations" },
              { id: "concalls", label: "Concalls & Audio" },
              { id: "board_outcomes", label: "Board Outcomes" },
              { id: "regulatory", label: "Regulatory" },
            ] as const
          ).map((tab) => {
            const count = tabCounts[tab.id];
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all select-none press-scale ${
                  isActive
                    ? "bg-accent text-accent-contrast shadow-xs"
                    : "border border-border/80 bg-surface text-text-secondary hover:text-text-primary hover:bg-elevated"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                    isActive
                      ? "bg-accent-contrast/20 text-accent-contrast"
                      : "bg-surface-elevated text-text-secondary"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="relative min-w-[200px] sm:w-64 shrink-0">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search filings & keywords..."
            className="w-full pl-8.5 pr-3 py-1.5 text-xs rounded-lg border border-border/80 bg-surface text-text-primary placeholder:text-text-secondary/60 focus:outline-hidden focus:ring-2 focus:ring-accent/40"
          />
        </div>
      </div>

      {/* Document Grid / List */}
      {filteredRecords.length === 0 ? (
        <div className="py-12 rounded-xl border border-dashed border-border flex flex-col items-center justify-center text-center gap-2">
          <Filter className="w-6 h-6 text-text-secondary" />
          <p className="text-xs font-semibold text-text-primary">
            No filings match the selected category or search query
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveTab("all");
              setSearchQuery("");
            }}
            className="text-xs text-accent underline hover:opacity-80"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filteredRecords.map(({ record: r, categoryType }, index) => {
            const badge = getCategoryBadge(categoryType, r.category);
            const BadgeIcon = badge.icon;
            const isPdf =
              r.source_url?.toLowerCase().endsWith(".pdf") ||
              r.source_url?.includes(".pdf");

            return (
              <div
                key={index}
                className="group p-4 rounded-xl border border-border/70 bg-elevated/30 hover:bg-elevated/70 hover:border-accent/40 transition-all flex flex-col justify-between gap-3 shadow-2xs"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold border uppercase tracking-wider ${badge.className}`}
                    >
                      <BadgeIcon className="w-3 h-3" />
                      {badge.label}
                    </span>
                    <span className="text-[11px] font-mono text-text-secondary flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {formatDate(r.date)}
                    </span>
                  </div>

                  <h3
                    className="text-xs sm:text-sm font-semibold text-text-primary line-clamp-2 group-hover:text-accent transition-colors"
                    title={r.title}
                  >
                    {r.title}
                  </h3>
                </div>

                {/* Card Footer Actions */}
                <div className="flex items-center justify-between pt-2 border-t border-border/40 gap-2">
                  <span className="text-[10px] text-text-secondary truncate">
                    {r.category}
                  </span>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(r)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-accent/15 hover:bg-accent text-accent hover:text-accent-contrast text-xs font-semibold transition-all press-scale"
                      title="1-Click Document Preview"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Preview</span>
                    </button>

                    {r.source_url && (
                      <a
                        href={r.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 p-1 rounded-md border border-border hover:bg-surface text-text-secondary hover:text-text-primary transition-colors press-scale"
                        title={isPdf ? "Download Source PDF" : "Open Source Disclosure"}
                      >
                        {isPdf ? (
                          <Download className="w-3.5 h-3.5" />
                        ) : (
                          <ExternalLink className="w-3.5 h-3.5" />
                        )}
                      </a>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* In-App Interactive Modal Viewer */}
      <DocumentPreviewModal
        document={previewDoc}
        companyName={companyName}
        symbol={symbol}
        onClose={() => setPreviewDoc(null)}
      />
    </section>
  );
}
