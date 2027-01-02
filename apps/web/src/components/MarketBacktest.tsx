"use client";

import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAppSettings } from "@/components/Providers";
import { Card, ErrorState } from "@/components/Primitives";
import { formatNumber, formatPercent } from "@/lib/format";
import { MarketTable } from "./MarketResearchViews";
import styles from "./Markets.module.css";

interface BacktestRequest {
  symbol: string;
  fromDate: string | null;
  toDate: string | null;
  fastPeriod: number;
  slowPeriod: number;
  costBpsRoundTrip: number;
}

interface BacktestResult {
  status: "COMPLETED" | "UNSUPPORTED_PERIOD";
  symbol: string;
  fastPeriod: number;
  slowPeriod: number;
  initialCapitalInr: number;
  finalCapitalInr: number | null;
  totalReturnPct: number | null;
  maxDrawdownPct: number | null;
  tradeCount: number;
  winRatePct: number | null;
  sessionCount: number;
  startDate: string | null;
  endDate: string | null;
  assumptions: {
    fillRule: string;
    corporateActionNote: string;
    costBpsRoundTrip: number;
  };
  unsupportedReason: string | null;
  trades: Array<{
    entryDate: string;
    entryPrice: number;
    exitDate: string;
    exitPrice: number;
    grossReturnPct: number;
    netReturnPct: number;
  }>;
}

async function runBacktest(input: BacktestRequest): Promise<BacktestResult> {
  const response = await fetch("/api/v1/companies/market/backtest", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  if (!response.ok)
    throw new Error(
      "The backtest request returned HTTP " + response.status + ".",
    );
  return response.json() as Promise<BacktestResult>;
}

export function MarketBacktest() {
  const { grouping } = useAppSettings();
  const [inputError, setInputError] = useState("");
  const mutation = useMutation({ mutationFn: runBacktest });
  const result = mutation.data;
  const currency = (value: number | null) =>
    value == null ? "—" : "₹ " + formatNumber(value, grouping);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const fields = new FormData(event.currentTarget);
    const symbol = String(fields.get("symbol") ?? "")
      .trim()
      .toUpperCase();
    const fromDate = String(fields.get("fromDate") || "") || null;
    const toDate = String(fields.get("toDate") || "") || null;
    const fastPeriod = Number(fields.get("fastPeriod"));
    const slowPeriod = Number(fields.get("slowPeriod"));
    const costBpsRoundTrip = Number(fields.get("costBpsRoundTrip"));

    if (!/^[A-Z0-9&-]{1,20}$/.test(symbol)) {
      setInputError("Enter a valid NSE or BSE ticker.");
      return;
    }
    if ((fromDate && toDate && fromDate > toDate) || fastPeriod >= slowPeriod) {
      setInputError(
        fromDate && toDate && fromDate > toDate
          ? "The start date must be on or before the end date."
          : "The slow window must be longer than the fast window.",
      );
      return;
    }
    setInputError("");
    mutation.mutate({
      symbol,
      fromDate,
      toDate,
      fastPeriod,
      slowPeriod,
      costBpsRoundTrip,
    });
  }

  return (
    <>
      <Card className={styles.dataset}>
        <h2>Strategy backtest</h2>
        <p className={styles.detail}>
          Test a simple moving average crossover on available historical
          exchange prices.
        </p>
        <form onSubmit={onSubmit} className={styles.controls}>
          <label>
            Ticker
            <input
              name="symbol"
              defaultValue="TCS"
              required
              maxLength={20}
              autoCapitalize="characters"
            />
          </label>
          <label>
            From
            <input type="date" name="fromDate" />
          </label>
          <label>
            To
            <input type="date" name="toDate" />
          </label>
          <label>
            Fast window (sessions)
            <input
              type="number"
              name="fastPeriod"
              defaultValue={10}
              required
              min={2}
              max={50}
            />
          </label>
          <label>
            Slow window (sessions)
            <input
              type="number"
              name="slowPeriod"
              defaultValue={20}
              required
              min={3}
              max={200}
            />
          </label>
          <label>
            Round-trip cost (bps)
            <input
              type="number"
              name="costBpsRoundTrip"
              defaultValue={20}
              required
              min={0}
              step={1}
            />
          </label>
          <button
            type="submit"
            className="btn btn-primary"
            disabled={mutation.isPending}
          >
            Run backtest
          </button>
        </form>
        {inputError && (
          <p role="alert" className={styles.detail}>
            {inputError}
          </p>
        )}
      </Card>
      {mutation.isPending && (
        <p className={styles.detail} role="status">
          Running backtest…
        </p>
      )}
      {mutation.error && (
        <ErrorState
          title="Unable to run backtest"
          message={mutation.error.message}
        />
      )}
      {result && (
        <Card className={styles.dataset}>
          <span className="sr-only" role="status">
            {result.status === "COMPLETED"
              ? "Backtest complete"
              : "Insufficient price history"}
          </span>
          <h2>
            {result.symbol} · SMA {result.fastPeriod}/{result.slowPeriod}
          </h2>
          <p className={styles.detail}>
            {result.sessionCount} verified sessions
            {result.startDate && result.endDate && (
              <>
                {" "}
                · {result.startDate} to {result.endDate}
              </>
            )}
          </p>
          {result.status === "UNSUPPORTED_PERIOD" ? (
            <p>
              {result.unsupportedReason ??
                "There is not enough price history for this strategy."}
            </p>
          ) : (
            <dl className={styles.metrics}>
              <div className={styles.metric}>
                <dt>Starting capital</dt>
                <dd>{currency(result.initialCapitalInr)}</dd>
              </div>
              <div className={styles.metric}>
                <dt>Final capital</dt>
                <dd>{currency(result.finalCapitalInr)}</dd>
              </div>
              <div className={styles.metric}>
                <dt>Total return</dt>
                <dd>{formatPercent(result.totalReturnPct)}</dd>
              </div>
              <div className={styles.metric}>
                <dt>Maximum drawdown</dt>
                <dd>{formatPercent(result.maxDrawdownPct)}</dd>
              </div>
              <div className={styles.metric}>
                <dt>Closed trades</dt>
                <dd>{result.tradeCount}</dd>
              </div>
              <div className={styles.metric}>
                <dt>Win rate</dt>
                <dd>{formatPercent(result.winRatePct)}</dd>
              </div>
            </dl>
          )}
          <p className={styles.detail}>
            {result.assumptions.fillRule} ·{" "}
            {result.assumptions.costBpsRoundTrip} bps round-trip
          </p>
          <p className={styles.detail}>
            {result.assumptions.corporateActionNote} This simulation uses
            historical prices.
          </p>
        </Card>
      )}
      {result?.status === "COMPLETED" && (
        <MarketTable
          title="Closed trades"
          empty="The simulation recorded no closed trades."
          columns={[
            "Entered",
            "Entry price",
            "Exited",
            "Exit price",
            "Gross return",
            "Net return",
          ]}
          rows={result.trades.map((trade) => ({
            key: trade.entryDate + "/" + trade.exitDate,
            cells: [
              trade.entryDate,
              currency(trade.entryPrice),
              trade.exitDate,
              currency(trade.exitPrice),
              formatPercent(trade.grossReturnPct),
              formatPercent(trade.netReturnPct),
            ],
          }))}
        />
      )}
    </>
  );
}
