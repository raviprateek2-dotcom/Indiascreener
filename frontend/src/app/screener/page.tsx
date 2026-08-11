"use client";

/**
 * The fundamental screener -- BUILD_PLAN.md Prompt 4's UI, which the
 * backend has had since Prompt 4 and the product has been missing since.
 *
 * Rules are built with the shared RuleBuilder, so this page and the
 * alerts page offer exactly the metrics the evaluator accepts. The one
 * difference is the node type: this DSL discriminates on
 * `type: "condition"` because it also accepts `"group"`, while alerts
 * use `"metric"` because they also accept `"corporate_action"`.
 *
 * AND/OR is a single top-level group rather than arbitrary nesting.
 * BUILD_PLAN asks for AND/OR chaining, and the parser supports depth up
 * to 8, but a nested-group builder is a much harder interface to use
 * well and nothing in the product needs it yet. The query shape sent is
 * already a group, so nesting can be added later without changing the
 * wire format or the parser.
 */

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";

import { BottomSheet } from "@/components/BottomSheet";
import { Disclaimer } from "@/components/Disclaimer";
import { MetricLabel } from "@/components/MetricLabel";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import { trackScreenRun, trackScreenExport, trackScreenShare } from "@/lib/analytics";
import { formatIndianCurrencyScaled, formatRatio } from "@/lib/format";
import {
  exportScreen,
  fetchScreenerMetrics,
  fetchScreenerPresets,
  fetchSharedScreen,
  parseDsl,
  renderDsl,
  runScreen,
  shareScreen,
} from "@/lib/session";
import type { ScreenerRunResult } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { useIsMobile } from "@/lib/useIsMobile";

const RESULT_COLUMNS = [
  { key: "market_cap", label: "Mkt cap", format: formatIndianCurrencyScaled },
  { key: "close", label: "Price", format: (v: number) => formatRatio(v, 2) },
  { key: "pe", label: "P/E", format: (v: number) => formatRatio(v, 1) },
  { key: "roe", label: "ROE", format: (v: number) => formatRatio(v, 1) },
  { key: "debt_to_equity", label: "D/E", format: (v: number) => formatRatio(v, 2) },
] as const;

function emptyRule(): Rule {
  return { metric: "pe", operator: "lt", value: "", value2: "" };
}

/**
 * The reverse of ruleToCondition, for loading a preset or shared query
 * back into the builder.
 *
 * Only the flat single-group shape this page produces round-trips.
 * Anything nested is left alone rather than flattened: silently
 * discarding a nested group would show the reader a set of rules that
 * isn't the query they loaded, which is worse than showing none.
 */
function queryToRules(query: Record<string, unknown>): Rule[] {
  const conditions = Array.isArray(query.conditions) ? query.conditions : [];
  const flat = conditions.filter(
    (node): node is Record<string, unknown> =>
      typeof node === "object" && node !== null && (node as { type?: string }).type === "condition",
  );
  if (flat.length === 0 || flat.length !== conditions.length) return [emptyRule()];

  return flat.map((condition) => {
    const value = condition.value;
    return {
      metric: String(condition.metric),
      operator: String(condition.operator),
      value: Array.isArray(value) ? String(value[0]) : String(value),
      value2: Array.isArray(value) ? String(value[1]) : "",
    };
  });
}

/**
 * The DSL parser (Prompt 17 Slice B) returns a bare `{type: "condition"}`
 * node, not a group, when the text has no AND/OR at all -- the visual
 * builder's own single-rule case is always a one-child group instead
 * (see buildQuery below), so this normalises the two to the same shape
 * before anything compares or converts between them.
 */
function toGroupShape(query: Record<string, unknown>): Record<string, unknown> {
  if (query.type === "condition") {
    return { type: "group", logic: "AND", conditions: [query] };
  }
  return query;
}

/**
 * Whether a DSL-parsed query can be shown in the visual builder at
 * all -- true only for a single flat group of plain conditions, the
 * only shape the builder's UI can render (see this file's own top
 * comment: "a nested-group builder is a much harder interface to use
 * well"). Checked explicitly, before ever calling queryToRules, so a
 * query that can't be represented gets a real message instead of
 * silently landing on an empty rule set that looks like "no rules"
 * rather than "too complex to show here."
 */
