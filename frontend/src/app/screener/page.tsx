"use client";

/**
 * The fundamental screener — BUILD_PLAN.md Prompt 4 + V2 Upgrade Phase 2.
 *
 * Orchestrator: state management, query execution, and layout.
 * Visual sub-components extracted to components/screener/.
 */

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Disclaimer } from "@/components/Disclaimer";
import { PageHeader } from "@/components/PageHeader";
import type { BubblePoint } from "@/components/FactorBubbleMatrix";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import ProGate from "@/components/ProGate";
import { TechnicalScannersPanel } from "@/components/TechnicalScannersPanel";
import { ScreenerPresets } from "@/components/screener/ScreenerPresets";
import { ScreenerResults } from "@/components/screener/ScreenerResults";
import { ScreenerToolbar } from "@/components/screener/ScreenerToolbar";
import { ScreenerUniverseStats } from "@/components/ScreenerUniverseStats";
import { GuestSavePromptModal, useGuestSavePrompt } from "@/components/GuestSavePromptModal";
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
import { saveGuestScreenerRules, loadGuestScreenerRules } from "@/lib/guestSandbox";
import type { ScreenerRunResult } from "@/lib/types";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { useIsMobile } from "@/lib/useIsMobile";


const ALL_AVAILABLE_COLUMNS = [
  { key: "market_cap", label: "Mkt cap", format: formatIndianCurrencyScaled },
  { key: "close", label: "Price", format: (v: number) => formatRatio(v, 2) },
  { key: "pe", label: "P/E", format: (v: number) => formatRatio(v, 1) },
  { key: "ptb", label: "P/B", format: (v: number) => formatRatio(v, 2) },
  { key: "roe", label: "ROE", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "roce", label: "ROCE", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "debt_to_equity", label: "D/E", format: (v: number) => formatRatio(v, 2) },
  { key: "dividend_yield", label: "Div Yield", format: (v: number) => `${formatRatio(v, 2)}%` },
  { key: "sales_growth_3y", label: "3Y Sales Gr", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "profit_growth_3y", label: "3Y Profit Gr", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "promoter_holding", label: "Promoter %", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "pledged_pct", label: "Pledged %", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "target_upside_pct", label: "Target Upside", format: (v: number) => `${v > 0 ? "+" : ""}${formatRatio(v, 1)}%` },
  { key: "fii_pct", label: "FII %", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "dii_pct", label: "DII %", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "rsi_14", label: "RSI (14)", format: (v: number) => formatRatio(v, 1) },
] as const;

const DEFAULT_COLUMN_KEYS = ["market_cap", "close", "pe", "roe", "debt_to_equity"];

function emptyRule(): Rule {
  return { metric: "pe", operator: "lt", value: "", value2: "" };
}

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

