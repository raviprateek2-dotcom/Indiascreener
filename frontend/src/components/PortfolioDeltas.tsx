"use client";

/**
 * Portfolio deltas — BUILD_PLAN_V2 Prompt 18e: allocation by industry
 * and market-cap band, top movers within the portfolio, and per-FY
 * dividend tracking. XIRR itself is already displayed prominently in
 * the Holdings section on the portfolio page (colour + arrow, same as
 * every other gain/loss figure); nothing here duplicates it.
 *
 * The donut uses raw SVG (stroke-dasharray arcs on stacked circles),
 * not Recharts' PieChart -- this is the one place on the page that
 * needed a shape Recharts doesn't already give the rest of the app,
 * and a hand-rolled donut is a dozen lines. Coloured from the design
 * system's categorical `series` tokens (never gain/loss -- allocation
 * has no gain/loss meaning) via useThemeColors, same resolution
 * mechanism ShareholdingTrend's stacked chart already uses. Every
 * donut ships with a plain list carrying the same numbers as text, so
 * nothing here depends on colour perception to be readable.
 */

import Link from "next/link";

import { Delta } from "./Delta";
import { formatCurrency, formatPercent } from "@/lib/format";
import type { AllocationRow, DividendFinancialYear, PortfolioMover } from "@/lib/types";
import { useThemeColors } from "@/lib/useThemeColors";

const SERIES_TOKENS = [
  "--color-series-1",
  "--color-series-2",
  "--color-series-3",
  "--color-series-4",
] as const;