function isRepresentableInVisualBuilder(query: Record<string, unknown>): boolean {
  const grouped = toGroupShape(query);
  const conditions = Array.isArray(grouped.conditions) ? grouped.conditions : [];
  if (conditions.length === 0) return false;
  return conditions.every(
    (node) =>
      typeof node === "object" && node !== null && (node as { type?: string }).type === "condition",
  );
}

export default function ScreenerPage() {
  const { status: sessionStatus } = useSession();
  const loadMetrics = useCallback(() => fetchScreenerMetrics(), []);
  const loadPresets = useCallback(() => fetchScreenerPresets(), []);
  const metrics = useAsyncResource(loadMetrics);
  const presets = useAsyncResource(loadPresets);

  const [logic, setLogic] = useState<"AND" | "OR">("AND");
  const [rules, setRules] = useState<Rule[]>([emptyRule()]);
  // Prompt 19 -- mobile bottom-sheet filter drawer. isMobile decides
  // whether the rules section below renders inline (desktop, as
  // always) or inside a BottomSheet (mobile) -- a single JSX tree
  // placed in one location per render, never both at once, so the
  // rule-builder's own state never has two independent copies to
  // drift apart.
  const isMobile = useIsMobile();
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [result, setResult] = useState<ScreenerRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareFormOpen, setShareFormOpen] = useState(false);
  const [shareName, setShareName] = useState("");
  const [shareDescription, setShareDescription] = useState("");
  const [makePublic, setMakePublic] = useState(false);
  const [sharing, setSharing] = useState(false);

  // Prompt 17 Slice B -- text-query mode. `mode` decides which input
  // the page shows; `ranQuery` below (already existed for visual mode)
  // is what export/share act on regardless of which mode produced it.
  const [mode, setMode] = useState<"visual" | "text">("visual");
  const [dslText, setDslText] = useState("");
  const [dslError, setDslError] = useState<string | null>(null);

  // Bound to a const so the null check below narrows inside the map
  // callback too. Reaching through `metrics.data` there loses the
  // narrowing, and the honest fix is to hold the value rather than
  // assert it with `!`.
  const registry = metrics.data;

  // Kept so export and share act on what produced the results on screen,
  // not on rules edited since. Sending the current form would export a
  // different set than the one being looked at.
  const [ranQuery, setRanQuery] = useState<object | null>(null);

  function buildQuery(): { query: object } | { error: string } {
    const conditions: object[] = [];
    for (const rule of rules) {
      const built = ruleToCondition(rule, "condition");
      if ("error" in built) return { error: built.error };
      conditions.push(built.condition);
    }
    return { query: { type: "group", logic, conditions } };
  }

  async function handleRun() {
    if (mode === "text") {
      await handleRunDsl();
      return;
    }
    const built = buildQuery();
    if ("error" in built) {
      setError(built.error);
      return;
    }
    setError(null);
    setRunning(true);
    setShareUrl(null);
    try {
      setResult(await runScreen({ query: built.query, limit: 100 }));
      setRanQuery(built.query);
      trackScreenRun({ type: "fundamental", ruleCount: rules.length });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The screen couldn't be run.");
    }
    setRunning(false);
  }

  // Re-parses on every run, not just on blur/toggle, so a query is
  // never run against a stale parse of text the user has since edited.
  async function handleRunDsl() {
    setDslError(null);
    let query: Record<string, unknown>;
    try {
      query = (await parseDsl(dslText)).query;
    } catch (caught) {
      setDslError(caught instanceof Error ? caught.message : "That query couldn't be parsed.");
      return;
    }
    setError(null);
    setRunning(true);
    setShareUrl(null);
    try {
      setResult(await runScreen({ query, limit: 100 }));
      setRanQuery(query);
      trackScreenRun({ type: "fundamental", ruleCount: rules.length });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The screen couldn't be run.");
    }
    setRunning(false);
  }

  // Visual -> text: render whatever's currently built in the rule
  // builder as DSL text. Only ever called with a query the builder
  // itself produced, so it's always representable -- no "can't show
  // this" case exists in this direction.
  async function handleSwitchToText() {
    const built = buildQuery();
    if ("error" in built) {
      setDslText("");
      setMode("text");
      return;
    }
    try {
      setDslText((await renderDsl(built.query)).text);
    } catch {
      setDslText("");
    }
    setMode("text");
  }

  // Text -> visual: parse the current text and, only if it's a single
  // flat group of plain conditions, sync it into `rules`. A query using
  // parentheses to nest groups can't be shown in the visual builder at
  // all (see this file's top comment) -- rather than silently falling
  // back to an empty rule set, this blocks the switch and says why,
  // leaving the DSL text untouched so the query can still be run from
  // text mode.
  async function handleSwitchToVisual() {
    setDslError(null);
    let query: Record<string, unknown>;
    try {
      query = (await parseDsl(dslText)).query;
    } catch (caught) {
      setDslError(caught instanceof Error ? caught.message : "That query couldn't be parsed.");
      return;
    }
    if (!isRepresentableInVisualBuilder(query)) {
      setDslError(
        "This query uses grouped conditions in parentheses, which the visual rule builder " +
          "can't show. You can still run, export, or share it from here.",
      );
      return;
    }
    const grouped = toGroupShape(query);
    setRules(queryToRules(grouped));
    setLogic(grouped.logic === "OR" ? "OR" : "AND");
    setMode("visual");
  }

  async function handleExport(format: "csv" | "xlsx") {
    if (!ranQuery) return;
    try {
      const blob = await exportScreen(ranQuery, format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `screen.${format}`;
      link.click();
      URL.revokeObjectURL(url);
      trackScreenExport(format);
    } catch {
      setError("The export couldn't be generated.");
    }
  }

  async function handleShareSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ranQuery || !shareName.trim()) return;
    setSharing(true);
    try {
      const shared = await shareScreen({
        name: shareName.trim(),
        type: "fundamental",
        query: ranQuery,
        // The backend silently forces this to false for a signed-out
        // caller (screener.py's create_share) -- the checkbox is
        // disabled with explanatory text below rather than letting
        // that happen invisibly.
        is_public: makePublic,
        description: shareDescription.trim() || undefined,
      });
      setShareUrl(`${window.location.origin}/screener?share=${shared.share_slug}`);
      setShareFormOpen(false);
      trackScreenShare();
    } catch {
      setError("A share link couldn't be created.");
    }
    setSharing(false);
  }

  // A shared link loads the query it names. Runs automatically, because
  // arriving at a share link and having to press a button to see what
  // was shared is a pointless extra step.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("share");
    if (!slug) return;
    let cancelled = false;
    void fetchSharedScreen(slug)
      .then((shared) => {
        if (cancelled) return;
        setRanQuery(shared.query);
        setRules(queryToRules(shared.query));
        return runScreen({ query: shared.query, limit: 100 });
      })
      .then((ran) => {
        if (!cancelled && ran) setResult(ran);
      })
      .catch(() => {
        if (!cancelled) setError("That shared screen couldn't be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Prompt 19 -- one JSX element tree, evaluated once per render, then
  // placed either inline (desktop) or inside the mobile BottomSheet
  // below -- never both, so the rule builder's own state can never end
  // up with two independent copies to drift apart. See the render
  // below for where this actually lands.
  const rulesSection = (
    <section aria-labelledby="rules-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rules-heading" className="font-display text-card-heading text-text-primary">
          Your rules
        </h2>
        <fieldset className="flex items-center gap-1 rounded-md border border-border p-1">
          <legend className="sr-only">Rule entry mode</legend>
          {(["visual", "text"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={mode === option}
              onClick={() => {
                if (option === mode) return;
                if (option === "text") void handleSwitchToText();
                else void handleSwitchToVisual();
              }}
              className={[
                "rounded px-3 py-1 text-label uppercase transition-colors",
                mode === option
                  ? "bg-accent text-[color:theme(colors.base)]"
                  : "text-text-secondary hover:text-text-primary",
              ].join(" ")}
            >
              {option === "visual" ? "Visual" : "Text query"}
            </button>
          ))}
        </fieldset>
      </div>

      {error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : null}

      {mode === "text" ? (
        <div className="flex flex-col gap-3">
          {dslError ? (
            <p
              role="alert"
              className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
            >
              {dslError}
            </p>
          ) : null}
          <label htmlFor="dsl-input" className="text-label uppercase text-text-secondary">
            Query
          </label>
          <textarea
            id="dsl-input"
            rows={4}
            value={dslText}
            onChange={(event) => setDslText(event.target.value)}
            placeholder="Market Cap > 5000 AND P/E < 25 AND ROE > 15"
            className="w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-body text-text-primary"
          />
          <p className="text-label text-text-secondary">
            Metric names, comparisons (&gt;, &lt;, &gt;=, &lt;=, =, !=), AND/OR,
            &quot;between X and Y&quot;, and parentheses for grouping.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleRun}
              disabled={running || !dslText.trim()}
              className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {running ? "Running…" : "Run screen"}
            </button>
          </div>
        </div>
      ) : metrics.loading ? (
        <SkeletonLines count={4} className="h-9 w-full" />
      ) : metrics.error || !registry ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          The metric list couldn&apos;t be loaded, so the screener can&apos;t
          run right now.
        </p>
      ) : (
        <>
          {rules.length > 1 ? (
            <fieldset className="flex items-center gap-4">
              <legend className="sr-only">Combine rules with</legend>
              {(["AND", "OR"] as const).map((option) => (
                <label
                  key={option}
                  className="flex items-center gap-2 text-body text-text-primary"
                >
                  <input
                    type="radio"
                    name="logic"
                    checked={logic === option}
                    onChange={() => setLogic(option)}
                  />
                  {option === "AND" ? "Match all rules" : "Match any rule"}
                </label>
              ))}
            </fieldset>
          ) : null}

          {rules.map((rule, index) => (
            <div key={index} className="flex flex-wrap items-end gap-3">
              <RuleBuilder
                metrics={registry.metrics}
                operators={registry.operators}
                rule={rule}
                onChange={(next) =>
                  setRules(rules.map((r, i) => (i === index ? next : r)))
                }
                idPrefix={`rule-${index}`}
              />
              {rules.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setRules(rules.filter((_, i) => i !== index))}
                  aria-label={`Remove rule ${index + 1}`}
                  className="pb-2 text-label uppercase text-text-secondary transition-colors hover:text-loss"
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setRules([...rules, emptyRule()])}
              className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
            >
              Add a rule
            </button>
            <button
              type="button"
              onClick={handleRun}
              disabled={running}
              className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {running ? "Running…" : "Run screen"}
            </button>
          </div>
        </>
      )}
    </section>
  );

  return (
    <main className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-section-heading text-text-primary">Screener</h1>
        <p className="text-body text-text-secondary">
          Filter the Nifty 100 on fundamentals. Results are end-of-day figures
          from the latest ingestion, not live prices.
        </p>
      </div>

      {presets.data && presets.data.length > 0 ? (
        <section aria-labelledby="presets-heading" className="flex flex-col gap-2">
          <h2 id="presets-heading" className="text-label uppercase text-text-secondary">
            Start from a preset
          </h2>
          <div className="flex flex-wrap gap-2">
            {presets.data.map((preset) => (
              // Loads the preset's rules into the builder rather than
              // running an opaque named thing. Seeing and editing what a
              // preset filters on is how someone learns what the rules
              // mean; a button that just produces a list asks to be
              // trusted instead.
              <button
                key={preset.slug}
                type="button"
                onClick={() => {
                  setRules(queryToRules(preset.query));
                  setLogic(preset.query.logic === "OR" ? "OR" : "AND");
                  setResult(null);
                  setError(null);
                }}
                title={preset.description}
                className="rounded border border-border px-3 py-1.5 text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {isMobile ? (
        <button
          type="button"
          onClick={() => setFilterSheetOpen(true)}
          className="flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2.5 text-body text-text-primary transition-colors hover:bg-elevated"
        >
          Filters{rules.length > 1 ? ` (${rules.length})` : ""}
        </button>
      ) : null}

      {isMobile ? (
        <BottomSheet
          open={filterSheetOpen}
          onClose={() => setFilterSheetOpen(false)}
          title="Filters"
        >
          {rulesSection}
        </BottomSheet>
      ) : (
        rulesSection
      )}

      {result ? (
        <section aria-labelledby="results-heading" className="flex flex-col gap-4">
          <StaleDataBanner refreshedAt={result.snapshot_refreshed_at} />
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2
              id="results-heading"
              className="font-display text-card-heading text-text-primary"
            >
              {result.total_matched} match{result.total_matched === 1 ? "" : "es"}
            </h2>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => handleExport("csv")}
                className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
              >
                Export CSV
              </button>
              <button
                type="button"
                onClick={() => handleExport("xlsx")}
                className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
              >
                Export Excel
              </button>
              <button
                type="button"
                onClick={() => setShareFormOpen(true)}
                className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
              >
                Share
              </button>
            </div>
          </div>

          {shareFormOpen && !shareUrl ? (
            <form
              onSubmit={handleShareSubmit}
              className="flex flex-col gap-3 rounded-md border border-border bg-surface px-4 py-4"
            >
              <div className="flex flex-col gap-1.5">
                <label htmlFor="share-name" className="text-label uppercase text-text-secondary">
                  Name
                </label>
                <input
                  id="share-name"
                  value={shareName}
                  onChange={(e) => setShareName(e.target.value)}
                  required
                  maxLength={128}
                  className="rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="share-description"
                  className="text-label uppercase text-text-secondary"
                >
                  Description (optional)
                </label>
                <textarea
                  id="share-description"
                  value={shareDescription}
                  onChange={(e) => setShareDescription(e.target.value)}
                  maxLength={1000}
                  rows={2}
                  className="rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
                />
              </div>
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={makePublic}
                  disabled={sessionStatus !== "signed-in"}
                  onChange={(e) => setMakePublic(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-body text-text-secondary">
                  {sessionStatus === "signed-in" ? (
                    "Make this public on the discover feed."
                  ) : (
                    <>
                      Sign in to publish a screen to the discover feed — this
                      link will stay private.
                    </>
                  )}
                </span>
              </label>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={sharing || !shareName.trim()}
                  className="self-start rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  {sharing ? "Sharing…" : "Create link"}
                </button>
                <button
                  type="button"
                  onClick={() => setShareFormOpen(false)}
                  disabled={sharing}
                  className="rounded-md border border-border px-4 py-2 text-body text-text-secondary transition-colors hover:bg-elevated disabled:opacity-60"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {shareUrl ? (
            <p className="rounded-md border border-border bg-surface px-4 py-3 text-body text-text-primary">
              <span className="text-text-secondary">Shareable link: </span>
              <code className="break-all">{shareUrl}</code>
            </p>
          ) : null}

          {result.results.length === 0 ? (
            <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
              {result.empty_state_hint ? (
                <>
                  No Nifty 100 company matches those rules.{" "}
                  <strong className="text-text-primary">
                    {result.empty_state_hint.binding_display_name}
                  </strong>{" "}
                  is the most restrictive rule here
                  {result.empty_state_hint.suggested_value !== undefined ? (
                    <>
                      {" "}
                      — loosening it to around{" "}
                      <strong className="text-text-primary">
                        {result.empty_state_hint.suggested_value}
                      </strong>{" "}
                      would match {result.empty_state_hint.would_match} compan
                      {result.empty_state_hint.would_match === 1 ? "y" : "ies"}.
                    </>
                  ) : (
                    <>
                      {" "}
                      — removing it alone would match{" "}
                      {result.empty_state_hint.would_match} compan
                      {result.empty_state_hint.would_match === 1 ? "y" : "ies"}.
                    </>
                  )}
                </>
              ) : (
                <>
                  No Nifty 100 company matches those rules. Try loosening one
                  of them — this is a list of 100 companies, so narrow rules
                  often match none.
                </>
              )}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-table-cell">
                <caption className="sr-only">
                  Companies matching your rules, {result.returned} of{" "}
                  {result.total_matched} shown.
                </caption>
                <thead>
                  <tr className="border-b border-border text-left">
                    <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                      Company
                    </th>
                    {RESULT_COLUMNS.map((column) => (
                      <th
                        key={column.key}
                        scope="col"
                        // Pinned explicitly so the header's accessible
                        // name stays the plain column label rather than
                        // absorbing MetricLabel's info-button aria-label
                        // too -- see FinancialsTable.tsx's identical fix.
                        aria-label={column.label}
                        className="py-2 pr-4 text-right text-label uppercase text-text-secondary"
                      >
                        <span className="inline-flex justify-end">
                          <MetricLabel metric={column.key} label={column.label} />
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((company) => (
                    <tr
                      key={String(company.symbol)}
                      className="border-b border-border/40 last:border-b-0"
                    >
                      <th scope="row" className="py-3 pr-4 text-left font-normal">
                        <Link
                          href={`/company/${String(company.symbol)}`}
                          className="text-body text-text-primary underline decoration-border underline-offset-4 hover:decoration-accent"
                        >
                          {String(company.name ?? company.symbol)}
                        </Link>
                      </th>
                      {RESULT_COLUMNS.map((column) => {
                        const value = company[column.key];
                        return (
                          <td
                            key={column.key}
                            className={[
                              "py-3 pr-4 text-right tabular-nums",
                              value === null || value === undefined
                                ? "text-text-secondary"
                                : "text-text-primary",
                            ].join(" ")}
                          >
                            {typeof value === "number" ? column.format(value) : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      <Disclaimer />
    </main>
  );
}
