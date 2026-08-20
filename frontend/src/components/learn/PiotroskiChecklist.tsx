"use client";

import { useMemo, useState } from "react";

type Criterion = {
  id: string;
  category: "Profitability" | "Leverage & Liquidity" | "Operating Efficiency";
  title: string;
  description: string;
};

const CRITERIA: Criterion[] = [
  {
    id: "c1",
    category: "Profitability",
    title: "Positive Net Income (ROA > 0)",
    description: "Net profit after tax in the current year is positive.",
  },
  {
    id: "c2",
    category: "Profitability",
    title: "Positive Operating Cash Flow (CFO > 0)",
    description: "Cash flow from operations in the current year is positive.",
  },
  {
    id: "c3",
    category: "Profitability",
    title: "Higher ROA YoY (ROA > Previous ROA)",
    description: "Return on Assets is higher than the previous fiscal year.",
  },
  {
    id: "c4",
    category: "Profitability",
    title: "Quality of Earnings (CFO > Net Income)",
    description: "Operating cash flow exceeds net profit (no aggressive accrual inflation).",
  },
  {
    id: "c5",
    category: "Leverage & Liquidity",
    title: "Lower Long-Term Debt YoY",
    description: "Long-term debt-to-assets ratio is lower than previous year.",
  },
  {
    id: "c6",
    category: "Leverage & Liquidity",
    title: "Higher Current Ratio YoY",
    description: "Current assets ÷ Current liabilities improved compared to last year.",
  },
  {
    id: "c7",
    category: "Leverage & Liquidity",
    title: "Zero Equity Dilution (No New Shares Issued)",
    description: "Total outstanding shares did not increase during the year.",
  },
  {
    id: "c8",
    category: "Operating Efficiency",
    title: "Higher Gross Margin YoY",
    description: "Gross margin percentage is higher than the previous year.",
  },
  {
    id: "c9",
    category: "Operating Efficiency",
    title: "Higher Asset Turnover YoY",
    description: "Revenue ÷ Total assets ratio improved compared to last year.",
  },
];

export function PiotroskiChecklist() {
  const [checkedIds, setCheckedIds] = useState<Set<string>>(
    () => new Set(["c1", "c2", "c3", "c4", "c5", "c6", "c8"]),
  );

  const score = checkedIds.size;

  const verdict = useMemo(() => {
    if (score >= 8) {
      return {
        tier: "Strong Quality Compounder (F-Score 8-9)",
        tone: "text-emerald-400 border-emerald-500/30 bg-emerald-500/10",
        detail: "Institutional grade balance sheet, expanding margins, and superior earnings quality.",
      };
    }
    if (score >= 5) {
      return {
        tier: "Average / Stable Fundamental Health (F-Score 5-7)",
        tone: "text-accent border-accent/30 bg-accent/10",
        detail: "Stable financial position with moderate operational efficiency.",
      };
    }
    return {
      tier: "Weak / Distress Risk (F-Score 0-4)",
      tone: "text-rose-400 border-rose-500/30 bg-rose-500/10",
      detail: "Deteriorating margins, rising leverage, or severe accrual earnings drag.",
    };
  }, [score]);

  function toggleCriterion(id: string) {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-6 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border/50 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="rounded bg-accent/10 px-2 py-0.5 text-label uppercase text-accent font-medium">
              Interactive Lab
            </span>
            <span className="text-label text-text-secondary">Forensic Accounting</span>
          </div>
          <h3 className="font-display text-section-heading text-text-primary mt-1">
            Piotroski 9-Point F-Score Checklist
          </h3>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-label font-medium border ${verdict.tone}`}>
            {verdict.tier}
          </span>
        </div>
      </div>

      {/* Checklist Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {(["Profitability", "Leverage & Liquidity", "Operating Efficiency"] as const).map(
          (cat) => {
            const items = CRITERIA.filter((c) => c.category === cat);
            return (
              <div key={cat} className="flex flex-col gap-3 rounded-lg border border-border/60 bg-elevated/40 p-4">
                <span className="text-label uppercase text-text-secondary font-semibold border-b border-border/40 pb-1.5">
                  {cat}
                </span>
                <div className="flex flex-col gap-2.5">
                  {items.map((item) => {
                    const isChecked = checkedIds.has(item.id);
                    return (
                      <label
                        key={item.id}
                        className="flex items-start gap-2.5 cursor-pointer select-none group"
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleCriterion(item.id)}
                          className="mt-1 h-4 w-4 rounded border-border text-accent focus:ring-accent accent-accent cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span
                            className={`text-body text-sm font-medium transition-colors ${
                              isChecked ? "text-text-primary" : "text-text-secondary"
                            }`}
                          >
                            {item.title}
                          </span>
                          <span className="text-caption text-text-secondary text-xs">
                            {item.description}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>
            );
          },
        )}
      </div>

      {/* Score Summary Card */}
      <div className="bg-elevated/80 rounded-xl p-5 border border-border/80 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex flex-col">
          <span className="text-label uppercase text-text-secondary">Computed Piotroski F-Score</span>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-3xl font-display font-bold text-accent tabular-nums">
              {score} / 9 Points
            </span>
            <span className="text-body text-text-secondary text-sm">
              ({((score / 9) * 100).toFixed(0)}% criteria passed)
            </span>
          </div>
          <p className="text-caption text-text-secondary mt-1 max-w-xl">
            {verdict.detail}
          </p>
        </div>

        <div className="flex shrink-0 gap-2">
          <button
            type="button"
            onClick={() => setCheckedIds(new Set(CRITERIA.map((c) => c.id)))}
            className="rounded-md border border-border px-3 py-1.5 text-caption font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors"
          >
            Select All
          </button>
          <button
            type="button"
            onClick={() => setCheckedIds(new Set())}
            className="rounded-md border border-border px-3 py-1.5 text-caption font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors"
          >
            Clear All
          </button>
        </div>
      </div>
    </div>
  );
}
