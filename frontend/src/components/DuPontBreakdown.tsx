/**
 * DuPont ROE decomposition — BUILD_PLAN.md Prompt 5, section 3.
 *
 * ROE = net margin × asset turnover × equity multiplier. The point of
 * showing it this way rather than as three more rows in the financials
 * table is that the *structure* is the insight: two companies with the
 * same ROE can get there through profitability, efficiency, or leverage,
 * and those are very different businesses. The multiplication is
 * rendered literally so the relationship is visible, not implied.
 *
 * All three factors are already computed and stored per period by the
 * backend — this is a display of existing data, not a calculation.
 *
 * Presented as structure only. Which route to a given ROE is
 * "better" is a judgement this tool deliberately doesn't make.
 */

import { memo } from "react";
import { formatPercent, formatRatio } from "@/lib/format";
import type { DuPont } from "@/lib/types";

/**
 * Percentage points of divergence between the reported ROE and the ROE
 * implied by multiplying the three factors, beyond which we say so
 * plainly instead of quietly showing two different numbers.
 *
 * The two are computed from separately-reported inputs (reported ROE
 * comes from net_profit/equity directly), so small differences from
 * rounding are expected and normal. A large gap means the underlying
 * figures don't reconcile — which is something the reader should know,
 * not something to paper over by showing only one of them.
 */
const RECONCILIATION_TOLERANCE_PCT = 1.0;

function Factor({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-md border border-border bg-surface px-4 py-3">
      <span className="text-label uppercase text-text-secondary">{label}</span>
      <span className="text-card-heading tabular-nums text-text-primary">{value}</span>
      <span className="text-label text-text-secondary">{hint}</span>
    </div>
  );
}

function Operator({ symbol }: { symbol: string }) {
  return (
    <span
      aria-hidden="true"
      className="self-center px-1 text-card-heading text-text-secondary"
    >
      {symbol}
    </span>
  );
}

function EmptyState() {
  return (
    <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
      A DuPont breakdown needs net margin, asset turnover and equity
      multiplier for the latest annual period. At least one of those hasn&apos;t
      been ingested for this company yet.
    </p>
  );
}

function DuPontBreakdownComponent({ dupont }: { dupont: DuPont | null }) {
  const diverges =
    dupont !== null &&
    dupont.reported_roe !== null &&
    Math.abs(dupont.computed_roe - dupont.reported_roe) >
      RECONCILIATION_TOLERANCE_PCT;

  return (
    <section className="flex flex-col gap-5 pt-10" aria-labelledby="dupont-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2
          id="dupont-heading"
          className="font-display text-section-heading text-text-primary"
        >
          Return on equity, decomposed
        </h2>
        {dupont ? (
          <span className="text-label uppercase text-text-secondary">
            {dupont.fiscal_year}
          </span>
        ) : null}
      </div>

      {dupont === null ? (
        <EmptyState />
      ) : (
        <>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch">
            <Factor
              label="Net margin"
              value={formatPercent(dupont.net_margin_pct)}
              hint="Profit per rupee of sales"
            />
            <Operator symbol="×" />
            <Factor
              label="Asset turnover"
              value={formatRatio(dupont.asset_turnover)}
              hint="Sales per rupee of assets"
            />
            <Operator symbol="×" />
            <Factor
              label="Equity multiplier"
              value={formatRatio(dupont.equity_multiplier)}
              hint="Assets per rupee of equity"
            />
            <Operator symbol="=" />
            <div className="flex flex-1 flex-col gap-1 rounded-md border border-accent bg-surface px-4 py-3">
              <span className="text-label uppercase text-text-secondary">
                Implied ROE
              </span>
              <span className="text-card-heading tabular-nums text-text-primary">
                {formatPercent(dupont.computed_roe)}
              </span>
              <span className="text-label text-text-secondary">
                Reported: {formatPercent(dupont.reported_roe)}
              </span>
            </div>
          </div>

          {/* Stated rather than hidden: the two ROE figures come from
              separately-reported inputs, so a material gap is a fact
              about the source data the reader should see. */}
          {diverges ? (
            <p className="text-body text-text-secondary">
              The reported ROE and the ROE implied by these three factors differ
              by more than {RECONCILIATION_TOLERANCE_PCT} percentage point. They
              are derived from separately-reported figures, so they need not
              reconcile exactly.
            </p>
          ) : null}
        </>
      )}
    </section>
  );
}

export const DuPontBreakdown = memo(DuPontBreakdownComponent);
