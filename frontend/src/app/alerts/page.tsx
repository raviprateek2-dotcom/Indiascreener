"use client";

/**
 * Alerts -- BUILD_PLAN.md Prompt 7, extended by BUILD_PLAN_V2 Prompt 20.
 *
 * Five condition types, offered as a choice rather than merged: a
 * metric crossing a threshold, a corporate action approaching, a
 * technical scanner firing, a saved screen gaining a new match, or a
 * shareholding field moving by a real amount. They read differently
 * because they *are* different -- screener_trigger in particular has no
 * single symbol at all (it watches a screen, not a company), which is
 * why the symbol field is hidden rather than merely optional for that
 * one kind.
 *
 * The metric list, scanner registry, and "my screens" list all come
 * from their own real backend registries (GET /screener/metrics, GET
 * /screener/technical/scanners, GET /screener/screens/mine) --
 * nothing here hardcodes a metric, scanner, or screen, so this form
 * cannot offer something the server would reject.
 */

import Link from "next/link";
import { useCallback, useState, type FormEvent } from "react";

import { AlertsList } from "@/components/AlertsList";
import { Disclaimer } from "@/components/Disclaimer";
import { MessagingChannelsCard } from "@/components/MessagingChannelsCard";
import { PushSubscriptionToggle } from "@/components/PushSubscriptionToggle";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import {
  createAlert,
  deleteAlert,
  fetchAlerts,
  fetchMyScreens,
  fetchScreenerMetrics,
  fetchTechnicalScanners,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

const MAX_DAYS_BEFORE = 90; // mirrors alerts.MAX_DAYS_BEFORE

// Mirrors alerts.SHAREHOLDING_FIELDS' display labels exactly, so the
// picker and the alert's own future description read the same way.
// promoter_pledge_pct deliberately absent -- mirrors backend's
// alerts.SHAREHOLDING_FIELDS, which excludes it for the same reason:
// IndianAPI has no pledge field, so an alert on it could never fire.
const SHAREHOLDING_FIELDS: { value: string; label: string }[] = [
  { value: "promoter_pct", label: "Promoter holding" },
  { value: "fii_pct", label: "FII holding" },
  { value: "dii_pct", label: "DII holding" },
  { value: "public_pct", label: "Public holding" },
];

type Kind =
  | "metric"
  | "corporate_action"
  | "technical_signal"
  | "screener_trigger"
  | "shareholding_change";

export default function AlertsPage() {
  const { status } = useSession();

  const loadAlerts = useCallback(() => fetchAlerts(), []);
  const loadMetrics = useCallback(() => fetchScreenerMetrics(), []);
  const loadScanners = useCallback(() => fetchTechnicalScanners(), []);
  const loadMyScreens = useCallback(() => fetchMyScreens(), []);
  const alerts = useAsyncResource(loadAlerts);
  const metrics = useAsyncResource(loadMetrics);
  const scanners = useAsyncResource(loadScanners);
  const myScreens = useAsyncResource(loadMyScreens);

  const [kind, setKind] = useState<Kind>("metric");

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
  const [scannerSlug, setScannerSlug] = useState("");
  const [screenId, setScreenId] = useState("");
  const [shareholdingField, setShareholdingField] = useState(SHAREHOLDING_FIELDS[0].value);
  const [thresholdPct, setThresholdPct] = useState("2");
  const [notifyEmail, setNotifyEmail] = useState(false);
  const [notifyPush, setNotifyPush] = useState(false);
  const [notifyTelegram, setNotifyTelegram] = useState(false);
  const [notifyWhatsapp, setNotifyWhatsapp] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    let condition: object;
    // screener_trigger alerts have no symbol at all -- the backend
    // rejects one alongside a screen_id (its own CHECK constraint's
    // mirror), so this stays undefined rather than an empty string for
    // that one kind.
    let symbolForRequest: string | undefined = symbol.trim().toUpperCase() || undefined;

    if (kind === "metric") {
      const built = ruleToCondition(rule);
      if ("error" in built) {
        setFormError(built.error);
        return;
      }
      condition = built.condition;
    } else if (kind === "corporate_action") {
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
    } else if (kind === "technical_signal") {
      if (!scannerSlug) {
        setFormError("Choose a technical signal to watch for.");
        return;
      }
      condition = { type: "technical_signal", scanner_slug: scannerSlug };
    } else if (kind === "screener_trigger") {
      if (!screenId) {
        setFormError("Choose a saved screen to watch.");
        return;
      }
      condition = { type: "screener_trigger", screen_id: screenId };
      symbolForRequest = undefined;
    } else {
      const threshold = Number(thresholdPct);
      if (Number.isNaN(threshold) || threshold <= 0) {
        setFormError("Enter a threshold greater than 0.");
        return;
      }
      condition = {
        type: "shareholding_change",
        field: shareholdingField,
        threshold_pct: threshold,
      };
    }

    setSubmitting(true);
    try {
      await createAlert({
        symbol: symbolForRequest,
        condition: condition as Record<string, unknown>,
        notify_email: notifyEmail,
        notify_push: notifyPush,
        notify_telegram: notifyTelegram,
        notify_whatsapp: notifyWhatsapp,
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

      {/* Device-level, not per-alert -- whether *this device* receives
          push at all. The per-alert "Also send push" checkbox below
          only matters once a real subscription exists here. */}
      <PushSubscriptionToggle />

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
                    checked={kind === "technical_signal"}
                    onChange={() => setKind("technical_signal")}
                  />
                  a technical signal fires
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
                <label className="flex items-center gap-2 text-body text-text-primary">
                  <input
                    type="radio"
                    name="alert-kind"
                    checked={kind === "screener_trigger"}
                    onChange={() => setKind("screener_trigger")}
                  />
                  a new stock enters a saved screen
                </label>
                <label className="flex items-center gap-2 text-body text-text-primary">
                  <input
                    type="radio"
                    name="alert-kind"
                    checked={kind === "shareholding_change"}
                    onChange={() => setKind("shareholding_change")}
                  />
                  ownership shifts by a real amount
                </label>
              </div>
            </fieldset>

            {kind !== "screener_trigger" ? (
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
            ) : null}

            {kind === "metric" ? (
              <RuleBuilder
                metrics={metrics.data.metrics}
                operators={metrics.data.operators}
                rule={rule}
                onChange={setRule}
                idPrefix="alert"
              />
            ) : null}

            {kind === "corporate_action" ? (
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
            ) : null}

            {kind === "technical_signal" ? (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="alert-scanner"
                  className="text-label uppercase text-text-secondary"
                >
                  Signal
                </label>
                {scanners.loading ? (
                  <SkeletonLines count={1} className="h-9 w-64" />
                ) : scanners.error || !scanners.data ? (
                  <p className="text-body text-text-secondary">
                    The list of technical signals couldn&apos;t be loaded.
                  </p>
                ) : (
                  <select
                    id="alert-scanner"
                    value={scannerSlug}
                    onChange={(e) => setScannerSlug(e.target.value)}
                    required
                    className="w-72 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">Choose a signal…</option>
                    {scanners.data.map((scanner) => (
                      <option key={scanner.slug} value={scanner.slug}>
                        {scanner.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : null}

            {kind === "screener_trigger" ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="alert-screen" className="text-label uppercase text-text-secondary">
                  Saved screen
                </label>
                {myScreens.loading ? (
                  <SkeletonLines count={1} className="h-9 w-64" />
                ) : myScreens.error || !myScreens.data ? (
                  <p className="text-body text-text-secondary">
                    Your saved screens couldn&apos;t be loaded.
                  </p>
                ) : myScreens.data.length === 0 ? (
                  <p className="text-body text-text-secondary">
                    You haven&apos;t saved any screens yet.{" "}
                    <Link href="/screener" className="text-accent hover:underline">
                      Build one on the screener
                    </Link>{" "}
                    and share it to save it here.
                  </p>
                ) : (
                  <select
                    id="alert-screen"
                    value={screenId}
                    onChange={(e) => setScreenId(e.target.value)}
                    required
                    className="w-72 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                  >
                    <option value="">Choose a screen…</option>
                    {myScreens.data.map((screen) => (
                      <option key={screen.id} value={screen.id}>
                        {screen.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : null}

            {kind === "shareholding_change" ? (
              <div className="flex flex-wrap items-end gap-3">
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="alert-shareholding-field"
                    className="text-label uppercase text-text-secondary"
                  >
                    Field
                  </label>
                  <select
                    id="alert-shareholding-field"
                    value={shareholdingField}
                    onChange={(e) => setShareholdingField(e.target.value)}
                    className="w-56 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                  >
                    {SHAREHOLDING_FIELDS.map((field) => (
                      <option key={field.value} value={field.value}>
                        {field.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="alert-threshold"
                    className="text-label uppercase text-text-secondary"
                  >
                    Moves by at least (pp)
                  </label>
                  <input
                    id="alert-threshold"
                    type="number"
                    min={0.1}
                    step={0.1}
                    value={thresholdPct}
                    onChange={(e) => setThresholdPct(e.target.value)}
                    className="w-24 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
                  />
                </div>
              </div>
            ) : null}

            <div className="flex flex-col gap-2">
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
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={notifyPush}
                  onChange={(e) => setNotifyPush(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-body text-text-secondary">
                  Also send a push notification to this device (needs the
                  toggle above turned on first).
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={notifyTelegram}
                  onChange={(e) => setNotifyTelegram(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-body text-text-secondary">
                  Also send to Telegram. Link your Telegram below first, or this
                  channel stays silent.
                </span>
              </label>
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={notifyWhatsapp}
                  onChange={(e) => setNotifyWhatsapp(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-body text-text-secondary">
                  Also send to WhatsApp. Link your number below first; delivery
                  activates once we switch the channel on.
                </span>
              </label>
            </div>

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

      <MessagingChannelsCard />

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
            scanners={scanners.data ?? []}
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
