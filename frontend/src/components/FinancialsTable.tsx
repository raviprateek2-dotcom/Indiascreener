"use client";

/**
 * Multi-period financials — BUILD_PLAN.md Prompt 5 + V2 Upgrade Phase 2.
 *
 * Decomposed architecture:
 * - financialsRows: row definitions, metrics registry mapping, and formatters
 * - FinancialsPeriodTable: spreadsheet-like table with sticky metric column, sparklines, and YoY highlights
 * - FinancialsCardView: mobile-friendly card view
 * - CompoundedGrowth: historical CAGR table
 */import { useState } from "react";
import { formatDate } from "@/lib/format";
import type { AnnualPeriod, Financials } from "@/lib/types";

import { CompoundedGrowth } from "./financials/CompoundedGrowth";
import { FinancialsCardView } from "./financials/FinancialsCardView";
import { FinancialsPeriodTable } from "./financials/FinancialsPeriodTable";
import { QuarterlyInflectionCard } from "./financials/QuarterlyInflectionCard";
import { RevenueWaterfall } from "./financials/RevenueWaterfall";
import { CashFlowWaterfall } from "./financials/CashFlowWaterfall";
import { DynamicRowInspector } from "./financials/DynamicRowInspector";
import { Maximize2, Minimize2 } from "lucide-react";
import { triggerHaptic } from "@/lib/haptics";
import {
  ANNUAL_ROWS,
  BALANCE_SHEET_ROWS,
  CASH_FLOW_ROWS,
  INCOME_DETAIL_ROWS,
  PERIODS_PER_YEAR,
  QUARTERLY_ROWS,
  RATIO_ROWS,
  type Row,
} from "./financials/financialsRows";

type Basis = "annual" | "quarterly";
type Layout = "table" | "cards";

