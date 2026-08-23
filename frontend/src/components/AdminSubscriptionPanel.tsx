"use client";

import { useState } from "react";

import { SkeletonLines } from "./Skeleton";
import { ApiError, type SubscriptionMetrics, toggleKillSwitch } from "@/lib/session";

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
      setToggleError(
        err instanceof ApiError ? err.message : "Failed to toggle kill switch.",
      );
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

  return (
    <div className="flex flex-col gap-6">
      {/* Kill switch */}
      <div
        className={[
          "flex items-center justify-between rounded-lg border-2 px-5 py-4",
          data.kill_switch
            ? "border-loss bg-loss/10"
            : "border-border bg-surface",
        ].join(" ")}
      >
        <div>
          <p className="text-body font-medium text-text-primary">
            Payment kill switch
          </p>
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

      {/* Metrics grid */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MetricCard label="Total accounts" value={data.total_accounts} />
        <MetricCard label="Free" value={data.free} />
        <MetricCard
          label="Pro"
          value={data.pro}
          accent
        />
        <MetricCard label="Active trials" value={data.trial_active} />
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MetricCard
          label="MRR"
          value={`₹${data.mrr_inr.toLocaleString("en-IN")}`}
          accent
        />
        <MetricCard
          label="Conversion rate"
          value={
            data.total_accounts > 0
              ? `${((data.pro / data.total_accounts) * 100).toFixed(1)}%`
              : "—"
          }
        />
      </div>
    </div>
  );
}

function MetricCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: boolean;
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
    </div>
  );
}
