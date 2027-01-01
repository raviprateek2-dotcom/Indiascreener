"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from "@tanstack/react-table";
import { api } from "@/lib/api";
import { ResearchModelPicker } from "./ResearchModelPicker";
import { AskAiPanel } from "./AskAiPanel";
import askStyles from "./AskAiPanel.module.css";
import { buildCsv, formatSignedDelta } from "@/lib/format";
import { normalizeSearchQuery } from "@/lib/screenerHelpers";
import {
  isResearchQuestion,
  readResearchDraft,
  RESEARCH_PATH,
  writeResearchDraft,
} from "@/lib/research-entry";
import type { CardTheme, MotifKind } from "@/lib/visualThemes";

export function CardMotif({ kind }: { kind: MotifKind | string }) {
  return (
    <svg
      className="feature-card-motif"
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      aria-hidden="true"
    >
      {kind === "filter" && (
        <path d="M10 16h44L38 34v14l-12 6V34L10 16z" strokeLinejoin="round" />
      )}
      {kind === "shield" && (
        <path d="M32 8l20 8v14c0 13-8.5 22-20 26-11.5-4-20-13-20-26V16l20-8z" />
      )}
      {kind === "trend" && (
        <>
          <path
            d="M10 46l14-14 10 8 20-22"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M42 18h12v12" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
      {kind === "layers" && (
        <>
          <path d="M32 10l22 11-22 11-22-11 22-11z" />
          <path d="M10 33l22 11 22-11M10 44l22 11 22-11" />
        </>
      )}
      {kind === "pie" && (
        <>
          <circle cx="32" cy="32" r="20" />
          <path d="M32 12v20h20" />
        </>
      )}
      {kind === "table" && (
        <>
          <rect x="10" y="14" width="44" height="36" rx="4" />
          <path d="M10 26h44M26 26v24M40 26v24" />
        </>
      )}
      {kind === "bolt" && (
        <path d="M36 8L16 36h14l-4 20 22-28H34l2-20z" strokeLinejoin="round" />
      )}
      {kind === "grid" && (
        <>
          <rect x="12" y="12" width="16" height="16" rx="3" />
          <rect x="36" y="12" width="16" height="16" rx="3" />
          <rect x="12" y="36" width="16" height="16" rx="3" />
          <rect x="36" y="36" width="16" height="16" rx="3" />
        </>
      )}
      {kind === "vault" && (
        <>
          <rect x="12" y="14" width="40" height="36" rx="4" />
          <circle cx="32" cy="32" r="9" />
          <path d="M32 23v18M23 32h18" />
        </>
      )}
      {kind === "chip" && (
        <>
          <rect x="18" y="18" width="28" height="28" rx="4" />
          <path d="M26 10v8M38 10v8M26 46v8M38 46v8M10 26h8M10 38h8M46 26h8M46 38h8" />
        </>
      )}
      {kind === "pulse" && (
        <path
          d="M8 34h12l6-16 10 28 6-12h14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {kind === "signal" && (
        <>
          <circle cx="32" cy="44" r="4" fill="currentColor" />
          <path
            d="M20 34a17 17 0 0124 0M12 24a28 28 0 0140 0"
            strokeLinecap="round"
          />
        </>
      )}
    </svg>
  );
}

export function PageHeroBand({
  title,
  subtitle,
  pills = [],
  motif = "layers",
}: {
  title: string;
  subtitle: string;
  pills?: string[];
  motif?: MotifKind;
}) {
  return (
    <section className="page-hero-band">
      <CardMotif kind={motif} />
      <h1 className="serif-title">{title}</h1>
      <p>{subtitle}</p>
      {pills.length > 0 && (
        <div className="page-hero-pills">
          {pills.map((p) => (
            <span key={p} className="page-hero-pill">
              {p}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}

export function Card({
  children,
  surface = false,
  className = "",
  id,
  theme,
  motif,
  style,
}: {
  children: React.ReactNode;
  surface?: boolean;
  className?: string;
  id?: string;
  theme?: CardTheme;
  motif?: MotifKind;
  style?: React.CSSProperties;
}) {
  return (
    <div
      id={id}
      style={style}
      className={`card ${surface ? "card-surface" : ""} ${theme ? `feature-card ${theme}` : ""} ${className}`}
    >
      {motif && <CardMotif kind={motif} />}
      {children}
    </div>
  );
}

export function Tag({
  children,
  tone,
  title,
}: {
  children: React.ReactNode;
  tone?: string;
  title?: string;
}) {
  const toneClass = tone ? `tag-${tone}` : "";
  return (
    <span className={`tag ${toneClass}`} title={title}>
      {children}
    </span>
  );
}

export function MetricHelpTip({ text }: { text: string }) {
  return (
    <span
      className="metric-help-tip"
      tabIndex={0}
      role="note"
      aria-label={text}
      title={text}
    >
      ?<span className="metric-help-popover">{text}</span>
    </span>
  );
}

export function FreshnessBadge({
  status,
  asOf,
}: {
  status: string;
  asOf: string;
}) {
  const norm = status.toUpperCase();
  const cls =
    norm === "FRESH"
      ? "pill-fresh"
      : norm === "DELAYED"
        ? "pill-delayed"
        : "pill-stale";
  const icon = norm === "FRESH" ? "●" : norm === "DELAYED" ? "▲" : "▼";
  return (
    <Link
      href="/status"
      className={`pill ${cls}`}
      title="Inspect pipeline freshness"
    >
      <span>{icon}</span>
      <span>EOD, as of {asOf}</span>
    </Link>
  );
}

export function MetricTile({
  label,
  value,
  delta,
  source,
  asOf,
}: {
  label: string;
  value: string;
  delta?: number | null;
  source: string;
  asOf: string;
}) {
  const d = delta !== undefined ? formatSignedDelta(delta) : null;
  return (
    <div
      className="card card-surface metric-tile metric-tile-sheen"
      style={{ padding: 14 }}
    >
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
        {label}
      </div>
      <div
        className="mono"
        style={{
          fontSize: 20,
          fontWeight: 700,
          display: "flex",
          gap: 8,
          alignItems: "baseline",
        }}
      >
        <span>{value}</span>
        {d && d.text !== "—" && (
          <span
            className={
              d.tone === "pos" ? "val-pos" : d.tone === "neg" ? "val-neg" : ""
            }
            style={{ fontSize: 12 }}
          >
            {d.text}
          </span>
        )}
      </div>
      <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
        Source: {source} · As of {asOf}
      </div>
    </div>
  );
}

export function Banner({
  tone = "info",
  children,
}: {
  tone?: "info" | "warn" | "error";
  children: React.ReactNode;
}) {
  const cls =
    tone === "warn" ? "banner-warn" : tone === "error" ? "banner-error" : "";
  return <div className={`banner ${cls}`}>{children}</div>;
}

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="empty-state">
      <h4 style={{ margin: "0 0 6px", fontSize: 16 }}>{title}</h4>
      <p style={{ margin: "0 0 12px", color: "var(--muted)" }}>{message}</p>
      {action}
    </div>
  );
}

export function ErrorState({
  title = "Unable to load data",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="error-state" role="alert">
      <h4 style={{ margin: "0 0 6px", fontSize: 16 }}>{title}</h4>
      <p style={{ margin: "0 0 12px", color: "var(--muted)" }}>{message}</p>
      {onRetry && (
        <button type="button" className="btn" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}

export function Skeleton({ height = 24 }: { height?: number }) {
  return <div className="skeleton" style={{ height }} aria-hidden="true" />;
}

export function Sparkline({
  points,
  color = "#0072B2",
}: {
  points: number[];
  color?: string;
}) {
  if (points.length < 2)
    return <span style={{ color: "var(--muted)" }}>—</span>;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const coords = points
    .map((v, idx) => {
      const x = Math.round((idx / (points.length - 1)) * 68) + 2;
      const y = 18 - Math.round(((v - min) / span) * 14);
      return `${x},${y}`;
    })
    .join(" ");
  return (
    <svg width="72" height="22" aria-label="Trend sparkline">
      <polyline fill="none" stroke={color} strokeWidth="2" points={coords} />
    </svg>
  );
}

export function ChartFrame({
  title,
  takeaway,
  source,
  asOf,
  csvFilename,
  headers,
  rows,
  children,
}: {
  title: string;
  takeaway: string;
  source: string;
  asOf: string;
  csvFilename: string;
  headers: string[];
  rows: Array<Array<string | number | null | undefined>>;
  children: React.ReactNode;
}) {
  const [showTable, setShowTable] = useState(false);

  const handleCsv = () => {
    const csv = buildCsv(headers, rows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = csvFilename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="card">
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 12,
          flexWrap: "wrap",
          marginBottom: 12,
        }}
      >
        <div>
          <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
          <p
            style={{
              margin: "4px 0 0",
              fontSize: 13,
              color: "var(--text-secondary)",
            }}
          >
            {takeaway}
          </p>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
          }}
        >
          <span style={{ fontSize: 11, color: "var(--muted)" }}>
            Source: {source} · As of {asOf}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowTable((v) => !v)}
          >
            {showTable ? "View Chart" : "View Data"}
          </button>
          <button type="button" className="btn btn-sm" onClick={handleCsv}>
            CSV
          </button>
        </div>
      </div>

      {showTable && (
        <div
          className="table-scroll"
          style={{ maxHeight: 340 }}
          tabIndex={0}
          role="region"
          aria-label={`${title} data table`}
        >
          <table className="data-table">
            <thead>
              <tr>
                {headers.map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 250).map((r, i) => (
                <tr key={i}>
                  {r.map((cell, ci) => (
                    <td key={ci} className="mono">
                      {cell ?? "—"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 250 && (
            <div
              style={{
                padding: "6px 10px",
                fontSize: 11,
                color: "var(--muted)",
              }}
            >
              Showing latest 250 of {rows.length} rows. Click CSV to download
              all.
            </div>
          )}
        </div>
      )}
      <div style={{ display: showTable ? "none" : "block" }}>{children}</div>
    </div>
  );
}

export function DataTable<T>({
  data,
  columns,
  caption,
}: {
  data: T[];
  columns: ColumnDef<T, any>[];
  caption?: string;
}) {
  const [compact, setCompact] = useState(false);
  const [transposed, setTransposed] = useState(false);
  const [copied, setCopied] = useState(false);
  const table = useReactTable({
    data,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const headerLabels =
    table
      .getHeaderGroups()[0]
      ?.headers.map((h) => String(h.column.columnDef.header ?? h.id)) || [];
  const rowModels = table.getRowModel().rows;

  const copyTsv = () => {
    const lines = [
      headerLabels.join("\t"),
      ...rowModels.map((r) =>
        r
          .getVisibleCells()
          .map((c) => {
            const v = c.getValue();
            return v === null || v === undefined ? "—" : String(v);
          })
          .join("\t"),
      ),
    ];
    navigator.clipboard?.writeText(lines.join("\n")).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 6,
          marginBottom: 8,
          flexWrap: "wrap",
        }}
      >
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setCompact((v) => !v)}
        >
          {compact ? "Comfortable" : "Compact"}
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => setTransposed((v) => !v)}
        >
          {transposed ? "Standard View" : "Transpose"}
        </button>
        <button type="button" className="btn btn-sm" onClick={copyTsv}>
          {copied ? "Copied TSV ✓" : "Copy TSV"}
        </button>
        <Link href="/glossary" className="btn btn-sm">
          Metric Glossary
        </Link>
      </div>
      <div
        className="table-scroll"
        tabIndex={0}
        role="region"
        aria-label={caption || "Data table"}
      >
        {!transposed ? (
          <table
            className={`data-table ${compact ? "data-table-compact" : ""}`}
          >
            {caption && <caption className="sr-only">{caption}</caption>}
            <thead>
              {table.getHeaderGroups().map((hg) => (
                <tr key={hg.id}>
                  {hg.headers.map((header) => (
                    <th key={header.id} scope="col">
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext(),
                          )}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {rowModels.map((row) => (
                <tr key={row.id}>
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id}>
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <table
            className={`data-table ${compact ? "data-table-compact" : ""}`}
          >
            {caption && (
              <caption className="sr-only">{caption} (Transposed)</caption>
            )}
            <thead>
              <tr>
                <th scope="col">Metric</th>
                {rowModels.map((r, idx) => (
                  <th key={r.id} scope="col">
                    {String(
                      r.getVisibleCells()[0]?.getValue() ?? `Row ${idx + 1}`,
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {headerLabels.map((label, colIdx) => (
                <tr key={label}>
                  <th
                    scope="row"
                    style={{ textAlign: "left", fontWeight: 600 }}
                  >
                    {label}
                  </th>
                  {rowModels.map((r) => {
                    const cell = r.getVisibleCells()[colIdx];
                    return (
                      <td key={`${r.id}-${colIdx}`}>
                        {cell
                          ? flexRender(
                              cell.column.columnDef.cell,
                              cell.getContext(),
                            )
                          : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export type RecentCompanyEntry = {
  symbol: string;
  name: string;
  current_price?: number | string | null;
  pinned?: boolean;
};

const RECENT_COMPANIES_KEY = "indiscreener_recent_companies";

const QUICK_SECTORS = [
  "IT Services",
  "Banking",
  "Pharmaceuticals",
  "Automobiles",
  "FMCG",
  "Oil & Gas",
  "Capital Goods",
  "Metals",
];

const QUICK_SCREENS = [
  { label: "High-ROCE Compounders", href: "/screens/1" },
  { label: "Formula Screener", href: "/screens" },
  { label: "Equities Directory", href: "/companies" },
];

export function getRecentCompanies(): RecentCompanyEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_COMPANIES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed
      .slice(0, 6)
      .sort((a, b) => Number(Boolean(b?.pinned)) - Number(Boolean(a?.pinned)));
  } catch {
    return [];
  }
}

export function recordRecentCompany(company: RecentCompanyEntry): void {
  if (typeof window === "undefined" || !company.symbol) return;
  try {
    const symbol = company.symbol.toUpperCase();
    const existing = getRecentCompanies().find((c) => c.symbol === symbol);
    const entry: RecentCompanyEntry = {
      symbol,
      name: company.name || symbol,
      current_price: company.current_price ?? null,
      pinned: existing?.pinned ?? company.pinned ?? false,
    };
    const rest = getRecentCompanies().filter((c) => c.symbol !== symbol);
    const next = [entry, ...rest]
      .slice(0, 6)
      .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
    window.localStorage.setItem(RECENT_COMPANIES_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function togglePinRecentCompany(symbol: string): RecentCompanyEntry[] {
  if (typeof window === "undefined") return [];
  const upper = symbol.toUpperCase();
  const next = getRecentCompanies()
    .map((c) => (c.symbol === upper ? { ...c, pinned: !c.pinned } : c))
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)));
  try {
    window.localStorage.setItem(RECENT_COMPANIES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearRecentCompanies(): RecentCompanyEntry[] {
  if (typeof window === "undefined") return [];
  const pinnedOnly = getRecentCompanies().filter((c) => c.pinned);
  try {
    window.localStorage.setItem(
      RECENT_COMPANIES_KEY,
      JSON.stringify(pinnedOnly),
    );
  } catch {
    // ignore
  }
  return pinnedOnly;
}

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="search-mark">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

type DropdownAction =
  | {
      kind: "company";
      symbol: string;
      name: string;
      price?: number | string | null;
      group: "match" | "recent";
      pinned?: boolean;
    }
  | { kind: "link"; label: string; sub: string; href: string };

export function SearchBox({
  placeholder = "Search company or ticker (Ctrl+K)...",
  autoFocus = false,
  researchEntry = false,
  onNavigate,
}: {
  placeholder?: string;
  autoFocus?: boolean;
  researchEntry?: boolean;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const suggestionsId = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<
    Array<{
      symbol: string;
      name: string;
      current_price?: number | string | null;
    }>
  >([]);
  const [recent, setRecent] = useState<RecentCompanyEntry[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [barMode, setBarMode] = useState<"search" | "ask">("search");
  const [askDraft, setAskDraft] = useState("");

  useEffect(() => {
    if (!researchEntry) setAskDraft(readResearchDraft());
  }, [researchEntry]);

  const handleAskDraftChange = (value: string) => {
    setAskDraft(value);
    writeResearchDraft(value);
  };

  const switchToAsk = () => {
    handleAskDraftChange(askDraft.trim() ? askDraft : query);
    setOpen(false);
    setBarMode("ask");
  };

  const openResearchWorkspace = () => {
    const question = query.trim();
    if (question) writeResearchDraft(question);
    setOpen(false);
    onNavigate?.();
    router.push(RESEARCH_PATH);
  };

  const switchToSearch = () => {
    setBarMode("search");
    setTimeout(() => inputRef.current?.focus(), 20);
  };

  useEffect(() => {
    setRecent(getRecentCompanies());
    if (autoFocus) {
      setTimeout(() => {
        inputRef.current?.focus();
        setOpen(true);
      }, 20);
    }
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [autoFocus]);

  useEffect(() => {
    if (barMode !== "search") return;
    const trimmed = query.trim();
    if (!trimmed || (researchEntry && isResearchQuestion(trimmed))) {
      setResults([]);
      setActiveIndex(-1);
      return;
    }
    const normalized = normalizeSearchQuery(trimmed);
    const request = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const items = await api.searchCompanies(normalized, request.signal);
        if (request.signal.aborted) return;
        setResults(items);
        setOpen(true);
        setActiveIndex(-1);
      } catch {
        if (!request.signal.aborted) setResults([]);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [query, barMode, researchEntry]);

  const trimmed = query.trim();
  const sectorMatches =
    trimmed.length >= 2
      ? QUICK_SECTORS.filter((s) =>
          s.toLowerCase().includes(trimmed.toLowerCase()),
        ).slice(0, 2)
      : [];
  const screenMatches =
    trimmed.length >= 2
      ? QUICK_SCREENS.filter((s) =>
          s.label.toLowerCase().includes(trimmed.toLowerCase()),
        ).slice(0, 2)
      : [];

  const flatActions: DropdownAction[] = [
    ...(trimmed.length > 0
      ? results.slice(0, 8).map((r): DropdownAction => ({
          kind: "company",
          symbol: r.symbol,
          name: r.name,
          price: r.current_price,
          group: "match",
        }))
      : []),
    ...sectorMatches.map((s): DropdownAction => ({
      kind: "link",
      label: s,
      sub: "Sector",
      href: `/companies?sector=${encodeURIComponent(s)}`,
    })),
    ...screenMatches.map((s): DropdownAction => ({
      kind: "link",
      label: s.label,
      sub: "Screen",
      href: s.href,
    })),
    ...recent.map((r): DropdownAction => ({
      kind: "company",
      symbol: r.symbol,
      name: r.name,
      price: r.current_price,
      group: "recent",
      pinned: r.pinned,
    })),
  ];

  const navigateAction = (action: DropdownAction) => {
    setOpen(false);
    onNavigate?.();
    if (action.kind === "company") {
      router.push(`/company/${encodeURIComponent(action.symbol)}`);
    } else {
      router.push(action.href);
    }
  };

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && flatActions[activeIndex]) {
      navigateAction(flatActions[activeIndex]!);
      return;
    }
    const q = query.trim();
    if (!q) return;
    if (researchEntry && isResearchQuestion(q)) {
      openResearchWorkspace();
      return;
    }
    setOpen(false);
    onNavigate?.();
    if (results.length > 0) {
      router.push(`/company/${encodeURIComponent(results[0]!.symbol)}`);
    } else {
      router.push(
        `/companies?q=${encodeURIComponent(normalizeSearchQuery(q))}`,
      );
    }
  };

  const onInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setOpen(true);
      if (flatActions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % flatActions.length);
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (flatActions.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? flatActions.length - 1 : prev - 1,
        );
      }
    } else if (e.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const matchCount = trimmed.length > 0 ? results.slice(0, 8).length : 0;
  const quickCount = sectorMatches.length + screenMatches.length;
  const researchMatch =
    trimmed &&
    results.find(
      (company) =>
        company.symbol.toLowerCase() === trimmed.toLowerCase() ||
        company.name.toLowerCase() === trimmed.toLowerCase(),
    );

  return (
    <div className="search-wrap" ref={wrapRef}>
      {!researchEntry && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 8,
            flexWrap: "wrap",
          }}
        >
          <div
            className={askStyles.modeToggle}
            role="tablist"
            aria-label="Search or Ask AI mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={barMode === "search"}
              className={`${askStyles.modeBtn} ${barMode === "search" ? askStyles.modeBtnActive : ""}`}
              onClick={switchToSearch}
            >
              Search
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={barMode === "ask"}
              className={`${askStyles.modeBtn} ${barMode === "ask" ? askStyles.modeBtnActive : ""}`}
              onClick={switchToAsk}
            >
              Ask AI
            </button>
          </div>
          {barMode === "search" && (
            <ResearchModelPicker
              target={
                researchMatch
                  ? { kind: "company", symbol: researchMatch.symbol }
                  : null
              }
              onOpen={() => setOpen(false)}
            />
          )}
        </div>
      )}

      {barMode === "ask" ? (
        <AskAiPanel
          draft={askDraft}
          onDraftChange={handleAskDraftChange}
          onCloseToSearch={switchToSearch}
        />
      ) : (
        <>
          <form
            className={
              researchEntry ? "search-row research-entry-row" : "search-row"
            }
            onSubmit={submitSearch}
          >
            <input
              ref={inputRef}
              className="search-input"
              type="search"
              role="combobox"
              aria-expanded={open && flatActions.length > 0}
              aria-autocomplete="list"
              aria-controls={
                open && flatActions.length > 0 ? suggestionsId : undefined
              }
              aria-activedescendant={
                open && activeIndex >= 0 && flatActions[activeIndex]
                  ? `${suggestionsId}-${activeIndex}`
                  : undefined
              }
              aria-label={
                researchEntry
                  ? "Search a stock or ask a question"
                  : "Search company or ticker"
              }
              placeholder={placeholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setResults([]);
                setActiveIndex(-1);
              }}
              onKeyDown={onInputKeyDown}
              onFocus={() => {
                setRecent(getRecentCompanies());
                setOpen(true);
              }}
            />
            <button
              type="submit"
              className={
                researchEntry ? "btn search-submit" : "btn btn-primary"
              }
              style={
                researchEntry ? undefined : { height: 56, padding: "0 22px" }
              }
              aria-label="Search"
              title="Search"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
            </button>
            {researchEntry && (
              <button
                type="button"
                className="btn btn-primary research-entry-button"
                onClick={openResearchWorkspace}
              >
                Ask AI <span aria-hidden="true">↗</span>
              </button>
            )}
          </form>
          <div className="sr-only" aria-live="polite">
            {trimmed ? `${results.length} matching companies found.` : ""}
          </div>
        </>
      )}
      {barMode === "search" && open && flatActions.length > 0 && (
        <div
          id={suggestionsId}
          className="search-dropdown"
          role="listbox"
          aria-label="Company search suggestions"
        >
          {matchCount > 0 && (
            <>
              <div className="search-section-head">
                <span>Matching Companies ({results.length})</span>
              </div>
              {flatActions.slice(0, matchCount).map((act, idx) => {
                if (act.kind !== "company") return null;
                return (
                  <Link
                    id={`${suggestionsId}-${idx}`}
                    key={`match-${act.symbol}`}
                    href={`/company/${encodeURIComponent(act.symbol)}`}
                    role="option"
                    aria-selected={activeIndex === idx}
                    className={`search-item ${activeIndex === idx ? "search-item-active" : ""}`}
                    onClick={() => {
                      setOpen(false);
                      onNavigate?.();
                    }}
                  >
                    <span>
                      <strong className="mono">
                        <HighlightMatch text={act.symbol} query={trimmed} />
                      </strong>{" "}
                      · <HighlightMatch text={act.name} query={trimmed} />
                    </span>
                    <span className="mono">₹ {act.price ?? "—"}</span>
                  </Link>
                );
              })}
            </>
          )}
          {quickCount > 0 && (
            <>
              <div className="search-section-head">
                <span>Sectors &amp; Screens</span>
              </div>
              {flatActions
                .slice(matchCount, matchCount + quickCount)
                .map((act, offset) => {
                  const idx = matchCount + offset;
                  if (act.kind !== "link") return null;
                  return (
                    <Link
                      id={`${suggestionsId}-${idx}`}
                      key={`quick-${act.href}-${act.label}`}
                      href={act.href}
                      role="option"
                      aria-selected={activeIndex === idx}
                      className={`search-item ${activeIndex === idx ? "search-item-active" : ""}`}
                      onClick={() => {
                        setOpen(false);
                        onNavigate?.();
                      }}
                    >
                      <span>
                        <strong>
                          <HighlightMatch text={act.label} query={trimmed} />
                        </strong>
                      </span>
                      <span className="tag">{act.sub}</span>
                    </Link>
                  );
                })}
            </>
          )}
          {recent.length > 0 && (
            <>
              <div className="search-section-head">
                <span>Recently Opened</span>
                <button
                  type="button"
                  className="utility-link"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setRecent(clearRecentCompanies());
                  }}
                >
                  Clear unpinned
                </button>
              </div>
              {flatActions.slice(matchCount + quickCount).map((act, offset) => {
                const idx = matchCount + quickCount + offset;
                if (act.kind !== "company") return null;
                return (
                  <div
                    id={`${suggestionsId}-${idx}`}
                    key={`recent-${act.symbol}`}
                    role="option"
                    aria-selected={activeIndex === idx}
                    className={`search-item ${activeIndex === idx ? "search-item-active" : ""}`}
                  >
                    <Link
                      href={`/company/${encodeURIComponent(act.symbol)}`}
                      style={{
                        flex: 1,
                        textDecoration: "none",
                        color: "inherit",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                      onClick={() => {
                        setOpen(false);
                        onNavigate?.();
                      }}
                    >
                      <span>
                        <strong className="mono">{act.symbol}</strong> ·{" "}
                        {act.name}
                      </span>
                      <span
                        className="mono"
                        style={{ fontSize: 12, color: "var(--muted)" }}
                      >
                        {act.price != null ? `₹ ${act.price}` : "Recent"}
                      </span>
                    </Link>
                    <button
                      type="button"
                      className="btn btn-sm"
                      style={{
                        padding: "2px 7px",
                        minHeight: 28,
                        fontSize: 12,
                      }}
                      title={act.pinned ? "Unpin company" : "Pin company"}
                      aria-label={
                        act.pinned ? `Unpin ${act.symbol}` : `Pin ${act.symbol}`
                      }
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        setRecent(togglePinRecentCompany(act.symbol));
                      }}
                    >
                      {act.pinned ? "★" : "☆"}
                    </button>
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}
    </div>
  );
}
