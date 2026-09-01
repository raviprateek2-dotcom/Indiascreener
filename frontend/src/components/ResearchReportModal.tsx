"use client";

import React, { useState, useEffect, useMemo, memo } from "react";
import {
  FileText,
  Printer,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Building2,
  TrendingUp,
  BarChart3,
  Users,
  AlertTriangle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import type {
  CompanyDetail,
  CompanyForensicsResponse,
  ValuationModelsResponse,
  AnalystSummaryResponse,
  ForecastsResponse,
} from "@/lib/types";
import {
  compileInstitutionalReportData,
  type InstitutionalReportData,
} from "@/lib/pdfReportGenerator";

export interface ResearchReportModalProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  valuation?: ValuationModelsResponse | null;
  analyst?: AnalystSummaryResponse | null;
  forecasts?: ForecastsResponse | null;
}

function ResearchReportModalComponent({
  company,
  forensics,
  valuation,
  analyst,
  forecasts,
}: ResearchReportModalProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activePage, setActivePage] = useState<number>(1); // 1, 2, 3, 4, or 0 for All

  const reportData: InstitutionalReportData = useMemo(() => {
    return compileInstitutionalReportData(company, forensics, valuation, analyst, forecasts);
  }, [company, forensics, valuation, analyst, forecasts]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && isOpen) {
        setIsOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border border-accent/40 bg-accent/10 text-accent text-xs font-semibold hover:bg-accent/20 transition-all press-scale"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        title="Generate 4-Page Institutional Research Teardown PDF"
      >
        <FileText className="w-3.5 h-3.5 text-accent" />
        <span>4-Page PDF Teardown</span>
        <span className="text-[9px] px-1 py-0.2 rounded bg-accent text-accent-contrast font-mono font-bold">
          INSTITUTIONAL
        </span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${company.name} 4-Page Institutional Research Teardown`}
          className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-base/85 backdrop-blur-md animate-in fade-in duration-150 overflow-y-auto"
        >
          <div
            className="w-full max-w-4xl bg-surface border border-border rounded-2xl shadow-2xl flex flex-col max-h-[95vh] overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header & Navigation Strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-border bg-surface-muted/40">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="p-1.5 rounded-lg bg-accent/15 text-accent">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <h3 className="font-display text-sm sm:text-base font-bold text-text-primary truncate">
                    {company.name} ({company.symbol}) — Institutional Research Teardown
                  </h3>
                  <p className="text-[11px] text-text-secondary">
                    4-Page Comprehensive Equity Tearsheet • {company.sector} • {company.industry}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {/* Print / Save to PDF Button */}
                <button
                  type="button"
                  onClick={handlePrint}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:bg-accent/90 transition-all press-scale"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>

                {/* Close Button */}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors"
                  aria-label="Close research report modal"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Page Navigation Tabs */}
            <div className="flex items-center justify-between px-5 py-2 border-b border-border/70 bg-base/50 text-xs">
              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { num: 1, label: "Page 1: Executive Overview" },
                  { num: 2, label: "Page 2: Financials & DuPont" },
                  { num: 3, label: "Page 3: Shareholding & Smart Money" },
                  { num: 4, label: "Page 4: Forensics & Peers" },
                  { num: 0, label: "All 4 Pages (Print View)" },
                ].map((tab) => (
                  <button
                    key={tab.num}
                    type="button"
                    onClick={() => setActivePage(tab.num)}
                    className={`px-3 py-1 rounded-md font-semibold transition-all whitespace-nowrap ${
                      activePage === tab.num
                        ? "bg-accent/15 text-accent border border-accent/30 shadow-xs"
                        : "text-text-secondary hover:text-text-primary hover:bg-elevated"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {activePage !== 0 && (
                <div className="hidden sm:flex items-center gap-1 text-text-secondary">
                  <button
                    type="button"
                    disabled={activePage <= 1}
                    onClick={() => setActivePage((p) => Math.max(1, p - 1))}
                    className="p-1 rounded hover:bg-elevated disabled:opacity-30"
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="font-mono text-[11px] font-bold">
                    Page {activePage} of 4
                  </span>
                  <button
                    type="button"
                    disabled={activePage >= 4}
                    onClick={() => setActivePage((p) => Math.min(4, p + 1))}
                    className="p-1 rounded hover:bg-elevated disabled:opacity-30"
                    aria-label="Next page"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Scrollable Document Body (Simulating A4 Pages) */}
            <div className="p-4 sm:p-6 overflow-y-auto max-h-[calc(90vh-140px)] flex flex-col gap-8 bg-base/30">
              {/* PAGE 1: EXECUTIVE OVERVIEW */}
              {(activePage === 1 || activePage === 0) && (
                <div className="rounded-xl border border-border bg-surface p-5 sm:p-7 shadow-sm flex flex-col gap-5 page-break-after">
                  {/* Page Header Strip */}
                  <div className="flex items-center justify-between border-b-2 border-accent pb-3">
                    <div>
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-accent">
                        THESCREENER.IN • INSTITUTIONAL EQUITY RESEARCH
                      </span>
                      <h2 className="font-display text-xl sm:text-2xl font-black text-text-primary mt-0.5">
                        {reportData.page1.name} ({reportData.page1.symbol})
                      </h2>
                      <p className="text-xs text-text-secondary mt-0.5">
                        Exchange: {reportData.page1.exchange} • Sector: {reportData.page1.sector} • Industry: {reportData.page1.industry}
                      </p>
                    </div>

                    <div className="text-right">
                      <div className="text-xl sm:text-2xl font-mono font-black text-text-primary">
                        {reportData.page1.cmp}
                      </div>
                      <div className="text-xs font-semibold text-gain">
                        {reportData.page1.dayChangePct}
                      </div>
                      <span className="text-[10px] font-mono text-text-secondary uppercase">
                        MCap: {reportData.page1.marketCapCr}
                      </span>
                    </div>
                  </div>

                  {/* Section Title */}
                  <div className="flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-accent" />
                      1. Executive Overview &amp; Valuation Multiples
                    </h3>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-surface-muted border border-border text-text-secondary">
                      PAGE 1 OF 4
                    </span>
                  </div>

                  {/* 8-Multiples Key Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">P/E Ratio</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page1.peRatio}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">P/B Ratio</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page1.pbRatio}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Return on Equity</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-gain mt-0.5">
                        {reportData.page1.roe}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">ROCE</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-gain mt-0.5">
                        {reportData.page1.roce}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Dividend Yield</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page1.dividendYield}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">PEG Ratio</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page1.pegRatio}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">52-Week Range</span>
                      <div className="text-xs font-mono font-semibold text-text-primary mt-0.5">
                        {reportData.page1.low52wk} - {reportData.page1.high52wk}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Earnings Yield</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page1.earningsYield}
                      </div>
                    </div>
                  </div>

                  {/* Quantitative Safety & Factor Ratings */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-3.5 rounded-xl bg-surface-muted/40 border border-border flex flex-col gap-2">
                      <span className="text-xs font-bold uppercase text-text-primary flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-gain" />
                        Forensic Safety Scorecards
                      </span>
                      <div className="flex items-center justify-between text-xs pt-1 border-t border-border/50">
                        <span className="text-text-secondary">Piotroski F-Score:</span>
                        <span className="font-mono font-bold text-gain">{reportData.page1.piotroskiScore}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-secondary">Altman Z-Score:</span>
                        <span className="font-mono font-bold text-text-primary">{reportData.page1.altmanScore}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-text-secondary">Market Cap Tier:</span>
                        <span className="font-bold text-accent">{reportData.page1.capTier}</span>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-surface-muted/40 border border-border flex flex-col gap-2">
                      <span className="text-xs font-bold uppercase text-text-primary flex items-center gap-1.5">
                        <BarChart3 className="w-4 h-4 text-accent" />
                        QVGM Institutional Grades
                      </span>
                      <div className="grid grid-cols-4 gap-1 pt-1 text-center font-mono">
                        <div className="p-1.5 rounded bg-surface border border-border">
                          <span className="text-[9px] uppercase text-text-secondary block">Quality</span>
                          <span className="text-xs font-black text-gain">{reportData.page1.qvgmGrades.quality}</span>
                        </div>
                        <div className="p-1.5 rounded bg-surface border border-border">
                          <span className="text-[9px] uppercase text-text-secondary block">Value</span>
                          <span className="text-xs font-black text-text-primary">{reportData.page1.qvgmGrades.value}</span>
                        </div>
                        <div className="p-1.5 rounded bg-surface border border-border">
                          <span className="text-[9px] uppercase text-text-secondary block">Growth</span>
                          <span className="text-xs font-black text-gain">{reportData.page1.qvgmGrades.growth}</span>
                        </div>
                        <div className="p-1.5 rounded bg-surface border border-border">
                          <span className="text-[9px] uppercase text-text-secondary block">Momentum</span>
                          <span className="text-xs font-black text-accent">{reportData.page1.qvgmGrades.momentum}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Executive Thesis & Verdict */}
                  <div className="p-3.5 rounded-xl bg-accent/5 border border-accent/20 text-xs">
                    <span className="font-bold text-accent uppercase tracking-wider block mb-1">
                      Institutional Executive Thesis &amp; Summary
                    </span>
                    <p className="text-text-secondary leading-relaxed font-sans">
                      {reportData.page1.verdictSummary}
                    </p>
                  </div>
                </div>
              )}

              {/* PAGE 2: FINANCIAL STATEMENTS & DUPONT */}
              {(activePage === 2 || activePage === 0) && (
                <div className="rounded-xl border border-border bg-surface p-5 sm:p-7 shadow-sm flex flex-col gap-5 page-break-after">
                  {/* Page Header */}
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                      <h3 className="font-display text-sm font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
                        <TrendingUp className="w-4 h-4 text-accent" />
                        2. 10-Year Financial Statements &amp; DuPont ROE
                      </h3>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        Historical Financial Trajectory and Return on Equity Decomposition
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-surface-muted border border-border text-text-secondary">
                      PAGE 2 OF 4
                    </span>
                  </div>

                  {/* Annual Statements Table */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Annual Financials (INR)</span>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-xs text-left font-mono">
                        <thead className="bg-surface-muted text-text-secondary text-[11px] font-semibold">
                          <tr>
                            <th className="p-2 font-sans">Period</th>
                            <th className="p-2 text-right">Revenue</th>
                            <th className="p-2 text-right">OPM %</th>
                            <th className="p-2 text-right">Net Profit</th>
                            <th className="p-2 text-right">EPS</th>
                            <th className="p-2 text-right">Free Cash Flow</th>
                            <th className="p-2 text-right">D/E</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {reportData.page2.annualStatements.map((row) => (
                            <tr key={row.fiscalYear} className="hover:bg-surface-muted/30">
                              <td className="p-2 font-sans font-bold text-text-primary">{row.fiscalYear}</td>
                              <td className="p-2 text-right text-text-primary">{row.revenue}</td>
                              <td className="p-2 text-right text-gain">{row.operatingMargin}</td>
                              <td className="p-2 text-right text-text-primary">{row.netProfit}</td>
                              <td className="p-2 text-right text-text-secondary">{row.eps}</td>
                              <td className="p-2 text-right text-text-secondary">{row.fcf}</td>
                              <td className="p-2 text-right text-text-secondary">{row.debtToEquity}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* DuPont Decomposition Breakdown */}
                  <div className="p-4 rounded-xl bg-surface-muted/40 border border-border flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-text-primary">
                        DuPont 3-Stage Factor Decomposition ({reportData.page2.dupontDecomposition.fiscalYear})
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded bg-gain/15 text-gain-strong border border-gain/30 font-bold">
                        {reportData.page2.dupontDecomposition.driver}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono">
                      <div className="p-2.5 rounded bg-surface border border-border">
                        <span className="text-[10px] uppercase text-text-secondary font-sans block">Net Margin %</span>
                        <span className="text-sm font-bold text-gain">{reportData.page2.dupontDecomposition.netMargin}</span>
                      </div>
                      <div className="p-2.5 rounded bg-surface border border-border">
                        <span className="text-[10px] uppercase text-text-secondary font-sans block">Asset Turnover</span>
                        <span className="text-sm font-bold text-info">{reportData.page2.dupontDecomposition.assetTurnover}x</span>
                      </div>
                      <div className="p-2.5 rounded bg-surface border border-border">
                        <span className="text-[10px] uppercase text-text-secondary font-sans block">Leverage Multiplier</span>
                        <span className="text-sm font-bold text-accent">{reportData.page2.dupontDecomposition.equityMultiplier}x</span>
                      </div>
                      <div className="p-2.5 rounded bg-surface border border-accent/40 bg-accent/5">
                        <span className="text-[10px] uppercase text-accent font-sans block font-bold">Implied ROE</span>
                        <span className="text-base font-extrabold text-text-primary">{reportData.page2.dupontDecomposition.impliedRoe}</span>
                      </div>
                    </div>
                  </div>

                  {/* Quarterly Inflections Grid */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Trailing Quarterly Inflections</span>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-xs text-left font-mono">
                        <thead className="bg-surface-muted text-text-secondary text-[11px] font-semibold">
                          <tr>
                            <th className="p-2 font-sans">Quarter</th>
                            <th className="p-2 text-right">Revenue</th>
                            <th className="p-2 text-right">YoY Growth</th>
                            <th className="p-2 text-right">EBITDA Margin</th>
                            <th className="p-2 text-right">Net Profit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {reportData.page2.quarterlyInflections.map((q) => (
                            <tr key={q.quarter} className="hover:bg-surface-muted/30">
                              <td className="p-2 font-sans font-semibold text-text-primary">{q.quarter}</td>
                              <td className="p-2 text-right text-text-primary">{q.revenue}</td>
                              <td className="p-2 text-right text-gain">{q.revenueGrowthYoY}</td>
                              <td className="p-2 text-right text-text-secondary">{q.ebitdaMargin}</td>
                              <td className="p-2 text-right text-text-primary">{q.netProfit}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PAGE 3: SHAREHOLDING & SMART MONEY */}
              {(activePage === 3 || activePage === 0) && (
                <div className="rounded-xl border border-border bg-surface p-5 sm:p-7 shadow-sm flex flex-col gap-5 page-break-after">
                  {/* Page Header */}
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                      <h3 className="font-display text-sm font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
                        <Users className="w-4 h-4 text-accent" />
                        3. Shareholding Distribution &amp; Smart Money Tracking
                      </h3>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        Promoter, FII, and DII Institutional Ownership Trends &amp; Insider Filings
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-surface-muted border border-border text-text-secondary">
                      PAGE 3 OF 4
                    </span>
                  </div>

                  {/* Shareholding Snapshot Cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Promoter Stake</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-primary mt-0.5">
                        {reportData.page3.promoterPct}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">FII / FPI Stake</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-accent mt-0.5">
                        {reportData.page3.fiiPct}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">DII / Mutual Funds</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-info mt-0.5">
                        {reportData.page3.diiPct}
                      </div>
                    </div>
                    <div className="p-2.5 rounded-lg bg-base border border-border">
                      <span className="text-[10px] uppercase font-bold text-text-secondary">Public &amp; Others</span>
                      <div className="text-sm sm:text-base font-mono font-bold text-text-secondary mt-0.5">
                        {reportData.page3.publicPct}
                      </div>
                    </div>
                  </div>

                  {/* Promoter Pledge Risk Box */}
                  <div className="p-3 rounded-xl bg-surface-muted/40 border border-border flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-gain" />
                      <div>
                        <span className="font-bold text-text-primary">Promoter Pledged Shares</span>
                        <p className="text-[11px] text-text-secondary">
                          Shares encumbered for promoter borrowings
                        </p>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-gain text-sm">
                      {reportData.page3.pledgePct} ({reportData.page3.isPledgeFlagged ? "Flagged Risk" : "Zero / Negligible Pledge"})
                    </span>
                  </div>

                  {/* Institutional Trailing Trajectory */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Quarterly Institutional Holding Shifts</span>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-xs text-left font-mono">
                        <thead className="bg-surface-muted text-text-secondary text-[11px] font-semibold">
                          <tr>
                            <th className="p-2 font-sans">Reporting Quarter</th>
                            <th className="p-2 text-right">Promoter %</th>
                            <th className="p-2 text-right">FII %</th>
                            <th className="p-2 text-right">DII %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {reportData.page3.institutionalTrend.map((t) => (
                            <tr key={t.quarter} className="hover:bg-surface-muted/30">
                              <td className="p-2 font-sans font-semibold text-text-primary">{t.quarter}</td>
                              <td className="p-2 text-right text-text-primary">{t.promoterPct}</td>
                              <td className="p-2 text-right text-accent">{t.fiiPct}</td>
                              <td className="p-2 text-right text-info">{t.diiPct}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Insider Trading Activity Table */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Recent SEBI SAST &amp; PIT Insider Trades</span>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-xs text-left">
                        <thead className="bg-surface-muted text-text-secondary text-[11px] font-semibold">
                          <tr>
                            <th className="p-2">Date</th>
                            <th className="p-2">Insider Name</th>
                            <th className="p-2">Category</th>
                            <th className="p-2 text-center">Type</th>
                            <th className="p-2 text-right font-mono">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60 text-xs">
                          {reportData.page3.insiderRecentTrades.map((it, idx) => (
                            <tr key={idx} className="hover:bg-surface-muted/30">
                              <td className="p-2 font-mono text-text-secondary">{it.date}</td>
                              <td className="p-2 font-semibold text-text-primary">{it.insiderName}</td>
                              <td className="p-2 text-text-secondary">{it.category}</td>
                              <td className="p-2 text-center">
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-gain/15 text-gain-strong">
                                  {it.type}
                                </span>
                              </td>
                              <td className="p-2 text-right font-mono font-bold text-text-primary">{it.value}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* PAGE 4: FORENSIC SCORECARD, PEERS & DISCLAIMER */}
              {(activePage === 4 || activePage === 0) && (
                <div className="rounded-xl border border-border bg-surface p-5 sm:p-7 shadow-sm flex flex-col gap-5">
                  {/* Page Header */}
                  <div className="flex items-center justify-between border-b border-border pb-3">
                    <div>
                      <h3 className="font-display text-sm font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-accent" />
                        4. Forensic Quality Scorecard &amp; Peer Matrix
                      </h3>
                      <p className="text-[11px] text-text-secondary mt-0.5">
                        Accounting Hygiene, Peer Valuation Benchmark &amp; Regulatory Disclosures
                      </p>
                    </div>
                    <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded bg-surface-muted border border-border text-text-secondary">
                      PAGE 4 OF 4
                    </span>
                  </div>

                  {/* Forensic Accounting Quality Checks */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Forensic Quality Checklist</span>
                    <div className="divide-y divide-border/60 rounded-xl border border-border bg-base/40 overflow-hidden">
                      {reportData.page4.forensicChecklist.map((item, idx) => (
                        <div key={idx} className="p-3 flex items-start justify-between gap-3 text-xs">
                          <div className="flex items-start gap-2">
                            {item.status === "PASS" ? (
                              <CheckCircle2 className="w-4 h-4 text-gain shrink-0 mt-0.5" />
                            ) : (
                              <AlertTriangle className="w-4 h-4 text-accent shrink-0 mt-0.5" />
                            )}
                            <div>
                              <span className="font-bold text-text-primary">{item.name}</span>
                              <p className="text-[11px] text-text-secondary mt-0.5">{item.detail}</p>
                            </div>
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono shrink-0 ${
                              item.status === "PASS"
                                ? "bg-gain/15 text-gain-strong border border-gain/30"
                                : "bg-accent/15 text-accent border border-accent/30"
                            }`}
                          >
                            {item.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Top 5 Sector Peer Matrix */}
                  <div className="flex flex-col gap-2">
                    <span className="text-xs font-bold text-text-primary uppercase">Top Sector Peers Benchmark</span>
                    <div className="overflow-x-auto rounded-lg border border-border">
                      <table className="w-full text-xs text-left font-mono">
                        <thead className="bg-surface-muted text-text-secondary text-[11px] font-semibold">
                          <tr>
                            <th className="p-2 font-sans">Company</th>
                            <th className="p-2 text-right">Market Cap</th>
                            <th className="p-2 text-right">P/E</th>
                            <th className="p-2 text-right">P/B</th>
                            <th className="p-2 text-right">ROE %</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/60">
                          {reportData.page4.peerMatrix.map((peer) => (
                            <tr key={peer.symbol} className="hover:bg-surface-muted/30">
                              <td className="p-2 font-sans font-semibold text-text-primary">{peer.name} ({peer.symbol})</td>
                              <td className="p-2 text-right text-text-secondary">{peer.marketCapCr}</td>
                              <td className="p-2 text-right text-text-primary">{peer.pe}</td>
                              <td className="p-2 text-right text-text-secondary">{peer.pb}</td>
                              <td className="p-2 text-right text-gain font-bold">{peer.roe}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Official SEBI Disclaimer & Methodology */}
                  <div className="p-3.5 rounded-xl bg-surface-muted/60 border border-border text-[11px] text-text-secondary flex flex-col gap-1.5 font-sans leading-relaxed">
                    <span className="font-bold text-text-primary uppercase tracking-wider text-[10px]">
                      Mandatory SEBI Research &amp; Regulatory Disclosures
                    </span>
                    <p>{reportData.page4.sebiDisclaimer}</p>
                    <div className="flex items-center justify-between pt-2 border-t border-border/50 font-mono text-[10px]">
                      <span>TheScreener.in Institutional Intelligence</span>
                      <span>Generated: {reportData.page4.generatedAt}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export const ResearchReportModal = memo(ResearchReportModalComponent);
