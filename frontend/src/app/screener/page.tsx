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
import { useCallback, useEffect, useState } from "react";

import { Disclaimer } from "@/components/Disclaimer";
import { MetricLabel } from "@/components/MetricLabel";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { trackScreenRun, trackScreenExport, trackScreenShare } from "@/lib/analytics";
import { formatIndianCurrencyScaled, formatRatio } from "@/lib/format";
import {
  exportScreen,
  fetchScreenerMetrics,
  fetchScreenerPresets,
  fetchSharedScreen,
  runScreen,
  shareScreen,
} from "@/lib/session";
import type { ScreenerRunResult } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";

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

export default function ScreenerPage() {
  const loadMetrics = useCallback(() => fetchScreenerMetrics(), []);
  const loadPresets = useCallback(() => fetchScreenerPresets(), []);
  const metrics = useAsyncResource(loadMetrics);
  const presets = useAsyncResource(loadPresets);

  const [logic, setLogic] = useState<"AND" | "OR">("AND");
  const [rules, setRules] = useState<Rule[]>([emptyRule()]);
  const [result, setResult] = useState<ScreenerRunResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(null);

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

  async function handleShare() {
    if (!ranQuery) return;
    try {
      const shared = await shareScreen({
        name: "Shared screen",
        type: "fundamental",
        query: ranQuery,
      });
      setShareUrl(`${window.location.origin}/screener?share=${shared.share_slug}`);
      trackScreenShare();
    } catch {
      setError("A share link couldn't be created.");
    }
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

      <section aria-labelledby="rules-heading" className="flex flex-col gap-4">
        <h2 id="rules-heading" className="font-display text-card-heading text-text-primary">
          Your rules
        </h2>

        {error ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {error}
          </p>
        ) : null}

        {metrics.loading ? (
          <p className="text-body text-text-secondary">Loading metrics…</p>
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

      {result ? (
        <section aria-labelledby="results-heading" className="flex flex-col gap-4">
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
                onClick={handleShare}
                className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary"
              >
                Share
              </button>
            </div>
          </div>

          {shareUrl ? (
            <p className="rounded-md border border-border bg-surface px-4 py-3 text-body text-text-primary">
              <span className="text-text-secondary">Shareable link: </span>
              <code className="break-all">{shareUrl}</code>
            </p>
          ) : null}

          {result.results.length === 0 ? (
            <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
              No Nifty 100 company matches those rules. Try loosening one of
              them — this is a list of 100 companies, so narrow rules often
              match none.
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