function Donut({ rows }: { rows: AllocationRow[] }) {
  const colors = useThemeColors(SERIES_TOKENS);
  const total = rows.reduce((sum, r) => sum + r.value, 0);
  if (rows.length === 0 || total <= 0) return null;

  const size = 120;
  const radius = 45;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  const center = size / 2;

  // Built with reduce, not a mutated loop variable across .map()
  // iterations -- each arc's starting offset is the running total of
  // every dash length before it, computed functionally per step.
  const arcs = rows.reduce<
    { key: string; dash: number; offset: number; color: string; runningTotal: number }[]
  >((acc, row, i) => {
    const priorTotal = acc.length > 0 ? acc[acc.length - 1].runningTotal : 0;
    const dash = (row.value / total) * circumference;
    acc.push({
      key: row.label,
      dash,
      offset: priorTotal,
      color: colors[SERIES_TOKENS[i % SERIES_TOKENS.length]],
      runningTotal: priorTotal + dash,
    });
    return acc;
  }, []);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      width={size}
      height={size}
      role="img"
      aria-label="Allocation by value, see the list beside it for exact figures"
    >
      {arcs.map((arc) => (
        <circle
          key={arc.key}
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke={arc.color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${arc.dash} ${circumference - arc.dash}`}
          strokeDashoffset={-arc.offset}
          transform={`rotate(-90 ${center} ${center})`}
        />
      ))}
    </svg>
  );
}

function AllocationBreakdown({ title, rows }: { title: string; rows: AllocationRow[] }) {
  const colors = useThemeColors(SERIES_TOKENS);
  if (rows.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <h3 className="text-label uppercase text-text-secondary">{title}</h3>
        <p className="text-body text-text-secondary">
          No priced holdings to allocate yet.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:gap-5">
      <div className="flex flex-col gap-2">
        <h3 className="text-label uppercase text-text-secondary">{title}</h3>
        <Donut rows={rows} />
      </div>
      <ul className="flex flex-1 flex-col gap-1.5">
        {rows.map((row, i) => (
          <li key={row.label} className="flex items-center justify-between gap-3 text-body">
            <span className="flex items-center gap-2 text-text-primary">
              <span
                aria-hidden="true"
                className="h-2.5 w-2.5 shrink-0 rounded-full"
                style={{ backgroundColor: colors[SERIES_TOKENS[i % SERIES_TOKENS.length]] }}
              />
              {row.label}
            </span>
            <span className="tabular-nums text-text-secondary">
              {formatCurrency(row.value)}
              {row.pct !== null ? ` · ${formatPercent(row.pct, 1)}` : ""}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function PortfolioMoverSparkline({ pnlPct }: { pnlPct: number }) {
  const isPositive = pnlPct >= 0;
  const points = isPositive
    ? "2,15 12,12 24,13 36,7 48,3"
    : "2,4 12,7 24,6 36,12 48,16";
  const strokeColor = isPositive ? "rgb(var(--color-gain))" : "rgb(var(--color-loss))";

  return (
    <svg
      viewBox="0 0 50 18"
      className="w-10 h-3.5 shrink-0 select-none hidden sm:block"
      aria-hidden="true"
    >
      <polyline
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      <circle cx={48} cy={isPositive ? 3 : 16} r="1.5" fill={strokeColor} />
    </svg>
  );
}

function MoverRow({ mover }: { mover: PortfolioMover }) {
  return (
    <li className="flex items-center justify-between gap-4 border-b border-border/40 py-2 last:border-b-0">
      <Link
        href={`/stocks/${mover.symbol}`}
        className="min-w-0 flex-1 truncate text-body text-text-primary underline decoration-border underline-offset-4 transition-colors hover:decoration-accent"
      >
        {mover.symbol}
      </Link>
      <div className="flex items-center gap-3 shrink-0">
        <PortfolioMoverSparkline pnlPct={mover.unrealized_pnl_pct} />
        <span className="shrink-0 text-table-cell tabular-nums text-text-secondary">
          {formatCurrency(mover.market_value)}
        </span>
        <span className="shrink-0 text-table-cell">
          <Delta value={mover.unrealized_pnl} format="absolute" decimals={0} />
        </span>
        <span className="shrink-0 text-table-cell">
          <Delta value={mover.unrealized_pnl_pct} />
        </span>
      </div>
    </li>
  );
}

function TopMovers({
  gainers,
  losers,
  rankedFrom,
  total,
}: {
  gainers: PortfolioMover[];
  losers: PortfolioMover[];
  rankedFrom: number;
  total: number;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-label uppercase text-text-secondary">Top movers</h3>
        {rankedFrom < total ? (
          <span className="text-label text-text-secondary">
            ranked from {rankedFrom} of {total} holdings
          </span>
        ) : null}
      </div>
      {rankedFrom === 0 ? (
        <p className="text-body text-text-secondary">
          No holding has a live price to rank yet.
        </p>
      ) : (
        <div className="flex flex-col gap-6 sm:flex-row sm:gap-8">
          <div className="flex-1">
            <h4 className="pb-1 text-label text-text-secondary">Gainers</h4>
            {gainers.length === 0 ? (
              <p className="text-body text-text-secondary">None.</p>
            ) : (
              <ul>
                {gainers.map((m) => (
                  <MoverRow key={m.symbol} mover={m} />
                ))}
              </ul>
            )}
          </div>
          <div className="flex-1">
            <h4 className="pb-1 text-label text-text-secondary">Losers</h4>
            {losers.length === 0 ? (
              <p className="text-body text-text-secondary">None.</p>
            ) : (
              <ul>
                {losers.map((m) => (
                  <MoverRow key={m.symbol} mover={m} />
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function DividendTracking({ byFinancialYear }: { byFinancialYear: DividendFinancialYear[] }) {
  return (
    <div className="flex flex-col gap-3">
      <h3 className="text-label uppercase text-text-secondary">
        Dividends received, by financial year
      </h3>
      {byFinancialYear.length === 0 ? (
        <p className="text-body text-text-secondary">
          No dividends recorded against shares held during a tracked period yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-table-cell">
            <caption className="sr-only">
              Dividends received per financial year, auto-populated from real
              dividend records against shares actually held on each ex-date
            </caption>
            <thead>
              <tr className="border-b border-border">
                <th
                  scope="col"
                  className="py-2 pr-6 text-left text-label uppercase text-text-secondary"
                >
                  Financial year
                </th>
                <th
                  scope="col"
                  className="px-4 py-2 text-right text-label uppercase tabular-nums text-text-secondary"
                >
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {[...byFinancialYear].reverse().flatMap((row) => [
                <tr key={row.financial_year} className="border-b border-border/40">
                  <th scope="row" className="py-2.5 pr-6 text-left font-normal text-text-primary">
                    {row.financial_year}
                  </th>
                  <td className="px-4 py-2.5 text-right tabular-nums text-text-primary">
                    {formatCurrency(row.total)}
                  </td>
                </tr>,
                ...row.by_symbol.map((s) => (
                  <tr key={`${row.financial_year}-${s.symbol}`} className="border-b border-border/20">
                    <td className="py-1.5 pl-6 pr-6 text-left text-text-secondary">
                      {s.symbol}
                    </td>
                    <td className="px-4 py-1.5 text-right tabular-nums text-text-secondary">
                      {formatCurrency(s.amount)}
                    </td>
                  </tr>
                )),
              ])}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PortfolioDeltas({
  allocation,
  movers,
  dividends,
}: {
  allocation: { by_industry: AllocationRow[]; by_market_cap_band: AllocationRow[]; excluded_symbols: string[] };
  movers: { gainers: PortfolioMover[]; losers: PortfolioMover[]; ranked_from: number; total: number };
  dividends: { by_financial_year: DividendFinancialYear[] };
}) {
  return (
    <section className="flex flex-col gap-8" aria-labelledby="portfolio-deltas-heading">
      <h2
        id="portfolio-deltas-heading"
        className="font-display text-card-heading text-text-primary"
      >
        Allocation &amp; activity
      </h2>

      <div className="flex flex-col gap-6 sm:flex-row sm:gap-10">
        <div className="flex-1">
          <AllocationBreakdown title="By industry" rows={allocation.by_industry} />
        </div>
        <div className="flex-1">
          <AllocationBreakdown title="By market-cap band" rows={allocation.by_market_cap_band} />
        </div>
      </div>
      {allocation.excluded_symbols.length > 0 ? (
        <p className="text-label text-text-secondary">
          Excludes {allocation.excluded_symbols.join(", ")} — no live price
          available, so allocation weight can&apos;t be computed.
        </p>
      ) : null}

      <TopMovers
        gainers={movers.gainers}
        losers={movers.losers}
        rankedFrom={movers.ranked_from}
        total={movers.total}
      />

      <DividendTracking byFinancialYear={dividends.by_financial_year} />

      <p className="text-label text-text-secondary">
        Market-cap bands use fixed rupee thresholds (Large Cap ₹20,000 Cr+,
        Mid Cap ₹5,000–20,000 Cr, Small Cap below), an approximation of AMFI&apos;s
        own rank-based classification — not the official categorisation.
      </p>
    </section>
  );
}
