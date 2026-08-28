"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { BrandLoader } from "@/components/BrandLoader";
import {
  ApiError,
  fetchBacktestPresets,
  fetchScreenerPresets,
  runBacktest,
  type BacktestResult,
} from "@/lib/session";
import { useSubscription } from "@/lib/subscription";
import type { ScreenerPreset } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";

import { BacktestResultCard } from "./BacktestResultCard";

const LOOKBACKS = ["1Y", "2Y", "3Y", "5Y"];
const REBALANCES = ["monthly", "quarterly", "annually"];

function Choice({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="inline-flex rounded-lg border border-border bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          onClick={() => onChange(o)}
          className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors ${
            value === o
              ? "bg-accent text-accent-contrast"
              : "text-text-secondary hover:text-text-primary"
          }`}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function BacktestStudio() {
  const { isPro } = useSubscription();
  const presetsRes = useAsyncResource(fetchBacktestPresets, { cacheKey: "backtest-presets" });

  const [strategies, setStrategies] = useState<ScreenerPreset[]>([]);
  const [strategyId, setStrategyId] = useState<string>("");
  const [lookback, setLookback] = useState("1Y");
  const [rebalance, setRebalance] = useState("quarterly");
  const [running, setRunning] = useState(false);
  const [custom, setCustom] = useState<{ label: string; result: BacktestResult } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchScreenerPresets()
      .then((p) => {
        setStrategies(p);
        if (p[0]) setStrategyId(p[0].slug ?? String(p[0].name));
      })
      .catch(() => {});
  }, []);

  async function run() {
    const strat = strategies.find((s) => (s.slug ?? String(s.name)) === strategyId);
    if (!strat) return;
    setRunning(true);
    setError(null);
    setCustom(null);
    try {
      const res = await runBacktest({
        query_json: strat.query,
        lookback,
        rebalance,
        label: String(strat.name),
      });
      setCustom({ label: res.label ?? String(strat.name), result: res.result });
    } catch (e) {
      setError(
        e instanceof ApiError ? e.message : "Could not run the backtest. Please try again.",
      );
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-10">
      {/* Custom runner */}
      <section className="flex flex-col gap-4 rounded-2xl border border-border bg-surface-muted/30 p-5 sm:p-6">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold text-text-primary">Run your own backtest</h2>
          <p className="text-sm text-text-secondary">
            Pick a strategy and see how an equal-weight, rebalanced basket of its matches would have
            performed.
          </p>
        </div>

        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-text-secondary">
            Strategy
            <select
              value={strategyId}
              onChange={(e) => setStrategyId(e.target.value)}
              className="max-w-md rounded-lg border border-border bg-surface px-3 py-2 text-sm text-text-primary"
            >
              {strategies.map((s) => (
                <option key={s.slug ?? String(s.name)} value={s.slug ?? String(s.name)}>
                  {String(s.name)}
                </option>
              ))}
            </select>
          </label>

          <div className="flex flex-wrap gap-6">
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Lookback</span>
              <Choice options={LOOKBACKS} value={lookback} onChange={setLookback} />
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-text-secondary">Rebalance</span>
              <Choice options={REBALANCES} value={rebalance} onChange={setRebalance} />
            </div>
          </div>

          {isPro ? (
            <button
              type="button"
              onClick={run}
              disabled={running || !strategyId}
              className="w-fit rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-accent-contrast transition-colors hover:bg-accent/90 disabled:opacity-60"
            >
              {running ? "Running backtest…" : "Run backtest"}
            </button>
          ) : (
            <Link
              href="/pricing"
              className="w-fit rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-accent-contrast transition-colors hover:bg-accent/90"
            >
              Upgrade to Pro to run custom backtests →
            </Link>
          )}
          {error ? <p className="text-xs font-medium text-loss">{error}</p> : null}
        </div>

        {running ? <BrandLoader label="Running backtest" /> : null}
        {custom ? <BacktestResultCard title={custom.label} result={custom.result} /> : null}
      </section>

      {/* Free preset samples */}
      <section className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-xl font-bold text-text-primary">Sample backtests</h2>
          <p className="text-sm text-text-secondary">
            Free examples on well-known strategies (1-year, quarterly rebalance).
          </p>
        </div>
        {presetsRes.loading ? (
          <BrandLoader label="Loading sample backtests" saying={false} />
        ) : presetsRes.error || !presetsRes.data ? (
          <p className="text-sm text-text-secondary">Sample backtests couldn’t be loaded.</p>
        ) : (
          <div className="flex flex-col gap-5">
            {presetsRes.data.presets.map((p) => (
              <BacktestResultCard key={p.label} title={p.label} result={p.result} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