function toGroupShape(query: Record<string, unknown>): Record<string, unknown> {
  if (query.type === "condition") {
    return { type: "group", logic: "AND", conditions: [query] };
  }
  return query;
}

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
  const { status: sessionStatus, refresh: refreshSession } = useSession();
  const [activeTab, setActiveTab] = useState<"fundamental" | "technical">("fundamental");
  const loadMetrics = useCallback(() => fetchScreenerMetrics(), []);
  const loadPresets = useCallback(() => fetchScreenerPresets(), []);
  const metrics = useAsyncResource(loadMetrics);
  const presets = useAsyncResource(loadPresets);

  const [logic, setLogic] = useState<"AND" | "OR">("AND");
  const [rules, setRules] = useState<Rule[]>([emptyRule()]);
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

  // Guest sandbox prompt hook
  const guestPrompt = useGuestSavePrompt();

  const [sortBy, setSortBy] = useState<string | null>("market_cap");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Initialized to the SSR-safe default, not read from localStorage here --
  // a useState initializer runs on both the server render (where `window`
  // is undefined, so it'd always return the default) and the client's
  // hydration render (where it would read the real, possibly different,
  // saved value). For any returning visitor with saved preferences those
  // two renders would disagree, which is a real hydration mismatch, not
  // just a lint nag. Applied instead in a useEffect below, after mount.
  const [selectedColumnKeys, setSelectedColumnKeys] = useState<string[]>(DEFAULT_COLUMN_KEYS);
  const [columnPickerOpen, setColumnPickerOpen] = useState(false);
  const [density, setDensity] = useState<"compact" | "comfortable">("comfortable");

  useEffect(() => {
    try {
      const savedCols = localStorage.getItem("indiscreener_screener_cols");
      if (savedCols) {
        const parsed = JSON.parse(savedCols);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time hydration of a localStorage-derived value post-mount, not a render-driven cascade (see the comment on the initializer above)
          setSelectedColumnKeys(parsed);
        }
      }
    } catch {}
    try {
      const savedDensity = localStorage.getItem("indiscreener_screener_density");
      if (savedDensity === "compact" || savedDensity === "comfortable") {
        setDensity(savedDensity);
      }
    } catch {}
    // Restore guest screener rules (for unauthenticated visitors returning mid-session)
    try {
      const guestState = loadGuestScreenerRules();
      if (guestState && guestState.rules.length > 0) {
        setRules(guestState.rules);
        setLogic(guestState.logic);
      }
    } catch {}
  }, []);


  const handleDensityChange = (d: "compact" | "comfortable") => {
    setDensity(d);
    try {
      localStorage.setItem("indiscreener_screener_density", d);
    } catch {}
  };

  const [viewMode, setViewMode] = useState<"table" | "bubble">("table");

  const bubbleData: BubblePoint[] = useMemo(() => {
    if (!result || !result.results) return [];
    return result.results.map((row) => ({
      symbol: String(row.symbol ?? ""),
      name: String(row.name ?? row.symbol ?? ""),
      pe: typeof row.pe === "number" ? row.pe : null,
      roce: typeof row.roce === "number" ? row.roce : null,
      marketCap: typeof row.market_cap === "number" ? row.market_cap : null,
      price: typeof row.close === "number" ? row.close : null,
      debtToEquity: typeof row.debt_to_equity === "number" ? row.debt_to_equity : null,
    }));
  }, [result]);

  const activeColumns = ALL_AVAILABLE_COLUMNS.filter((c) => selectedColumnKeys.includes(c.key));

  const toggleColumn = (key: string) => {
    setSelectedColumnKeys((prev) => {
      const next = prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key];
      if (next.length === 0) return prev;
      try {
        localStorage.setItem("indiscreener_screener_cols", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const [mode, setMode] = useState<"visual" | "text">("visual");
  const [dslText, setDslText] = useState("");
  const [dslError, setDslError] = useState<string | null>(null);

  const registry = metrics.data;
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

  async function executeScreenQuery(
    targetQuery: object,
    targetSortBy = sortBy,
    targetSortDir = sortDir,
    targetPage = page,
    targetPageSize = pageSize,
  ) {
    setError(null);
    setRunning(true);
    setShareUrl(null);
    try {
      const res = await runScreen({
        query: targetQuery,
        sort_by: targetSortBy,
        sort_dir: targetSortDir,
        limit: targetPageSize,
        offset: (targetPage - 1) * targetPageSize,
      });
      setResult(res);
      setRanQuery(targetQuery);
      trackScreenRun({ type: "fundamental", ruleCount: rules.length });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "The screen couldn't be run.");
    }
    setRunning(false);
  }

  async function handleRun() {
    setPage(1);
    if (mode === "text") {
      await handleRunDsl(1);
      return;
    }
    const built = buildQuery();
    if ("error" in built) {
      setError(built.error);
      return;
    }
    await executeScreenQuery(built.query, sortBy, sortDir, 1, pageSize);
  }

  async function handleRunDsl(targetPage = 1) {
    setDslError(null);
    let query: Record<string, unknown>;
    try {
      query = (await parseDsl(dslText)).query;
    } catch (caught) {
      setDslError(caught instanceof Error ? caught.message : "That query couldn't be parsed.");
      return;
    }
    await executeScreenQuery(query, sortBy, sortDir, targetPage, pageSize);
  }

  const handleSort = (columnKey: string) => {
    let nextDir: "asc" | "desc" = "desc";
    if (sortBy === columnKey) {
      nextDir = sortDir === "asc" ? "desc" : "asc";
    } else if (columnKey === "pe" || columnKey === "debt_to_equity") {
      nextDir = "asc";
    }
    setSortBy(columnKey);
    setSortDir(nextDir);
    setPage(1);

    if (ranQuery) {
      void executeScreenQuery(ranQuery, columnKey, nextDir, 1, pageSize);
    }
  };

  const handlePageChange = (newPage: number) => {
    setPage(newPage);
    if (ranQuery) {
      void executeScreenQuery(ranQuery, sortBy, sortDir, newPage, pageSize);
    }
  };

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize);
    setPage(1);
    if (ranQuery) {
      void executeScreenQuery(ranQuery, sortBy, sortDir, 1, newPageSize);
    }
  };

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

    // Guest intercept: save rules to localStorage and open auth modal
    if (sessionStatus === "signed-out") {
      saveGuestScreenerRules(rules, logic);
      setShareFormOpen(false);
      guestPrompt.open({
        type: "share",
        screenName: shareName.trim(),
        query: ranQuery,
      });
      return;
    }

    setSharing(true);
    try {
      const shared = await shareScreen({
        name: shareName.trim(),
        type: "fundamental",
        query: ranQuery,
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


  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("share");
    if (!slug) return;
    let cancelled = false;
    void fetchSharedScreen(slug)
      .then((shared) => {
        if (cancelled) return;
        setRanQuery(shared.query);
        setRules(queryToRules(shared.query));
        return runScreen({
          query: shared.query,
          sort_by: sortBy,
          sort_dir: sortDir,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run only on initial mount to load shared query
  }, []);

  // Deep-link a built-in preset via ?preset=<slug> (e.g. the footer's curated
  // screens). Mirrors the ?share= loader above but sources the query from the
  // real preset list, so the link can never drift from the preset definition.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("preset");
    if (!slug) return;
    let cancelled = false;
    void fetchScreenerPresets()
      .then((list) => {
        const preset = list.find((p) => p.slug === slug);
        if (cancelled) return;
        if (!preset) {
          setError("That preset couldn't be found.");
          return;
        }
        setRanQuery(preset.query);
        setRules(queryToRules(preset.query));
        return runScreen({
          query: preset.query,
          sort_by: sortBy,
          sort_dir: sortDir,
          limit: pageSize,
          offset: (page - 1) * pageSize,
        });
      })
      .then((ran) => {
        if (!cancelled && ran) setResult(ran);
      })
      .catch(() => {
        if (!cancelled) setError("That preset couldn't be loaded.");
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- run only on initial mount to load the preset query
  }, []);

  const rulesSection = (
    <section aria-labelledby="rules-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="rules-heading" className="font-display text-card-heading text-text-primary">
          Your rules
        </h2>
        <fieldset className="flex items-center gap-1 rounded-md border border-border p-1 bg-surface">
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
                "rounded px-3 py-1 text-label uppercase transition-colors press-scale",
                mode === option
                  ? "bg-accent text-[color:theme(colors.base)] font-medium"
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
        <ProGate feature="DSL queries">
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
              className="w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-body text-text-primary focus:border-accent focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-label text-text-secondary pr-1">Quick Add:</span>
              {[
                { label: "+ ROCE > 20%", formula: "ROCE > 20" },
                { label: "+ D/E < 0.5", formula: "Debt to Equity < 0.5" },
                { label: "+ P/E < 25", formula: "P/E < 25" },
                { label: "+ 3Y Sales Gr > 15%", formula: "Sales Growth 3Y > 15" },
                { label: "+ 3Y Profit Gr > 15%", formula: "Profit Growth 3Y > 15" },
                { label: "+ RSI < 40", formula: "RSI < 40" },
                { label: "+ Promoter > 50%", formula: "Promoter Holding > 50" },
              ].map((pill) => (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => {
                    setDslText((prev) => {
                      const trimmed = prev.trim();
                      return trimmed ? `${trimmed} AND ${pill.formula}` : pill.formula;
                    });
                  }}
                  className="rounded border border-border bg-surface px-2 py-1 text-xs text-text-secondary hover:border-accent hover:text-accent transition-colors press-scale"
                >
                  {pill.label}
                </button>
              ))}
            </div>
            <p className="text-label text-text-secondary">
              Metric names, comparisons (&gt;, &lt;, &gt;=, &lt;=, =, !=), AND/OR,
              &quot;between X and Y&quot;, and parentheses for grouping.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                onClick={handleRun}
                loading={running}
                disabled={!dslText.trim()}
              >
                {running ? "Running…" : "Run screen"}
              </Button>
            </div>
          </div>
        </ProGate>
      ) : metrics.loading ? (
        <SkeletonLines count={4} className="h-9 w-full" />
      ) : metrics.error || !registry ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          The metric list couldn&apos;t be loaded, so the screener can&apos;t run right now.
        </p>
      ) : (
        <>
          {rules.length > 1 ? (
            <fieldset className="flex items-center gap-4">
              <legend className="sr-only">Combine rules with</legend>
              {(["AND", "OR"] as const).map((option) => (
                <label
                  key={option}
                  className="flex items-center gap-2 text-body text-text-primary cursor-pointer select-none"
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
                  className="pb-2 text-label uppercase text-text-secondary transition-colors hover:text-loss press-scale"
                >
                  Remove
                </button>
              ) : null}
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            <Button
              variant="outline"
              onClick={() => setRules([...rules, emptyRule()])}
            >
              Add a rule
            </Button>
            <Button
              variant="primary"
              onClick={handleRun}
              loading={running}
            >
              {running ? "Running…" : "Run screen"}
            </Button>
          </div>
        </>
      )}
    </section>
  );

  const totalPages = result ? Math.ceil(result.total_matched / pageSize) : 1;
  const startRow = result ? (page - 1) * pageSize + 1 : 0;
  const endRow = result ? Math.min(page * pageSize, result.total_matched) : 0;

  return (
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-6 sm:gap-8 px-4 sm:px-6 lg:px-8 py-6 sm:py-10">
      <PageHeader
        title="Screener Studio"
        subtitle="Filter and scan 1,000 Indian listed companies across fundamental accounting metrics and quantitative technical indicators."
        breadcrumbs={[{ label: "Screener" }]}
      />

      <div className="flex items-center gap-2 border-b border-border/80 pb-2" role="tablist" aria-label="Screener Mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "fundamental"}
          onClick={() => setActiveTab("fundamental")}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all border ${
            activeTab === "fundamental"
              ? "bg-accent text-accent-contrast border-accent shadow-sm"
              : "bg-surface text-text-secondary border-border hover:border-text-secondary/40 hover:text-text-primary"
          }`}
        >
          Fundamental RuleBuilder
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "technical"}
          onClick={() => setActiveTab("technical")}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all border ${
            activeTab === "technical"
              ? "bg-accent text-accent-contrast border-accent shadow-sm"
              : "bg-surface text-text-secondary border-border hover:border-text-secondary/40 hover:text-text-primary"
          }`}
        >
          Technical Preset Scanners (14 Scanners)
        </button>
      </div>

      {activeTab === "technical" ? (
        <TechnicalScannersPanel />
      ) : (
        <>
          <ScreenerUniverseStats
            totalMatches={result?.total_matched}
            activeFilterCount={rules.length}
          />

          {presets.data && presets.data.length > 0 && (
            <ScreenerPresets
              presets={presets.data}
              onSelect={(newRules, newLogic) => {
                setRules(newRules);
                setLogic(newLogic);
                setResult(null);
                setError(null);
                setPage(1);
              }}
            />
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={() => setFilterSheetOpen(true)}
              className="flex items-center justify-center gap-2 rounded-md border border-border px-4 py-2.5 text-body text-text-primary transition-colors hover:bg-elevated press-scale"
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
                <div className="flex items-baseline gap-3">
                  <h2
                    id="results-heading"
                    className="font-display text-card-heading text-text-primary"
                  >
                    {result.total_matched} match{result.total_matched === 1 ? "" : "es"}
                  </h2>
                  {result.total_matched > 0 ? (
                    <span className="text-label text-text-secondary">
                      Showing {startRow}&ndash;{endRow}
                    </span>
                  ) : null}
                </div>

                <ScreenerToolbar
                  result={result}
                  viewMode={viewMode}
                  onViewModeChange={setViewMode}
                  density={density}
                  onDensityChange={handleDensityChange}
                  pageSize={pageSize}
                  onPageSizeChange={handlePageSizeChange}
                  allColumns={ALL_AVAILABLE_COLUMNS}
                  selectedColumnKeys={selectedColumnKeys}
                  activeColumnCount={activeColumns.length}
                  columnPickerOpen={columnPickerOpen}
                  onColumnPickerToggle={() => setColumnPickerOpen((v) => !v)}
                  onToggleColumn={toggleColumn}
                  onResetColumns={() => {
                    setSelectedColumnKeys(DEFAULT_COLUMN_KEYS);
                    try {
                      localStorage.removeItem("indiscreener_screener_cols");
                    } catch {}
                  }}
                  onApplyPresetColumns={(keys) => {
                    setSelectedColumnKeys(keys);
                    try {
                      localStorage.setItem("indiscreener_screener_cols", JSON.stringify(keys));
                    } catch {}
                  }}
                  onExport={handleExport}
                  onShareOpen={() => setShareFormOpen(true)}
                  running={running}
                />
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
                  <label className="flex items-start gap-2 cursor-pointer">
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
                          Sign in to publish a screen to the discover feed &mdash; this
                          link will stay private.
                        </>
                      )}
                    </span>
                  </label>
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      variant="primary"
                      loading={sharing}
                      disabled={!shareName.trim()}
                    >
                      {sharing ? "Sharing…" : "Create link"}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setShareFormOpen(false)}
                      disabled={sharing}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : null}

              {shareUrl ? (
                <p className="rounded-md border border-border bg-surface px-4 py-3 text-body text-text-primary">
                  <span className="text-text-secondary">Shareable link: </span>
                  <code className="break-all font-mono text-accent">{shareUrl}</code>
                </p>
              ) : null}

              <ScreenerResults
                result={result}
                viewMode={viewMode}
                density={density}
                activeColumns={activeColumns}
                bubbleData={bubbleData}
                sortBy={sortBy}
                sortDir={sortDir}
                onSort={handleSort}
                page={page}
                totalPages={totalPages}
                startRow={startRow}
                endRow={endRow}
                onPageChange={handlePageChange}
                running={running}
              />
            </section>
          ) : null}
        </>
      )}

      <Disclaimer />

      {/* Guest Sandbox: save prompt modal — appears when an unauthenticated visitor tries to share/save */}
      <GuestSavePromptModal
        isOpen={guestPrompt.isOpen}
        onClose={guestPrompt.close}
        intent={guestPrompt.intent}
        onAuthSuccess={() => { void refreshSession(); }}
      />
    </main>
  );
}

