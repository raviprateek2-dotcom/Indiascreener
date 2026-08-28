"use client";

import type { BacktestResult } from "@/lib/session";

import { BacktestChart } from "./BacktestChart";

function Metric({ label, value, tone }: { label: string; value: string; tone?: "up" | "down" }) {
  const color = tone === "up" ? "text-gain" : tone === "down" ? "text-loss" : "text-text-primary";
  return (
    <div className="flex flex-col gap-0.5">
      <span className="font-mono text-[10px] uppercase tracking-widest text-text-secondary/70">
        {label}
      </span>
      <span className={`font-mono text-lg font-bold tabular-nums ${color}`}>{value}</span>
    </div>
  );
}

const pct = (v: number | null) => (v == null ? "—" : `${v > 0 ? "+" : ""}${v.toFixed(1)}%`);

export function BacktestResultCard({
  title,
  result,
}: {
  title?: string;
  result: BacktestResult;
}) {
  const s = result.summary;
  const cagrTone = s.cagr_pct == null ? undefined : s.cagr_pct >= 0 ? "up" : "down";

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        {title ? (
          <h3 className="font-display text-lg font-bold text-text-primary">{title}</h3>
        ) : null}
        {result.window ? (
          <span className="font-mono text-[11px] text-text-secondary/70 tabular-nums">
            {result.window.start} → {result.window.end}
            {result.params ? ` · ${result.params.rebalance} rebalance` : ""}
          </span>
        ) : null}
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <Metric label="CAGR" value={pct(s.cagr_pct)} tone={cagrTone} />
        <Metric label="Total return" value={pct(s.total_return_pct)} tone={cagrTone} />
        <Metric label="Max drawdown" value={pct(s.max_drawdown_pct)} tone="down" />
        <Metric label="Sharpe" value={s.sharpe == null ? "—" : s.sharpe.toFixed(2)} />
        <Metric
          label="Win rate"
          value={s.win_rate_pct == null ? "—" : `${s.win_rate_pct.toFixed(0)}%`}
        />
      </div>

      <BacktestChart data={result.nav_curve} />

      {result.notes && result.notes.length > 0 ? (
        <ul className="flex flex-col gap-1">
          {result.notes.map((n) => (
            <li key={n} className="text-xs text-accent">
              ⚠ {n}
            </li>
          ))}
        </ul>
      ) : null}

      <details className="text-xs text-text-secondary">
        <summary className="cursor-pointer font-medium text-text-primary">
          Important — read before interpreting these numbers
        </summary>
        <ul className="mt-2 flex flex-col gap-1.5 border-l-2 border-accent/40 pl-3">
          {result.disclosures.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
