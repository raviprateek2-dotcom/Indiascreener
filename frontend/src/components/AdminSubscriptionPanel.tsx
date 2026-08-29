"use client";

import { useState } from "react";

import { SkeletonLines } from "./Skeleton";
import {
  ApiError,
  type SignupsTrendPoint,
  type SubscriptionMetrics,
  toggleKillSwitch,
} from "@/lib/session";

function inr(n: number | undefined): string {
  return `₹${(n ?? 0).toLocaleString("en-IN")}`;
}

function pct(rate: number | undefined): string {
  if (rate === undefined || rate === null) return "—";
  return `${(rate * 100).toFixed(1)}%`;
}

export function AdminSubscriptionPanel({
  data,
  loading,
  error,
  onReload,
}: {
  data: SubscriptionMetrics | null;
  loading: boolean;
  error: string | null;
  onReload: () => void;
}) {
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);

  async function handleToggleKillSwitch() {
    if (!data) return;
    setToggling(true);
    setToggleError(null);
    try {
      await toggleKillSwitch(!data.kill_switch);
      onReload();
    } catch (err) {
      setToggleError(err instanceof ApiError ? err.message : "Failed to toggle kill switch.");
    } finally {
      setToggling(false);
    }
  }

  if (loading) return <SkeletonLines count={3} className="h-9 w-full" />;

  if (error) {
    return (
      <p
        role="alert"
        className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
      >
        {error}
      </p>
    );
  }

  if (!data) return null;

  const churnWindow = data.churn_window_days ?? 30;

  return (
    <div className="flex flex-col gap-6">
      {/* Kill switch */}
      <div
        className={[
          "flex items-center justify-between rounded-lg border-2 px-5 py-4",
          data.kill_switch ? "border-loss bg-loss/10" : "border-border bg-surface",
        ].join(" ")}
      >
        <div>
          <p className="text-body font-medium text-text-primary">Payment kill switch</p>
          <p className="text-label text-text-secondary">
            {data.kill_switch
              ? "Active — new subscriptions are blocked"
              : "Inactive — subscriptions are open"}
          </p>
        </div>
        <button
          type="button"
          onClick={handleToggleKillSwitch}
          disabled={toggling}
          className={[
            "rounded-md px-4 py-2 text-label uppercase font-semibold transition-colors disabled:opacity-60",
            data.kill_switch
              ? "bg-gain text-[color:theme(colors.base)] hover:bg-gain/90"
              : "bg-loss text-[color:theme(colors.base)] hover:bg-loss/90",
          ].join(" ")}
        >
          {toggling
            ? "Updating…"
            : data.kill_switch
              ? "Disable kill switch"
              : "Enable kill switch"}
        </button>
      </div>

      {toggleError ? (
        <p role="alert" className="text-label text-loss">
          {toggleError}
        </p>
      ) : null}

      {/* Recurring revenue */}
      <section className="flex flex-col gap-3">
        <SectionHeading>Recurring revenue</SectionHeading>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MetricCard label="MRR" value={inr(data.mrr_inr)} accent sub={`ARR ${inr(data.arr_inr)}`} />
          <MetricCard
            label="Paying (recurring)"
            value={data.pro_recurring ?? 0}
            sub={`@ ${inr(data.monthly_price_inr)}/mo`}
          />
          <MetricCard
            label="Trial → paid"
            value={pct(data.trial_conversion_rate)}
            sub={`${data.trials_converted ?? 0} of ${data.trials_started ?? 0}`}
          />
          <MetricCard
            label={`Churn (${churnWindow}d)`}
            value={pct(data.churn_rate)}
            sub={`${data.cancellations_recent ?? 0} cancelled`}
          />
        </div>
        <p className="text-label text-text-secondary/80">MRR basis: {data.mrr_basis}</p>
      </section>

      {/* One-time / lifetime */}
      <section className="flex flex-col gap-3">
        <SectionHeading>Founding members (lifetime)</SectionHeading>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MetricCard label="Lifetime members" value={data.pro_lifetime ?? 0} accent />
          <MetricCard label="Lifetime revenue" value={inr(data.lifetime_revenue_inr)} />
          <MetricCard label="Comped (admin)" value={data.pro_comp ?? 0} />
          <MetricCard label="Pro total" value={data.pro} />
        </div>
      </section>

      {/* Account mix */}
      <section className="flex flex-col gap-3">
        <SectionHeading>Account mix</SectionHeading>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <MetricCard label="Total accounts" value={data.total_accounts} />
          <MetricCard label="Free" value={data.free} />
          <MetricCard label="Active trials" value={data.trial_active} />
          <MetricCard label="New (30d)" value={data.new_signups_30d ?? 0} />
        </div>
      </section>

      {/* Growth trend */}
      {data.signups_trend?.length ? (
        <section className="flex flex-col gap-3">
          <SectionHeading>Signups — last 8 weeks</SectionHeading>
          <SignupsSparkline points={data.signups_trend} />
        </section>
      ) : null}
    </div>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="text-label uppercase tracking-wide text-text-secondary">{children}</h3>
  );
}

function MetricCard({
  label,
  value,
  accent,
  sub,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
  sub?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-4 py-3">
      <p className="text-label uppercase text-text-secondary">{label}</p>
      <p
        className={[
          "mt-1 text-xl font-semibold tabular-nums",
          accent ? "text-accent" : "text-text-primary",
        ].join(" ")}
      >
        {value}
      </p>
      {sub ? <p className="mt-0.5 text-label text-text-secondary/80 tabular-nums">{sub}</p> : null}
    </div>
  );
}

/** Dependency-free weekly-signups bar chart. */
function SignupsSparkline({ points }: { points: SignupsTrendPoint[] }) {
  const max = Math.max(1, ...points.map((p) => p.count));
  return (
    <div className="flex items-end gap-2" role="img" aria-label="Weekly signups over the last 8 weeks">
      {points.map((p) => (
        <div key={p.week_start} className="flex flex-1 flex-col items-center gap-1">
          <span className="text-label tabular-nums text-text-secondary">{p.count}</span>
          <div className="flex h-24 w-full items-end">
            <div
              className="w-full rounded-t bg-accent/70"
              style={{ height: `${Math.round((p.count / max) * 100)}%` }}
              title={`${p.count} signups in the week of ${p.week_start}`}
            />
          </div>
          <span className="text-[10px] tabular-nums text-text-secondary/70">
            {p.week_start.slice(5)}
          </span>
        </div>
      ))}
    </div>
  );
}
