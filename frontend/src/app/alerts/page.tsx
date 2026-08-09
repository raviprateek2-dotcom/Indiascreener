"use client";

/**
 * Alerts -- BUILD_PLAN.md Prompt 7.
 *
 * Two condition types, offered as a choice rather than merged: a metric
 * crossing a threshold, and a corporate action approaching. They read
 * differently because they *are* different — one is about a value, the
 * other about a date — and the backend models them as separate types for
 * the same reason.
 *
 * The metric list and operator vocabulary come from GET
 * /screener/metrics, which is the evaluator's own registry. Nothing here
 * hardcodes a metric name, so this form cannot offer something the
 * server would reject.
 */

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";

import { AlertsList } from "@/components/AlertsList";
import { Disclaimer } from "@/components/Disclaimer";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import {
  createAlert,
  deleteAlert,
  fetchAlerts,
  fetchScreenerMetrics,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

const MAX_DAYS_BEFORE = 90; // mirrors alerts.MAX_DAYS_BEFORE

export default function AlertsPage() {
  const { status } = useSession();

  const loadAlerts = useCallback(() => fetchAlerts(), []);
  const loadMetrics = useCallback(() => fetchScreenerMetrics(), []);
  const alerts = useAsyncResource(loadAlerts);
  const metrics = useAsyncResource(loadMetrics);

  const [kind, setKind] = useState<"metric" | "corporate_action">("metric");

  // Pre-filled from ?symbol=, which the company page's "Set an alert"
  // link carries. Read once at initialisation rather than in an effect:
  // it's knowable at first render, and writing it from an effect would
  // render an empty field for a frame and clobber anything typed if the
  // effect ever re-ran. The window guard is for the server pass of this
  // client component.
  const [symbol, setSymbol] = useState(() =>
    typeof window === "undefined"
      ? ""
      : (new URLSearchParams(window.location.search).get("symbol") ?? "").toUpperCase(),
  );
  const [rule, setRule] = useState<Rule>({
    metric: "close",
    operator: "lt",
    value: "",
    value2: "",
  });
  const [actionType, setActionType] = useState("Dividend");
  const [daysBefore, setDaysBefore] = useState("3");
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    let condition: object;
    if (kind === "metric") {
      const built = ruleToCondition(rule);
      if ("error" in built) {
        setFormError(built.error);
        return;
      }
      condition = built.condition;
    } else {
      const days = Number(daysBefore);
      if (!actionType.trim()) {
        setFormError("Name the kind of corporate action to watch for.");
        return;
      }
      if (Number.isNaN(days) || days < 0 || days > MAX_DAYS_BEFORE) {
        setFormError(`Choose between 0 and ${MAX_DAYS_BEFORE} days.`);
        return;
      }
      condition = {
        type: "corporate_action",
        action_type: actionType.trim(),
        days_before: days,
      };
    }

    setSubmitting(true);
    try {
      await createAlert({
        symbol: symbol.trim().toUpperCase(),
        condition: condition as Record<string, unknown>,
        notify_email: notifyEmail,
      });
      setSymbol("");
      setRule({ ...rule, value: "", value2: "" });
      alerts.reload();
    } catch (caught) {
      // The server's own reason: "Unknown symbol: 'ZZZ'" and "At the
      // limit of 100 alerts" are both actionable.
      setFormError(
        caught instanceof Error ? caught.message : "Couldn't create that alert.",
      );
    }
    setSubmitting(false);
  }

  async function handleDelete(id: string) {
    setDeleting(id);
    try {
      await deleteAlert(id);
      alerts.reload();
    } catch {
      setFormError("Couldn't delete that alert. It's still active.");
    }
    setDeleting(null);
  }

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-4xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status === "signed-out") {
    return (
      <main className="mx-auto flex max-w-md flex-col gap-4 px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">Alerts</h1>
        <p className="text-body text-text-secondary">
          Alerts tell you when a company you follow crosses a threshold you set,
          or when a dividend or other corporate action is coming up.
        </p>
        <div className="flex gap-3">
          <Link
            href="/login"
            className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90"
          >
            Sign in
          </Link>
          <Link
            href="/signup"
            className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
          >
            Create an account
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-10 px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Alerts</h1>

      <section className="flex flex-col gap-4" aria-labelledby="new-alert">
        <h2 id="new-alert" className="font-display text-card-heading text-text-primary">
          New alert
        </h2>

        {metrics.loading ? (
          <SkeletonLines count={3} className="h-9 w-full" />
        ) : metrics.error || !metrics.data ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            The metric list couldn&apos;t be loaded, so new alerts can&apos;t be
            created right now. Existing alerts are unaffected.
          </p>
        ) : (
          <form onSubmit={handleCreate} className="flex flex-col gap-5" noValidate>
            {formError ? (
              <p
                role="alert"
                className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
              >
                {formError}
              </p>
            ) : null}

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="alert-symbol"
                className="text-label uppercase text-text-secondary"
              >
                Company symbol
              </label>
              <input
                id="alert-symbol"
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                required
                placeholder="TCS"
                className="w-48 rounded-md border border-border bg-surface px-3 py-2 text-body uppercase text-text-primary focus:border-accent focus:outline-none"
              />
            </div>

            <fieldset className="flex flex-col gap-3">
              <legend className="text-label uppercase text-text-secondary">
                Tell me when
              </legend>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-body text-text-primary">
                  <input
                    type="radio"
                    name="alert-kind"
                    checked={kind === "metric"}
                    onChange={() => setKind("metric")}
                  />
                  a number crosses a threshold
                </label>
                <label className="flex items-center gap-2 text-body text-text-primary">
                  <input
                    type="radio"
                    name="alert-kind"
                    checked={kind === "corporate_action"}
                    onChange={() => setKind("corporate_action")}
                  />
                  a corporate action is coming up
                </label>
              </div>
            </fieldset>

            {kind === "metric" ? (
              <RuleBuilder
                metrics={metrics.data.metrics}
                operators={metrics.data.operators}
                rule={rule}
                onChange={setRule}
                idPrefix="alert"
              />
            ) : (
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="alert-action-type"
                    className="text-label uppercase text-text-secondary"
                  >
                    Action
                  </label>
                  <input
                    id="alert-action-type"
                    value={actionType}
                    onChange={(e) => setActionType(e.target.value)}
                    // Free text, not a fixed list: the vendor's own
                    // vocabulary varies ("Dividend", "Split", "Bonus"),
                    // and an enum here would silently stop matching when
                    // it changes. Matched case-insensitively server-side.
                    className="w-48 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="alert-days"
                    className="text-label uppercase text-text-secondary"
                  >
                    Days before
                  </label>
                  <input
                    id="alert-days"
                    type="number"
                    min={0}
                    max={MAX_DAYS_BEFORE}
                    value={daysBefore}
                    onChange={(e) => setDaysBefore(e.target.value)}
                    className="w-24 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            )}

            <label className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={notifyEmail}
                onChange={(e) => setNotifyEmail(e.target.checked)}
                className="mt-1"
              />
              <span className="text-body text-text-secondary">
                Also email me. Alerts appear here either way; email is one
                digest per day listing everything that was met, never one
                message per alert.
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="self-start rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {submitting ? "Creating…" : "Create alert"}
            </button>
          </form>
        )}
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="your-alerts">
        <h2 id="your-alerts" className="font-display text-card-heading text-text-primary">
          Your alerts
        </h2>
        {alerts.loading ? (
          <SkeletonLines count={3} className="h-10 w-full" />
        ) : alerts.error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {alerts.error}
          </p>
        ) : alerts.data && alerts.data.alerts.length > 0 ? (
          <AlertsList
            alerts={alerts.data.alerts}
            metrics={metrics.data?.metrics ?? []}
            onDelete={handleDelete}
            deleting={deleting}
          />
        ) : (
          <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
            You haven&apos;t set any alerts yet.
          </p>
        )}
      </section>

      <Disclaimer />
    </main>
  );
}
