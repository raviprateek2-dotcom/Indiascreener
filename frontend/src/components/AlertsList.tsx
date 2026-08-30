"use client";

/**
 * Existing alerts, with their trigger history.
 *
 * The condition stored on each alert is the same JSON the evaluator
 * reads, so it's restated here in plain language rather than dumped as
 * JSON. `describeCondition` mirrors the backend's own
 * `alerts.describe_condition` — deliberately descriptive, never
 * directive: "Price is below ₹1,000", not "time to buy".
 *
 * `last_triggered_at` is shown as a fact, with no styling that implies
 * urgency and no unread state. An alert that fired last Tuesday is
 * information, not a summons.
 */

import { useCallback, useState } from "react";

import { SkeletonLines } from "./Skeleton";
import { formatDate } from "@/lib/format";
import { fetchAlertTriggers } from "@/lib/session";
import type { Alert, AlertTriggers, ScreenerMetric, TechnicalScanner } from "@/lib/types";

const OPERATOR_WORDS: Record<string, string> = {
  lt: "is below",
  lte: "is at or below",
  gt: "is above",
  gte: "is at or above",
  eq: "equals",
  neq: "does not equal",
  between: "is between",
};

/**
 * Mirrors the backend's own alerts.describe_condition -- five condition
 * types now (Prompt 20 added technical_signal, screener_trigger,
 * shareholding_change alongside the original metric/corporate_action).
 * screener_trigger is the one type this can't fully describe from
 * `condition` alone (no single symbol, no scanner slug to look up) --
 * its own row in AlertsList reads `screenName` off the alert directly
 * instead of calling this function for the headline text.
 */
export function describeCondition(
  condition: Record<string, unknown>,
  metrics: ScreenerMetric[],
  scanners: TechnicalScanner[] = [],
): string {
  if (condition.type === "corporate_action") {
    const days = Number(condition.days_before ?? 0);
    return days === 0
      ? `${String(condition.action_type)} today`
      : `${String(condition.action_type)} within ${days} days`;
  }

  if (condition.type === "technical_signal") {
    const scanner = scanners.find((s) => s.slug === condition.scanner_slug);
    return scanner ? `${scanner.name} -- ${scanner.description}` : String(condition.scanner_slug);
  }

  if (condition.type === "shareholding_change") {
    const metric = metrics.find((m) => m.name === condition.field);
    const label = metric?.display_name ?? String(condition.field ?? "");
    return `${label} moves by at least ${condition.threshold_pct}pp`;
  }

  const metric = metrics.find((m) => m.name === condition.metric);
  const label = metric?.display_name ?? String(condition.metric ?? "");
  const word = OPERATOR_WORDS[String(condition.operator)] ?? String(condition.operator);
  const raw = condition.value;
  const unit = metric?.unit ? ` ${metric.unit}` : "";
  const value = Array.isArray(raw) ? `${raw[0]}${unit} and ${raw[1]}${unit}` : `${raw}${unit}`;
  return `${label} ${word} ${value}`;
}

function TriggerHistory({ alertId }: { alertId: string }) {
  const [history, setHistory] = useState<AlertTriggers | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = useCallback(async () => {
    const next = !open;
    setOpen(next);
    if (!next || history) return;
    try {
      setHistory(await fetchAlertTriggers(alertId));
    } catch {
      setError("Couldn't load this alert's history.");
    }
  }, [alertId, history, open]);

  return (
    <div className="pt-2">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
      >
        {open ? "Hide history" : "Show history"}
      </button>

      {open ? (
        error ? (
          <p role="alert" className="pt-2 text-body text-text-secondary">
            {error}
          </p>
        ) : history === null ? (
          <div className="pt-2">
            <SkeletonLines count={2} className="h-5 w-full" />
          </div>
        ) : history.triggers.length === 0 ? (
          // Distinct from an error: the alert works, it just hasn't met
          // its condition since it was created.
          <p className="pt-2 text-body text-text-secondary">
            This alert hasn&apos;t been met yet.
          </p>
        ) : (
          <ul className="flex flex-col pt-2">
            {history.triggers.map((trigger) => (
              <li
                key={`${trigger.triggered_at}-${trigger.snapshot_value}`}
                className="flex justify-between gap-4 border-b border-border/40 py-1.5 text-table-cell last:border-b-0"
              >
                <span className="text-text-secondary">
                  {formatDate(trigger.triggered_at)}
                </span>
                <span className="tabular-nums text-text-primary">
                  {trigger.snapshot_value ?? "—"}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </div>
  );
}

export function AlertsList({
  alerts,
  metrics,
  scanners = [],
  onDelete,
  deleting,
}: {
  alerts: Alert[];
  metrics: ScreenerMetric[];
  scanners?: TechnicalScanner[];
  onDelete: (id: string) => void;
  deleting: string | null;
}) {
  return (
    <ul className="flex flex-col gap-4">
      {alerts.map((alert) => {
        // screener_trigger alerts have no symbol -- alert.screen_name
        // (from list_alerts' own outerjoin against Screen) is the
        // headline instead, quoted since it's a name, not a ticker.
        const headline = alert.symbol ?? `"${alert.screen_name}"`;
        const deleteLabel = alert.symbol
          ? `Delete the ${alert.symbol} alert`
          : `Delete the "${alert.screen_name}" alert`;
        return (
          <li
            key={alert.id}
            className="rounded-md border border-border bg-surface px-4 py-3"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
              <div className="flex flex-col gap-1">
                <span className="text-body text-text-primary">
                  <span className="font-medium">{headline}</span>{" "}
                  {alert.condition.type === "screener_trigger"
                    ? "alerts when a new stock enters this screen"
                    : describeCondition(alert.condition, metrics, scanners)}
                </span>
                <span className="text-label uppercase text-text-secondary">
                  {[
                    alert.notify_email ? "Email" : null,
                    alert.notify_push ? "Push" : null,
                    alert.notify_telegram ? "Telegram" : null,
                    alert.notify_whatsapp ? "WhatsApp" : null,
                    "In-app",
                  ]
                    .filter(Boolean)
                    .join(" + ")}
                  {alert.last_triggered_at
                    ? ` · last met ${formatDate(alert.last_triggered_at)}`
                    : " · not met yet"}
                </span>
              </div>

              <button
                type="button"
                onClick={() => onDelete(alert.id)}
                disabled={deleting === alert.id}
                aria-label={deleteLabel}
                className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
              >
                {deleting === alert.id ? "Deleting…" : "Delete"}
              </button>
            </div>

            <TriggerHistory alertId={alert.id} />
          </li>
        );
      })}
    </ul>
  );
}
