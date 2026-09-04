"use client";

import React, { useState, useEffect, useMemo, memo } from "react";
import {
  BookOpen,
  TrendingUp,
  AlertTriangle,
  Plus,
  Trash2,
  Copy,
  Check,
  ShieldAlert,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import type { CompanyDetail, CompanyForensicsResponse } from "@/lib/types";

export interface MonitoredAssumption {
  id: string;
  metric: string;
  operator: ">=" | "<=" | ">" | "<";
  targetThreshold: number;
  unit: "%" | "x" | "₹ Cr";
  currentValue: number | null;
  notes?: string;
}

export interface InvestmentThesisState {
  bullCase: string;
  bearCase: string;
  catalysts: string;
  targetPrice: string;
  timeHorizon: string;
  status: "ACTIVE" | "WATCHLIST" | "REVIEW_NEEDED" | "INVALIDATED";
  assumptions: MonitoredAssumption[];
  lastUpdated: string;
}

export interface InvestmentThesisJournalProps {
  company: CompanyDetail;
  forensics?: CompanyForensicsResponse | null;
  symbol: string;
}

const STORAGE_KEY_PREFIX = "thescreener_thesis_";

export const InvestmentThesisJournal = memo(function InvestmentThesisJournal({
  company,
  forensics,
  symbol,
}: InvestmentThesisJournalProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [copied, setCopied] = useState(false);

  // Extract current actual metrics from company data
  const snapshot = company.snapshot;
  const latestAnnual = company.financials?.annual?.[0];
  const currentMetrics = useMemo(() => {
    const shareholdingTrend = company.shareholding?.trend;
    const latestPledge = shareholdingTrend && shareholdingTrend.length > 0 ? shareholdingTrend[shareholdingTrend.length - 1].promoter_pledge_pct : 0;
    return {
      roce: snapshot?.roce ?? null,
      roe: snapshot?.roe ?? null,
      de: latestAnnual?.debt_to_equity ?? null,
      pe: snapshot?.pe ?? null,
      pledge: latestPledge,
      piotroski: forensics?.piotroski_f_score?.score ?? null,
    };
  }, [snapshot, latestAnnual, company.shareholding, forensics]);

  // Initial default state
  const defaultState: InvestmentThesisState = useMemo(() => ({
    bullCase: `${company.name} enjoys strong market leadership and compounding capital returns across economic cycles.`,
    bearCase: "Margin compression from competitive pricing or raw material inflation; capital allocation missteps.",
    catalysts: "Upcoming capacity expansion, product launches, and operating leverage expansion.",
    targetPrice: "",
    timeHorizon: "3-5 Years",
    status: "ACTIVE",
    assumptions: [
      {
        id: "asm-1",
        metric: "ROCE",
        operator: ">=",
        targetThreshold: 18.0,
        unit: "%",
        currentValue: currentMetrics.roce,
        notes: "Capital efficiency moat hurdle",
      },
      {
        id: "asm-2",
        metric: "Promoter Pledge",
        operator: "<=",
        targetThreshold: 5.0,
        unit: "%",
        currentValue: currentMetrics.pledge,
        notes: "Governance risk tolerance",
      },
      {
        id: "asm-3",
        metric: "Debt-to-Equity",
        operator: "<=",
        targetThreshold: 0.5,
        unit: "x",
        currentValue: currentMetrics.de,
        notes: "Balance sheet leverage ceiling",
      },
    ],
    lastUpdated: new Date().toISOString().split("T")[0],
  }), [company.name, currentMetrics]);

  const [thesis, setThesis] = useState<InvestmentThesisState>(defaultState);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load from local storage
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY_PREFIX}${symbol.toUpperCase()}`);
      if (saved) {
        const parsed = JSON.parse(saved) as InvestmentThesisState;
        // Sync latest live values into assumptions
        const syncedAssumptions = parsed.assumptions.map((asm) => {
          let updatedVal = asm.currentValue;
          if (asm.metric === "ROCE") updatedVal = currentMetrics.roce;
          if (asm.metric === "Debt-to-Equity") updatedVal = currentMetrics.de;
          if (asm.metric === "Promoter Pledge") updatedVal = currentMetrics.pledge;
          return { ...asm, currentValue: updatedVal };
        });
        setThesis({ ...parsed, assumptions: syncedAssumptions });
      }
    } catch {
      // Fallback to default
    } finally {
      setIsLoaded(true);
    }
  }, [symbol, currentMetrics]);

  // Save to local storage
  const saveThesis = (updated: InvestmentThesisState) => {
    setThesis(updated);
    try {
      localStorage.setItem(`${STORAGE_KEY_PREFIX}${symbol.toUpperCase()}`, JSON.stringify(updated));
    } catch {
      // Ignore quota errors
    }
  };

  // Evaluate assumptions for invalidations
  const invalidations = useMemo(() => {
    return thesis.assumptions.filter((asm) => {
      if (asm.currentValue === null || asm.currentValue === undefined) return false;
      switch (asm.operator) {
        case ">=":
          return asm.currentValue < asm.targetThreshold;
        case "<=":
          return asm.currentValue > asm.targetThreshold;
        case ">":
          return asm.currentValue <= asm.targetThreshold;
        case "<":
          return asm.currentValue >= asm.targetThreshold;
        default:
          return false;
      }
    });
  }, [thesis.assumptions]);

  const handleAddAssumption = () => {
    const newAsm: MonitoredAssumption = {
      id: `asm-${Date.now()}`,
      metric: "ROCE",
      operator: ">=",
      targetThreshold: 20.0,
      unit: "%",
      currentValue: currentMetrics.roce,
      notes: "Custom operational threshold",
    };
    saveThesis({
      ...thesis,
      assumptions: [...thesis.assumptions, newAsm],
      lastUpdated: new Date().toISOString().split("T")[0],
    });
  };

  const handleDeleteAssumption = (id: string) => {
    saveThesis({
      ...thesis,
      assumptions: thesis.assumptions.filter((a) => a.id !== id),
      lastUpdated: new Date().toISOString().split("T")[0],
    });
  };

  const handleCopyMemo = () => {
    const lines = [
      `# Institutional Investment Thesis: ${company.name} (${symbol})`,
      `**Status**: ${invalidations.length > 0 ? "⚠️ THESIS REVIEW NEEDED (Assumptions Breached)" : thesis.status}`,
      `**Horizon**: ${thesis.timeHorizon} | **Target**: ${thesis.targetPrice || "N/A"} | **Updated**: ${thesis.lastUpdated}`,
      "",
      "## Bull Case & Value Drivers",
      thesis.bullCase,
      "",
      "## Bear Case & Critical Risks",
      thesis.bearCase,
      "",
      "## Catalysts",
      thesis.catalysts,
      "",
      "## Monitored Assumptions & Tripwires",
      "| Metric | Condition | Target | Current Actual | Status | Notes |",
      "|---|---|---|---|---|---|",
      ...thesis.assumptions.map((asm) => {
        const isBreached = invalidations.some((inv) => inv.id === asm.id);
        return `| ${asm.metric} | ${asm.operator} | ${asm.targetThreshold}${asm.unit} | ${asm.currentValue !== null ? `${asm.currentValue}${asm.unit}` : "N/A"} | ${isBreached ? "⚠️ BREACHED" : "✅ INTACT"} | ${asm.notes || ""} |`;
      }),
      "",
      `*Exported from TheScreener Investment Intelligence OS for ${symbol}*`,
    ];

    navigator.clipboard.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  if (!isLoaded) return null;

  return (
    <div
      data-testid="investment-thesis-journal"
      className="rounded-2xl border border-border bg-surface shadow-sm overflow-hidden"
    >
      {/* Header bar */}
      <div className="p-5 sm:p-6 border-b border-border/80 bg-elevated/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent select-none shrink-0">
            <BookOpen className="w-5 h-5" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="font-display text-base sm:text-lg font-bold text-text-primary">
                Structured Investment Thesis &amp; Invalidation Radar
              </h3>
              <span className="rounded bg-elevated px-2 py-0.5 text-[10px] font-mono uppercase font-semibold text-text-secondary">
                OS Stage 8 · Thesis
              </span>
              {invalidations.length > 0 ? (
                <span className="rounded bg-loss/10 border border-loss/20 px-2 py-0.5 text-[10px] font-mono uppercase font-semibold text-loss flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  {invalidations.length} Assumption Breached
                </span>
              ) : (
                <span className="rounded bg-gain/10 border border-gain/20 px-2 py-0.5 text-[10px] font-mono uppercase font-semibold text-gain flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  All Assumptions Intact
                </span>
              )}
            </div>
            <p className="text-xs text-text-secondary mt-0.5">
              Formulate your investment hypothesis, define automated quantitative tripwires, and detect thesis invalidations.
            </p>
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            data-testid="copy-thesis-memo-btn"
            onClick={handleCopyMemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface hover:bg-elevated text-xs font-medium text-text-primary transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-gain" /> : <Copy className="w-3.5 h-3.5 text-text-secondary" />}
            <span>{copied ? "Memo Copied" : "Export Memo"}</span>
          </button>
          <button
            type="button"
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg border border-border bg-surface hover:bg-elevated text-text-secondary hover:text-text-primary transition-colors cursor-pointer"
            aria-label={isExpanded ? "Collapse thesis journal" : "Expand thesis journal"}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {isExpanded && (
        <div className="p-5 sm:p-6 space-y-6">
          {/* Active Invalidation Warning Banner */}
          {invalidations.length > 0 && (
            <div
              data-testid="thesis-invalidation-alert"
              className="rounded-xl border border-loss/30 bg-loss/10 p-4 flex items-start gap-3"
            >
              <ShieldAlert className="w-5 h-5 text-loss shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs">
                <h4 className="font-bold text-loss uppercase tracking-wider text-[11px]">
                  Thesis Invalidation Triggered
                </h4>
                <p className="text-text-primary">
                  The latest reported financials violated {invalidations.length} monitored assumption{invalidations.length > 1 ? "s" : ""}. Review your holding rationale:
                </p>
                <ul className="list-disc list-inside space-y-0.5 text-text-secondary font-mono pt-1">
                  {invalidations.map((inv) => (
                    <li key={inv.id}>
                      <span className="text-text-primary font-semibold">{inv.metric}:</span> Current actual{" "}
                      <span className="text-loss font-bold">{inv.currentValue}{inv.unit}</span> breached threshold of{" "}
                      <span className="text-text-primary">{inv.operator} {inv.targetThreshold}{inv.unit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          {/* Bull vs Bear Case Split */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Bull Case */}
            <div className="rounded-xl border border-border/80 bg-elevated/20 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gain">
                <TrendingUp className="w-4 h-4" />
                <span>Bull Case &amp; Compounder Hypotheses</span>
              </div>
              <textarea
                value={thesis.bullCase}
                onChange={(e) => saveThesis({ ...thesis, bullCase: e.target.value })}
                rows={3}
                placeholder="What is your core investment hypothesis? What will drive revenue and multiple expansion?"
                className="w-full bg-surface border border-border rounded-lg p-3 text-xs text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent resize-y"
              />
            </div>

            {/* Bear Case */}
            <div className="rounded-xl border border-border/80 bg-elevated/20 p-4 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-loss">
                <AlertTriangle className="w-4 h-4" />
                <span>Bear Case &amp; Downside Vulnerabilities</span>
              </div>
              <textarea
                value={thesis.bearCase}
                onChange={(e) => saveThesis({ ...thesis, bearCase: e.target.value })}
                rows={3}
                placeholder="What could kill the investment? What are the key business and valuation risks?"
                className="w-full bg-surface border border-border rounded-lg p-3 text-xs text-text-primary placeholder:text-text-secondary/50 focus:outline-none focus:border-accent resize-y"
              />
            </div>
          </div>

          {/* Monitored Assumptions & Tripwires Table */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-text-primary">
                  Monitored Quantitative Assumptions &amp; Invalidation Tripwires
                </h4>
                <p className="text-[11px] text-text-secondary">
                  The OS compares current filings against these thresholds to alert you if your thesis breaks.
                </p>
              </div>
              <button
                type="button"
                data-testid="add-assumption-btn"
                onClick={handleAddAssumption}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-accent/10 hover:bg-accent/20 text-accent text-xs font-medium transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Assumption</span>
              </button>
            </div>

            <div className="border border-border rounded-xl overflow-hidden">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-elevated/40 text-[10px] font-mono font-semibold text-text-secondary uppercase">
                    <th className="py-2.5 px-3">Metric</th>
                    <th className="py-2.5 px-3">Condition</th>
                    <th className="py-2.5 px-3">Target Threshold</th>
                    <th className="py-2.5 px-3">Current Actual</th>
                    <th className="py-2.5 px-3">Tripwire Status</th>
                    <th className="py-2.5 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border font-mono">
                  {thesis.assumptions.map((asm) => {
                    const isBreached = invalidations.some((inv) => inv.id === asm.id);
                    return (
                      <tr key={asm.id} className="hover:bg-elevated/20 transition-colors">
                        <td className="py-2.5 px-3 font-semibold text-text-primary font-sans">
                          {asm.metric}
                        </td>
                        <td className="py-2.5 px-3 text-text-secondary">
                          {asm.operator}
                        </td>
                        <td className="py-2.5 px-3 text-accent font-semibold">
                          {asm.targetThreshold}{asm.unit}
                        </td>
                        <td className="py-2.5 px-3 font-semibold">
                          {asm.currentValue !== null ? (
                            <span className={isBreached ? "text-loss" : "text-gain"}>
                              {asm.currentValue}{asm.unit}
                            </span>
                          ) : (
                            <span className="text-text-secondary">N/A</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${
                              isBreached
                                ? "bg-loss/10 text-loss border border-loss/20"
                                : "bg-gain/10 text-gain border border-gain/20"
                            }`}
                          >
                            {isBreached ? "⚠️ Breached" : "✅ In-Tact"}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteAssumption(asm.id)}
                            className="p-1 rounded hover:bg-elevated text-text-secondary hover:text-loss transition-colors cursor-pointer"
                            title="Delete assumption"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
