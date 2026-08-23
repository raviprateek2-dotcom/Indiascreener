"use client";

/**
 * The fundamental screener — BUILD_PLAN.md Prompt 4 + V2 Upgrade Phase 2.
 *
 * Upgrades:
 * - Sortable columns with ascending/descending toggles
 * - Cursor & offset pagination with configurable page size (25, 50, 100, All/250)
 * - Wider max-w-7xl data canvas
 * - Uses shared Button component
 */

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";

import { BottomSheet } from "@/components/BottomSheet";
import { Button } from "@/components/Button";
import { Disclaimer } from "@/components/Disclaimer";
import { FactorBubbleMatrix, type BubblePoint } from "@/components/FactorBubbleMatrix";
import { MetricLabel } from "@/components/MetricLabel";
import { RuleBuilder, ruleToCondition, type Rule } from "@/components/RuleBuilder";
import { useSession } from "@/components/SessionProvider";
import { SkeletonLines } from "@/components/Skeleton";
import { StaleDataBanner } from "@/components/StaleDataBanner";
import ProGate from "@/components/ProGate";
import { TechnicalScannersPanel } from "@/components/TechnicalScannersPanel";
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

const ALL_AVAILABLE_COLUMNS = [
  { key: "market_cap", label: "Mkt cap", format: formatIndianCurrencyScaled },
  { key: "close", label: "Price", format: (v: number) => formatRatio(v, 2) },
  { key: "pe", label: "P/E", format: (v: number) => formatRatio(v, 1) },
  { key: "roe", label: "ROE", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "debt_to_equity", label: "D/E", format: (v: number) => formatRatio(v, 2) },
  { key: "roce", label: "ROCE", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "sales_growth_3y", label: "3Y Sales Gr", format: (v: number) => `${formatRatio(v, 1)}%` },
  { key: "profit_growth_3y", label: "3Y Profit Gr", format: (v: number) => `${formatRatio(v, 1)}%` },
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
  const { status: sessionStatus } = useSession();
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

  // Sorting & Pagination state
  const [sortBy, setSortBy] = useState<string | null>("market_cap");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  // Dynamic Column Selector State
  const [selectedColumnKeys, setSelectedColumnKeys] = useState<string[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem("indiscreener_screener_cols");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch {}
    }
    return DEFAULT_COLUMN_KEYS;
  });
  const [columnPickerOpen, setColumnPickerOpen] = useState(false);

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
    <main id="main-content" className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-10 lg:px-8 lg:py-14">
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-section-heading text-text-primary">Screener</h1>
        <p className="text-body text-text-secondary">
          Filter and scan 1,000 Indian listed companies across fundamental accounting metrics and quantitative technical indicators.
        </p>
      </div>

      {/* Top-Level Mode Tab Switcher */}
      <div className="flex items-center gap-2 border-b border-border/80 pb-2" role="tablist" aria-label="Screener Mode">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "fundamental"}
          onClick={() => setActiveTab("fundamental")}
          className={`px-4 py-2 rounded-lg text-xs font-bold transition-all border ${
            activeTab === "fundamental"
              ? "bg-accent text-white border-accent shadow-sm"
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
              ? "bg-accent text-white border-accent shadow-sm"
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
          {presets.data && presets.data.length > 0 ? (
        <section aria-labelledby="presets-heading" className="flex flex-col gap-2">
          <h2 id="presets-heading" className="text-label uppercase text-text-secondary">
            Start from a preset
          </h2>
          <div className="flex flex-wrap gap-2">
            {presets.data.map((preset) => (
              <button
                key={preset.slug}
                type="button"
                onClick={() => {
                  setRules(queryToRules(preset.query));
                  setLogic(preset.query.logic === "OR" ? "OR" : "AND");
                  setResult(null);
                  setError(null);
                  setPage(1);
                }}
                title={preset.description}
                className="rounded border border-border px-3 py-1.5 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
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
                  Showing {startRow}–{endRow}
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              {/* View Switcher: Table vs 2D Bubble Matrix */}
              <div className="flex items-center rounded-lg border border-border bg-elevated/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition-all press-scale ${
                    viewMode === "table"
                      ? "bg-accent text-accent-contrast shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  📊 Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("bubble")}
                  className={`px-3 py-1 text-xs rounded-md font-medium transition-all press-scale ${
                    viewMode === "bubble"
                      ? "bg-accent text-accent-contrast shadow-sm"
                      : "text-text-secondary hover:text-text-primary"
                  }`}
                >
                  🎯 2D Bubble Matrix
                </button>
              </div>

              {/* Page size picker */}
              {viewMode === "table" && (
                <div className="flex items-center gap-1.5 text-label text-text-secondary">
                  <span>Per page:</span>
                  {[25, 50, 100, 250, 500].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => handlePageSizeChange(size)}
                      className={[
                        "px-2 py-0.5 rounded text-label transition-colors press-scale",
                        pageSize === size
                          ? "bg-elevated text-text-primary border border-border font-medium"
                          : "text-text-secondary hover:text-text-primary",
                      ].join(" ")}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-2 relative">
                {/* Columns dropdown toggle */}
                <button
                  type="button"
                  onClick={() => setColumnPickerOpen((v) => !v)}
                  className={`rounded border border-border px-2.5 py-1 text-label uppercase transition-colors press-scale flex items-center gap-1.5 ${
                    columnPickerOpen ? "bg-accent text-white border-accent" : "text-text-secondary hover:text-text-primary hover:bg-surface"
                  }`}
                >
                  <span>Columns ({activeColumns.length})</span>
                  <span className="text-[10px]">▾</span>
                </button>

                {/* Columns Picker Popover */}
                {columnPickerOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-56 rounded-xl border border-border bg-surface p-3 shadow-xl flex flex-col gap-2">
                    <div className="flex items-center justify-between border-b border-border/60 pb-2">
                      <span className="text-xs font-bold text-text-primary">Customize Columns</span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedColumnKeys(DEFAULT_COLUMN_KEYS);
                          try {
                            localStorage.removeItem("indiscreener_screener_cols");
                          } catch {}
                        }}
                        className="text-[10px] text-accent hover:underline"
                      >
                        Reset
                      </button>
                    </div>
                    <div className="flex flex-col gap-1.5 max-h-56 overflow-y-auto no-scrollbar py-1">
                      {ALL_AVAILABLE_COLUMNS.map((col) => {
                        const isChecked = selectedColumnKeys.includes(col.key);
                        return (
                          <label
                            key={col.key}
                            className="flex items-center gap-2 text-xs text-text-primary cursor-pointer hover:bg-surface-muted/60 p-1.5 rounded transition-colors"
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleColumn(col.key)}
                              className="rounded border-border accent-accent h-3.5 w-3.5"
                            />
                            <span>{col.label}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => handleExport("csv")}
                  className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
                >
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => handleExport("xlsx")}
                  className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
                >
                  Export Excel
                </button>
                <button
                  type="button"
                  onClick={() => setShareFormOpen(true)}
                  className="rounded border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:bg-surface press-scale"
                >
                  Share
                </button>
              </div>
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
                      Sign in to publish a screen to the discover feed — this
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

          {result.results.length === 0 ? (
            <p className="rounded-md border border-border bg-surface px-4 py-6 text-body text-text-secondary">
              {result.empty_state_hint ? (
                <>
                  No company matches those rules.{" "}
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
                  No company matches those rules. Try loosening one
                  of them — this is a list of 1,000 companies, so narrow rules
                  often match none.
                </>
              )}
            </p>
          ) : viewMode === "bubble" ? (
            <FactorBubbleMatrix data={bubbleData} />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-border bg-surface">
              <table className="w-full border-collapse text-table-cell">
                <caption className="sr-only">
                  Companies matching your rules, {result.returned} of{" "}
                  {result.total_matched} shown.
                </caption>
                <thead>
                  <tr className="border-b border-border text-left bg-base/50">
                    <th scope="col" className="py-3 px-4 text-label uppercase text-text-secondary">
                      Company
                    </th>
                    {activeColumns.map((column) => {
                      const isSorted = sortBy === column.key;
                      return (
                        <th
                          key={column.key}
                          scope="col"
                          aria-label={column.label}
                          aria-sort={isSorted ? (sortDir === "asc" ? "ascending" : "descending") : undefined}
                          className="py-3 px-4 text-right text-label uppercase text-text-secondary select-none"
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <MetricLabel metric={column.key} label={column.label} />
                            <button
                              type="button"
                              onClick={() => handleSort(column.key)}
                              aria-label={`Sort by ${column.label}`}
                              title={`Sort by ${column.label}`}
                              className="inline-flex items-center justify-center p-0.5 rounded hover:bg-elevated hover:text-text-primary transition-colors cursor-pointer text-xs press-scale"
                            >
                              {isSorted ? (
                                <span className="text-accent">{sortDir === "asc" ? "▲" : "▼"}</span>
                              ) : (
                                <span className="text-text-secondary/50 hover:text-text-secondary">⇅</span>
                              )}
                            </button>
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {result.results.map((company) => (
                    <tr
                      key={String(company.symbol)}
                      className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors"
                    >
                      <th scope="row" className="py-3.5 px-4 text-left font-normal">
                        <Link
                          href={`/stocks/${String(company.symbol)}`}
                          className="text-body text-text-primary font-medium underline decoration-border underline-offset-4 hover:decoration-accent hover:text-accent transition-colors"
                        >
                          {String(company.name ?? company.symbol)}
                        </Link>
                      </th>
                      {activeColumns.map((column) => {
                        const value = company[column.key];
                        return (
                          <td
                            key={column.key}
                            className={[
                              "py-3.5 px-4 text-right tabular-nums",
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

          {/* Pagination Controls */}
          {result && totalPages > 1 ? (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border pt-4">
              <span className="text-label text-text-secondary">
                Page {page} of {totalPages} ({result.total_matched} total matches)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || running}
                  onClick={() => handlePageChange(page - 1)}
                >
                  Previous
                </Button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum = i + 1;
                    if (totalPages > 5 && page > 3) {
                      pageNum = page - 3 + i + 1;
                      if (pageNum > totalPages) {
                        pageNum = totalPages - 4 + i;
                      }
                    }
                    return (
                      <button
                        key={pageNum}
                        type="button"
                        onClick={() => handlePageChange(pageNum)}
                        disabled={running}
                        className={[
                          "h-8 w-8 rounded text-label font-medium transition-all press-scale",
                          page === pageNum
                            ? "bg-accent text-[color:theme(colors.base)]"
                            : "border border-border text-text-secondary hover:text-text-primary hover:bg-surface",
                        ].join(" ")}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || running}
                  onClick={() => handlePageChange(page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}
      </>
      )}

      <Disclaimer />
    </main>
  );
}
