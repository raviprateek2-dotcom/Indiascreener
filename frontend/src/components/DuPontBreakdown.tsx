"use client";

import { memo } from "react";
import { Microscope } from "lucide-react";
import { formatPercent, formatRatio } from "@/lib/format";
import type { DuPont } from "@/lib/types";

const RECONCILIATION_TOLERANCE_PCT = 1.0;

function FactorCard({
  label,
  value,
  subtext,
  badgeText,
  color,
}: {
  label: string;
  value: string;
  subtext: string;
  badgeText: string;
  color: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-2 rounded-xl border border-border bg-surface p-4 shadow-xs transition-all hover:border-accent/40">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase font-bold tracking-wider text-text-secondary">{label}</span>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-muted border border-border text-text-secondary font-medium">
          {badgeText}
        </span>
      </div>
      <div className="text-xl sm:text-2xl font-mono font-bold text-text-primary">
        {value}
      </div>
      <p className="text-[11px] text-text-secondary leading-tight">{subtext}</p>
      {/* Visual Indicator Bar */}
      <div className="h-1.5 w-full bg-border/40 rounded-full overflow-hidden mt-1">
        <div className="h-full rounded-full" style={{ width: "70%", backgroundColor: color }} />
      </div>
    </div>
  );
}

function Operator({ symbol }: { symbol: string }) {
  return (
    <div className="flex items-center justify-center self-center px-1 font-mono text-xl font-bold text-text-secondary/70">
      {symbol}
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 text-sm text-text-secondary">
      <p className="font-medium text-text-primary mb-1">DuPont ROE Decomposition</p>
      <p className="text-xs">
        DuPont analysis requires complete net margin, asset turnover, and equity multiplier metrics for the latest fiscal period. At least one of those hasn&apos;t been ingested yet for this company.
      </p>
    </div>
  );
}

function DuPontBreakdownComponent({ dupont }: { dupont: DuPont | null }) {
  if (!dupont) {
    return <EmptyState />;
  }

  const diverges =
    dupont.reported_roe !== null &&
    Math.abs(dupont.computed_roe - dupont.reported_roe) > RECONCILIATION_TOLERANCE_PCT;

  // Derive ROE Quality Verdict
  const marginWeight = dupont.net_margin_pct ?? 0;
  const turnoverWeight = dupont.asset_turnover ?? 0;
  const leverageWeight = dupont.equity_multiplier ?? 1;

  let qualityVerdict = "Balanced Return Engine";
  let qualityBadgeColor = "bg-accent/15 text-accent border-accent/30";
  if (marginWeight > 18 && leverageWeight < 2.0) {
    qualityVerdict = "High Quality Moat (Margin Driven, Low Debt Risk)";
    qualityBadgeColor = "bg-gain/15 text-gain-strong border-gain/30";
  } else if (leverageWeight > 3.0) {
    qualityVerdict = "Leverage Driven (Elevated Debt Contribution)";
    qualityBadgeColor = "bg-loss/15 text-loss-strong border-loss/30";
  } else if (turnoverWeight > 1.5) {
    qualityVerdict = "Capital Velocity Engine (High Asset Turnover)";
    qualityBadgeColor = "bg-accent/15 text-accent border-accent/30";
  }

  return (
    <section className="flex flex-col gap-4 pt-0" aria-labelledby="dupont-heading">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Microscope className="w-5 h-5 text-accent" />
            <h2
              id="dupont-heading"
              className="font-display text-section-heading text-text-primary"
            >
              DuPont 3-Stage ROE Factor Decomposition
            </h2>
          </div>
          <p className="text-xs text-text-secondary mt-0.5">
            Deconstructing Return on Equity into Profitability, Asset Efficiency, and Financial Leverage
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className={`px-2.5 py-1 rounded-lg text-xs font-bold border ${qualityBadgeColor}`}>
            {qualityVerdict}
          </span>
          <span className="text-xs font-mono font-semibold px-2 py-1 rounded bg-surface border border-border text-text-secondary">
            {dupont.fiscal_year ? `FY${dupont.fiscal_year}` : "Latest Annual"}
          </span>
        </div>
      </div>

      {/* 3-Factor Multiplicative Formula Flow */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-stretch">
        <FactorCard
          label="Net margin"
          value={formatPercent(dupont.net_margin_pct)}
          subtext="Net Profit generated per ₹100 of revenue (Profitability)"
          badgeText="Profitability"
          color="rgb(var(--color-gain))"
        />

        <Operator symbol="×" />

        <FactorCard
          label="Asset turnover"
          value={formatRatio(dupont.asset_turnover)}
          subtext="Revenue generated per ₹1 of total assets (Capital Efficiency)"
          badgeText="Efficiency"
          color="rgb(var(--color-info))"
        />

        <Operator symbol="×" />

        <FactorCard
          label="Equity multiplier"
          value={formatRatio(dupont.equity_multiplier)}
          subtext="Total assets supported per ₹1 of shareholder equity (Leverage)"
          badgeText="Leverage"
          color="rgb(var(--color-accent))"
        />

        <Operator symbol="=" />

        {/* Output ROE Result Card */}
        <div className="flex flex-1 flex-col justify-between gap-2 rounded-xl border border-accent/70 bg-surface-muted/40 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs uppercase font-bold tracking-wider text-accent">
              Implied DuPont ROE
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-accent/15 text-accent font-bold">
              Final Output
            </span>
          </div>

          <div className="text-2xl sm:text-3xl font-mono font-extrabold text-text-primary">
            {formatPercent(dupont.computed_roe)}
          </div>

          <div className="flex items-center justify-between text-[11px] text-text-secondary pt-2 border-t border-border/50">
            <span>Reported: {dupont.reported_roe !== null ? formatPercent(dupont.reported_roe) : "—"}</span>
          </div>
        </div>
      </div>

      {diverges && (
        <div className="p-3 rounded-lg bg-surface-muted border border-border text-xs text-text-secondary">
          ℹ️ Note: The reported ROE ({formatPercent(dupont.reported_roe)}) and computed DuPont product ({formatPercent(dupont.computed_roe)}) need not reconcile exactly because they are reconciled from separately audited balance sheet vs income statement filings.
        </div>
      )}
    </section>
  );
}

export const DuPontBreakdown = memo(DuPontBreakdownComponent);