function BasisToggle({
  value,
  onChange,
  quarterlyDisabled,
}: {
  value: Basis;
  onChange: (next: Basis) => void;
  quarterlyDisabled: boolean;
}) {
  const options: { key: Basis; label: string; disabled: boolean }[] = [
    { key: "annual", label: "Annual", disabled: false },
    { key: "quarterly", label: "Quarterly", disabled: quarterlyDisabled },
  ];

  return (
    <div role="tablist" aria-label="Reporting period" className="flex gap-1 bg-surface p-1 rounded-md border border-border">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="financials-panel"
            disabled={option.disabled}
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1 text-label uppercase transition-all select-none press-scale",
              selected
                ? "bg-elevated text-text-primary font-medium shadow-sm"
                : "text-text-secondary hover:text-text-primary",
              option.disabled ? "cursor-not-allowed opacity-40" : "",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function LayoutToggle({ value, onChange }: { value: Layout; onChange: (next: Layout) => void }) {
  const options: { key: Layout; label: string }[] = [
    { key: "table", label: "Table" },
    { key: "cards", label: "Cards" },
  ];
  return (
    <div role="tablist" aria-label="Display as" className="flex gap-1 bg-surface p-1 rounded-md border border-border">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            aria-controls="financials-panel"
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1 text-label uppercase transition-all select-none press-scale",
              selected
                ? "bg-elevated text-text-primary font-medium shadow-sm"
                : "text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function EmptyState({ basis }: { basis: Basis }) {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      No {basis} financial data has been ingested for this company yet.
    </p>
  );
}

function FinancialSection({
  title,
  rows,
  annual,
  layout,
  caption,
  isCommonSize,
}: {
  title: string;
  rows: Row<AnnualPeriod>[];
  annual: AnnualPeriod[];
  layout: Layout;
  caption: string;
  isCommonSize: boolean;
}) {
  const hasAnyValue = annual.some((period) =>
    rows.some((row) => row.rawValue(period) !== null),
  );
  if (!hasAnyValue) return null;

  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-label uppercase text-text-secondary font-medium">{title}</h3>
      {layout === "table" ? (
        <FinancialsPeriodTable
          rows={rows}
          periods={annual}
          periodLabel={(p) => p.fiscal_year}
          caption={caption}
          periodsBack={PERIODS_PER_YEAR.annual}
          sectionLabel={title}
          isCommonSize={isCommonSize}
        />
      ) : (
        <FinancialsCardView
          rows={rows}
          periods={annual}
          periodLabel={(p) => p.fiscal_year}
          periodsBack={PERIODS_PER_YEAR.annual}
          sectionLabel={title}
        />
      )}
    </div>
  );
}

export function FinancialsTable({ financials }: { financials: Financials }) {
  const hasQuarterly = financials.quarterly.length > 0;
  const [basis, setBasis] = useState<Basis>("annual");
  const [layout, setLayout] = useState<Layout>("table");
  const [isCommonSize, setIsCommonSize] = useState<boolean>(false);
  const [isExpanded, setIsExpanded] = useState<boolean>(false);
  const [waterfallView, setWaterfallView] = useState<"cashflow" | "revenue" | "both">("cashflow");
  const active: Basis = basis === "quarterly" && !hasQuarterly ? "annual" : basis;

  const sampleYears = financials.annual.map((a) => a.fiscal_year);
  const sampleSales = financials.annual.map((a) => a.revenue ?? 0);

  return (
    <section className={`flex flex-col gap-5 ${isExpanded ? "w-full max-w-none" : ""}`} aria-labelledby="financials-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="financials-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Financial Statements
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic("light");
              setIsExpanded((prev) => !prev);
            }}
            className={`rounded-md border px-2.5 py-1 text-label uppercase transition-all select-none press-scale flex items-center gap-1.5 ${
              isExpanded
                ? "border-accent bg-accent/15 text-accent font-semibold shadow-xs"
                : "border-border bg-surface text-text-secondary hover:text-text-primary"
            }`}
            title="Toggle Widescreen Fluid Width"
          >
            {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isExpanded ? "Standard Width" : "Full Width"}</span>
          </button>
          <button
            type="button"
            aria-pressed={isCommonSize}
            onClick={() => setIsCommonSize((prev) => !prev)}
            className={`rounded-md border px-3 py-1 text-label uppercase transition-all select-none press-scale ${
              isCommonSize
                ? "border-accent bg-accent/15 text-accent font-semibold shadow-sm"
                : "border-border bg-surface text-text-secondary hover:text-text-primary"
            }`}
            title="Toggle Common-Size (% of Revenue for Income, % of Total Assets for Balance Sheet)"
          >
            {isCommonSize ? "% Common-Size On" : "% Common-Size"}
          </button>
          <BasisToggle
            value={active}
            onChange={setBasis}
            quarterlyDisabled={!hasQuarterly}
          />
          <LayoutToggle value={layout} onChange={setLayout} />
        </div>
      </div>

      <p className="text-label uppercase text-text-secondary">
        {financials.basis_available.join(", ")} · {isCommonSize ? "values formatted as % common-size" : "amounts in ₹ Crores"}
      </p>

      {/* Interactive Institutional Waterfall Studio */}
      {active === "annual" && financials.annual.length > 0 && (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between flex-wrap gap-2 border-b border-border/80 pb-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-text-primary">
                Accounting Flow:
              </span>
              <div className="flex items-center gap-1 bg-surface-muted/40 p-1 rounded-lg border border-border">
                <button
                  type="button"
                  onClick={() => setWaterfallView("cashflow")}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all press-scale ${
                    waterfallView === "cashflow"
                      ? "bg-accent text-accent-contrast shadow-xs"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Cash Flow &amp; FCF Cascade
                </button>
                <button
                  type="button"
                  onClick={() => setWaterfallView("revenue")}
                  className={`px-3 py-1 text-xs font-bold rounded-md transition-all press-scale ${
                    waterfallView === "revenue"
                      ? "bg-accent text-accent-contrast shadow-xs"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Revenue Margin Waterfall
                </button>
                <button
                  type="button"
                  onClick={() => setWaterfallView("both")}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-all press-scale ${
                    waterfallView === "both"
                      ? "bg-accent text-accent-contrast shadow-xs"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  Show Both
                </button>
              </div>
            </div>
            <span className="text-[11px] text-text-secondary hidden sm:inline">
              Interactive Owner Earnings &amp; Margin Deconstruction
            </span>
          </div>

          {(waterfallView === "cashflow" || waterfallView === "both") && (
            <CashFlowWaterfall annual={financials.annual} />
          )}
          {(waterfallView === "revenue" || waterfallView === "both") && (
            <RevenueWaterfall annual={financials.annual} />
          )}
        </div>
      )}

      <div role="tabpanel" id="financials-panel" className="flex flex-col gap-6">
        {active === "annual" ? (
          financials.annual.length > 0 ? (
            <div className="grid grid-cols-1 2xl:grid-cols-12 gap-6 items-start">
              {/* Left Column (8 cols): 10-Year Financial Statements */}
              <div className="2xl:col-span-8 flex flex-col gap-6 overflow-hidden">
                {layout === "table" ? (
                  <FinancialsPeriodTable
                    rows={ANNUAL_ROWS}
                    periods={financials.annual}
                    periodLabel={(p) => p.fiscal_year}
                    periodSubLabel={(p) => (p.reported_date ? formatDate(p.reported_date) : null)}
                    caption="Annual financial results by fiscal year"
                    periodsBack={PERIODS_PER_YEAR.annual}
                    isCommonSize={isCommonSize}
                  />
                ) : (
                  <FinancialsCardView
                    rows={ANNUAL_ROWS}
                    periods={financials.annual}
                    periodLabel={(p) => p.fiscal_year}
                    periodSubLabel={(p) => (p.reported_date ? formatDate(p.reported_date) : null)}
                    periodsBack={PERIODS_PER_YEAR.annual}
                  />
                )}
                <CompoundedGrowth annual={financials.annual} />
                <FinancialSection
                  title="Balance sheet"
                  rows={BALANCE_SHEET_ROWS}
                  annual={financials.annual}
                  layout={layout}
                  caption="Balance sheet by fiscal year"
                  isCommonSize={isCommonSize}
                />
                <FinancialSection
                  title="Cash flow"
                  rows={CASH_FLOW_ROWS}
                  annual={financials.annual}
                  layout={layout}
                  caption="Cash flow by fiscal year"
                  isCommonSize={isCommonSize}
                />
                <FinancialSection
                  title="Income statement detail"
                  rows={INCOME_DETAIL_ROWS}
                  annual={financials.annual}
                  layout={layout}
                  caption="Income statement detail by fiscal year"
                  isCommonSize={isCommonSize}
                />
                <FinancialSection
                  title="Financial ratios"
                  rows={RATIO_ROWS}
                  annual={financials.annual}
                  layout={layout}
                  caption="Financial ratios by fiscal year"
                  isCommonSize={false}
                />
              </div>

              {/* Right Column (4 cols): Sticky Dynamic Row Inspector */}
              <div className="hidden 2xl:block 2xl:col-span-4">
                <DynamicRowInspector
                  data={{
                    label: "Sales / Operating Revenue",
                    category: "INCOME",
                    unit: "₹ Cr",
                    years: sampleYears.length > 0 ? sampleYears : ["FY20", "FY21", "FY22", "FY23", "FY24", "FY25"],
                    values: sampleSales.length > 0 ? sampleSales : [156949, 164177, 191754, 225458, 240893, 255200],
                    peerAverage: 84500,
                    cagr3Yr: 10.2,
                    cagr5Yr: 10.8,
                    cagr10Yr: 11.4,
                    insightSummary: "Consistent revenue scaling driven by enterprise digital transformations and multi-year contract renewals.",
                  }}
                />
              </div>
            </div>
          ) : (
            <EmptyState basis="annual" />
          )
        ) : financials.quarterly.length > 0 ? (
          <>
            <QuarterlyInflectionCard quarterly={financials.quarterly} />
            {layout === "table" ? (
              <FinancialsPeriodTable
                rows={QUARTERLY_ROWS}
                periods={financials.quarterly}
                periodLabel={(p) => p.quarter}
                periodSubLabel={(p) => (p.reported_date ? formatDate(p.reported_date) : null)}
                caption="Quarterly financial results"
                periodsBack={PERIODS_PER_YEAR.quarterly}
                isCommonSize={isCommonSize}
              />
            ) : (
              <FinancialsCardView
                rows={QUARTERLY_ROWS}
                periods={financials.quarterly}
                periodLabel={(p) => p.quarter}
                periodSubLabel={(p) => (p.reported_date ? formatDate(p.reported_date) : null)}
                periodsBack={PERIODS_PER_YEAR.quarterly}
              />
            )}
          </>
        ) : (
          <EmptyState basis="quarterly" />
        )}
      </div>
    </section>
  );
}
