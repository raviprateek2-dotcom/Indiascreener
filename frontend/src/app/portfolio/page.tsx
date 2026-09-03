"use client";

/**
 * Portfolio tracking -- BUILD_PLAN.md Prompt 10.
 *
 * Client-rendered and private, same reasoning as watchlist/alerts: there
 * is nothing here for a crawler to index, and everything on this page is
 * one person's own transaction history.
 *
 * Every number on this page (holdings, XIRR, capital gains) is derived
 * fresh from the transaction ledger on the backend
 * (app/services/portfolio.py::match_fifo) -- there is no separate
 * "holdings" table that could drift out of sync with it. The one place a
 * mistaken entry gets corrected is the transaction list itself: delete
 * the wrong row, add the right one.
 *
 * Uses the fetched `disclaimer` string from the API responses
 * (CAPITAL_GAINS_DISCLAIMER, backend/app/core/disclaimers.py) rather
 * than the generic component default -- this is the one page on the
 * whole site whose figures are tax-adjacent, and the generic wording
 * never mentions tax at all. Falls back to the component's own default
 * while the first request is still in flight, so the page is never
 * disclaimer-less even for a moment.
 */

import Link from "next/link";
import { useCallback, useState } from "react";

import { getButtonClassNames } from "@/components/Button";
import { CapitalGainsPanel, currentFinancialYear } from "@/components/CapitalGainsPanel";
import { Disclaimer } from "@/components/Disclaimer";
import { PortfolioDeltas } from "@/components/PortfolioDeltas";
import { PortfolioHoldingsTable } from "@/components/PortfolioHoldingsTable";
import { RecordTransactionForm } from "@/components/RecordTransactionForm";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import { TransactionsList } from "@/components/TransactionsList";
import { PortfolioRiskMatrix } from "@/components/portfolio/PortfolioRiskMatrix";
import { PortfolioAlphaChart } from "@/components/portfolio/PortfolioAlphaChart";
import { ConcentrationAdvisor } from "@/components/portfolio/ConcentrationAdvisor";
import { MonteCarloChart } from "@/components/portfolio/MonteCarloChart";
import { MonteCarloCrashSimulator } from "@/components/portfolio/MonteCarloCrashSimulator";
import { DividendCalendarWidget } from "@/components/portfolio/DividendCalendarWidget";
import { ConcentrationRadar } from "@/components/portfolio/ConcentrationRadar";
import { PortfolioDoctorWidget, TaxLossHarvestingWidget } from "@/components/ClientDynamicComponents";
import { formatCurrency, formatDate, formatPercent } from "@/lib/format";
import {
  deleteTransaction,
  fetchCapitalGains,
  fetchHoldings,
  fetchPortfolioAnalytics,
  fetchPortfolioDeltas,
  fetchTransactions,
  fetchXirr,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

export default function PortfolioPage() {
  const { status } = useSession();

  const loadHoldings = useCallback(() => fetchHoldings(), []);
  const loadXirr = useCallback(() => fetchXirr(), []);
  const loadTransactions = useCallback(() => fetchTransactions(), []);
  const loadDeltas = useCallback(() => fetchPortfolioDeltas(), []);
  const loadAnalytics = useCallback(() => fetchPortfolioAnalytics(), []);
  const holdings = useAsyncResource(loadHoldings);
  const xirr = useAsyncResource(loadXirr);
  const transactions = useAsyncResource(loadTransactions);
  const deltas = useAsyncResource(loadDeltas);
  const analytics = useAsyncResource(loadAnalytics);

  const [financialYear, setFinancialYear] = useState(() => currentFinancialYear());
  const loadCapitalGains = useCallback(
    () => fetchCapitalGains(financialYear),
    [financialYear],
  );
  const capitalGains = useAsyncResource(loadCapitalGains);

  const [deleting, setDeleting] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function reloadAll() {
    holdings.reload();
    xirr.reload();
    transactions.reload();
    capitalGains.reload();
    deltas.reload();
    analytics.reload();
  }

  async function handleDelete(transactionId: string) {
    setDeleting(transactionId);
    setDeleteError(null);
    try {
      await deleteTransaction(transactionId);
      reloadAll();
    } catch {
      setDeleteError("Couldn't delete that transaction. It's still on your list.");
    }
    setDeleting(null);
  }

  const disclaimerText =
    holdings.data?.disclaimer ??
    xirr.data?.disclaimer ??
    capitalGains.data?.disclaimer ??
    deltas.data?.disclaimer;

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-5xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">
          Your portfolio
        </h1>
        <p className="text-body text-text-secondary">
          Track what you actually own: manual transaction entry or a CSV
          import, current holdings with live unrealized P&amp;L,
          annualized return, and a realized capital gains report by
          financial year.
        </p>
        <div className="flex gap-3 pt-2">
          <Link
            href="/login"
            className={getButtonClassNames("primary", "md")}
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className={getButtonClassNames("secondary", "md")}
          >
            Create an account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Your portfolio</h1>

      <section className="flex flex-col gap-4" aria-labelledby="holdings-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2
            id="holdings-heading"
            className="font-display text-card-heading text-text-primary"
          >
            Holdings
          </h2>
          {xirr.data ? (
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span className="text-label uppercase text-text-secondary">
                XIRR{" "}
                <span
                  className={[
                    "tabular-nums font-medium",
                    xirr.data.xirr === null
                      ? "text-text-secondary"
                      : xirr.data.xirr > 0
                        ? "text-gain"
                        : xirr.data.xirr < 0
                          ? "text-loss"
                          : "text-text-secondary",
                  ].join(" ")}
                >
                  {xirr.data.xirr === null ? "—" : formatPercent(xirr.data.xirr * 100, 1)}
                </span>{" "}
                as of {formatDate(xirr.data.as_of)}
              </span>
              {xirr.data.current_portfolio_value !== null && (
                <span className="text-label uppercase text-text-secondary">
                  Value{" "}
                  <span className="tabular-nums font-medium text-text-primary">
                    {formatCurrency(xirr.data.current_portfolio_value)}
                  </span>
                </span>
              )}
              <span className="text-label uppercase text-text-secondary">
                {xirr.data.cash_flow_count} cash flows
              </span>
            </div>
          ) : null}
        </div>

        {xirr.data && xirr.data.unpriced_symbols.length > 0 ? (
          <p className="text-label text-text-secondary">
            XIRR excludes current value for {xirr.data.unpriced_symbols.join(", ")} —
            no live price available, so including it as zero would
            understate the return.
          </p>
        ) : null}

        {holdings.loading ? (
          <SkeletonLines count={4} className="h-9 w-full" />
        ) : holdings.error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {holdings.error}
          </p>
        ) : holdings.data ? (
          <>
            <PortfolioHoldingsTable
              holdings={holdings.data.holdings}
              unmatchedSells={holdings.data.unmatched_sells}
            />
            {holdings.data.holdings.length > 0 ? (
              <p className="text-label uppercase text-text-secondary">
                Total cost {formatCurrency(holdings.data.total_cost_value)} · Total market
                value{" "}
                {holdings.data.total_market_value === null
                  ? "—"
                  : formatCurrency(holdings.data.total_market_value)}
              </p>
            ) : null}
          </>
        ) : null}
      </section>

      {deltas.data ? (
        <PortfolioDeltas
          allocation={deltas.data.allocation}
          movers={deltas.data.movers}
          dividends={deltas.data.dividends}
        />
      ) : null}

      {/* Portfolio Doctor 360° Health Diagnostic */}
      <PortfolioDoctorWidget />

      {/* Tax-Loss Harvesting Assistant */}
      {holdings.data?.holdings && holdings.data.holdings.length > 0 && (
        <TaxLossHarvestingWidget holdings={holdings.data.holdings} />
      )}

      {/* Institutional Risk & Factor Engine (Bloomberg PORT Equivalent) */}
      {analytics.data?.has_holdings && (
        <div className="flex flex-col gap-8">
          <PortfolioAlphaChart analytics={analytics.data} />

          {analytics.data.risk_metrics && (
            <PortfolioRiskMatrix
              metrics={analytics.data.risk_metrics}
              totalMarketValue={analytics.data.total_market_value}
            />
          )}

          {analytics.data.concentration && (
            <ConcentrationAdvisor
              concentration={analytics.data.concentration}
            />
          )}

          {/* 10,000-Iteration Monte Carlo Crash Stress-Testing Engine */}
          <MonteCarloCrashSimulator
            portfolioValue={analytics.data.total_market_value || 1500000}
          />

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
            {analytics.data.monte_carlo && (
              <MonteCarloChart data={analytics.data.monte_carlo} />
            )}
            {analytics.data.concentration && (
              <ConcentrationRadar data={analytics.data.concentration} />
            )}
          </div>

          {analytics.data.dividend_calendar && (
            <DividendCalendarWidget
              data={analytics.data.dividend_calendar}
              totalMarketValue={analytics.data.total_market_value}
            />
          )}
        </div>
      )}

      <section className="flex flex-col gap-4" aria-labelledby="add-transaction-heading">
        <h2
          id="add-transaction-heading"
          className="font-display text-card-heading text-text-primary"
        >
          Add a transaction
        </h2>
        <RecordTransactionForm onRecorded={reloadAll} />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="transactions-heading">
        <h2
          id="transactions-heading"
          className="font-display text-card-heading text-text-primary"
        >
          Transaction history
        </h2>
        {deleteError ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {deleteError}
          </p>
        ) : null}
        {transactions.loading ? (
          <SkeletonLines count={5} className="h-8 w-full" />
        ) : transactions.error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {transactions.error}
          </p>
        ) : transactions.data ? (
          <TransactionsList
            transactions={transactions.data}
            onDelete={handleDelete}
            deleting={deleting}
          />
        ) : null}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="capital-gains-heading">
        <h2
          id="capital-gains-heading"
          className="font-display text-card-heading text-text-primary"
        >
          Capital gains
        </h2>
        <CapitalGainsPanel
          report={capitalGains.data}
          loading={capitalGains.loading}
          error={capitalGains.error}
          financialYear={financialYear}
          onFinancialYearChange={setFinancialYear}
        />
      </section>

      <Disclaimer text={disclaimerText} />
    </main>
  );
}
