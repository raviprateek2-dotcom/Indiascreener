"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Banner,
  Card,
  DataTable,
  ErrorState,
  FreshnessBadge,
  Skeleton,
} from "@/components/Primitives";

const CATEGORIES = [
  "All",
  "Equities & Fundamentals",
  "Market Context",
  "Derivatives & Funds",
  "Derived & Alerts",
] as const;
const PROBLEM_FILTERS = [
  { id: "all", label: "All states" },
  { id: "attention", label: "Needs attention" },
  { id: "current", label: "Current" },
  { id: "partial", label: "Partial coverage" },
  { id: "unavailable", label: "Unavailable / Unknown" },
] as const;

const istFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  dateStyle: "medium",
  timeStyle: "short",
});

function formatIst(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${istFormatter.format(d)} IST`;
}

function labelFreshness(state: string): { text: string; tone?: string } {
  switch (state) {
    case "CURRENT":
      return { text: "● Current", tone: "pos" };
    case "PENDING_PUBLICATION":
      return { text: "◷ Pending publication" };
    case "DELAYED":
      return { text: "▲ Delayed", tone: "neg" };
    case "UNAVAILABLE":
      return { text: "✕ Unavailable", tone: "neg" };
    default:
      return { text: "? Unknown" };
  }
}

function labelCoverage(state: string): { text: string; tone?: string } {
  switch (state) {
    case "COMPLETE":
      return { text: "● Complete", tone: "pos" };
    case "PARTIAL":
      return { text: "◐ Partial" };
    default:
      return { text: "? Unknown" };
  }
}

export default function StatusPage() {
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>("All");
  const [problemFilter, setProblemFilter] =
    useState<(typeof PROBLEM_FILTERS)[number]["id"]>("all");
  const [search, setSearch] = useState("");

  const q = useQuery({
    queryKey: ["global-status"],
    queryFn: api.getStatus,
    refetchInterval: 60_000,
    placeholderData: (prev) => prev,
  });
  const inv = useQuery({
    queryKey: ["global-status-inventory"],
    queryFn: api.getStatusInventory,
    refetchInterval: 60_000,
    placeholderData: (prev) => prev,
  });

  const datasets = useMemo(() => q.data?.datasetsList ?? [], [q.data]);
  const filteredDatasets = useMemo(() => {
    const term = search.trim().toLowerCase();
    return datasets.filter((d) => {
      if (category !== "All" && d.category !== category) return false;
      if (problemFilter === "attention") {
        if (
          d.freshness === "CURRENT" &&
          d.coverage.state !== "PARTIAL" &&
          d.coverage.state !== "UNKNOWN"
        )
          return false;
      } else if (problemFilter === "current" && d.freshness !== "CURRENT") {
        return false;
      } else if (
        problemFilter === "partial" &&
        d.coverage.state !== "PARTIAL"
      ) {
        return false;
      } else if (
        problemFilter === "unavailable" &&
        d.freshness !== "UNAVAILABLE" &&
        d.freshness !== "UNKNOWN"
      ) {
        return false;
      }
      if (term) {
        const hay =
          `${d.label} ${d.key} ${d.source} ${d.category}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [datasets, category, problemFilter, search]);

  if (q.isLoading && !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <Skeleton height={220} />
      </div>
    );
  }
  if (q.isError && !q.data) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <ErrorState
          title="Status unavailable"
          message={q.error?.message || "Status store unreachable"}
          onRetry={() => void q.refetch()}
        />
      </div>
    );
  }

  const data = q.data!;
  const dims = data.dimensions ?? {
    freshness:
      data.overall_status === "FRESH" ? "CURRENT" : data.overall_status,
    coverage: "UNKNOWN",
    jobs: "NO_RUNS_OBSERVED",
  };
  const attentionItems = data.needsAttention ?? [];
  const jobs = data.jobs ?? [];
  const inventoryTables = (inv.data?.tables || []).filter(
    (t) => category === "All" || t.category === category,
  );

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <header style={{ marginBottom: 18 }}>
        <h1 className="serif-title" style={{ margin: "0 0 6px" }}>
          Data &amp; System Status
        </h1>
        <p className="muted" style={{ margin: 0, fontSize: 13.5 }}>
          Independent verification of exchange freshness, historical coverage,
          and scheduled job runs. Latest exchange date:{" "}
          <strong className="mono">{data.data_as_of ?? "Unavailable"}</strong> ·
          Last checked:{" "}
          <span className="mono">{formatIst(data.generated_at)}</span>
        </p>
      </header>

      <div className="sr-only" aria-live="polite">
        {`Freshness ${dims.freshness}, coverage ${dims.coverage}, jobs ${dims.jobs}.`}
      </div>

      {q.isError && data && (
        <div style={{ marginBottom: 14 }}>
          <Banner tone="warn">
            <span>
              <strong>Background refresh failed:</strong> Showing last-known
              status from {formatIst(data.generated_at)}.{" "}
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => void q.refetch()}
              >
                Retry check
              </button>
            </span>
          </Banner>
        </div>
      )}

      {/* 1. Needs Attention First */}
      <section
        aria-labelledby="needs-attention-heading"
        style={{ marginBottom: 24 }}
      >
        <h2
          id="needs-attention-heading"
          style={{ fontSize: 18, marginBottom: 10 }}
        >
          Needs attention
        </h2>
        {attentionItems.length === 0 ? (
          <Card>
            <p style={{ margin: 0, fontSize: 13.5 }}>
              ● No critical freshness, coverage, or job-execution issues
              detected.
            </p>
          </Card>
        ) : (
          <div style={{ display: "grid", gap: 10 }}>
            {attentionItems.map((item) => (
              <Banner
                key={item.id}
                tone={item.severity === "error" ? "warn" : "warn"}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 12,
                    flexWrap: "wrap",
                    width: "100%",
                  }}
                >
                  <div>
                    <strong>{item.title}</strong>
                    {item.asOfDate && (
                      <span
                        className="mono"
                        style={{ marginLeft: 8, fontSize: 12 }}
                      >
                        ({item.asOfDate})
                      </span>
                    )}
                    <div style={{ fontSize: 12.5, marginTop: 3 }}>
                      {item.impact}
                    </div>
                  </div>
                  <Link href={item.actionHref} className="btn btn-sm">
                    {item.actionLabel} →
                  </Link>
                </div>
              </Banner>
            ))}
          </div>
        )}
      </section>

      {/* 2. Independent Dimension Summary Cards */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
          gap: 12,
          marginBottom: 20,
        }}
      >
        <Card surface>
          <div className="muted" style={{ fontSize: 12 }}>
            Freshness (Daily Critical Feeds)
          </div>
          <div
            style={{
              marginTop: 6,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <strong className="mono" style={{ fontSize: 17 }}>
              {labelFreshness(dims.freshness).text}
            </strong>
            <FreshnessBadge
              status={data.overall_status}
              asOf={data.data_as_of ?? "Unavailable"}
            />
          </div>
        </Card>
        <Card surface>
          <div className="muted" style={{ fontSize: 12 }}>
            Coverage (5Y Charts &amp; Filings)
          </div>
          <div style={{ marginTop: 6 }}>
            <strong className="mono" style={{ fontSize: 17 }}>
              {labelCoverage(dims.coverage).text}
            </strong>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            Measured against eligible universe denominators
          </div>
        </Card>
        <Card surface>
          <div className="muted" style={{ fontSize: 12 }}>
            Scheduled Jobs (IST)
          </div>
          <div style={{ marginTop: 6 }}>
            <strong className="mono" style={{ fontSize: 17 }}>
              {dims.jobs === "HEALTHY"
                ? "● Healthy"
                : dims.jobs === "ATTENTION_NEEDED"
                  ? "▲ Attention needed"
                  : dims.jobs === "RUNNING"
                    ? "◷ Running"
                    : dims.jobs === "UNKNOWN"
                      ? "? Unknown"
                      : "○ No runs observed yet"}
            </strong>
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
            {data.monitoringStartedAt
              ? `Monitoring since ${formatIst(data.monitoringStartedAt)}`
              : "Run history active"}
          </div>
        </Card>
      </div>

      {/* 3. Searchable Dataset Status (Freshness + Coverage Side by Side) */}
      <section
        aria-labelledby="dataset-status-heading"
        style={{ marginBottom: 28 }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
            marginBottom: 10,
          }}
        >
          <h2 id="dataset-status-heading" style={{ fontSize: 18, margin: 0 }}>
            Dataset status
          </h2>
          <input
            type="search"
            aria-label="Search datasets"
            placeholder="Search dataset, source, or category…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{
              minHeight: 38,
              padding: "0 10px",
              borderRadius: 6,
              border: "1px solid var(--border-strong)",
              background: "var(--bg)",
              color: "var(--text)",
              minWidth: 220,
            }}
          />
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 10,
          }}
          role="group"
          aria-label="Problem state filter"
        >
          {PROBLEM_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={problemFilter === f.id}
              className={`btn btn-sm ${problemFilter === f.id ? "btn-primary" : ""}`}
              onClick={() => setProblemFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 6,
            marginBottom: 12,
          }}
          role="group"
          aria-label="Category filter"
        >
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              className={`btn-chip ${category === c ? "active" : ""}`}
              onClick={() => setCategory(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <DataTable
          data={filteredDatasets}
          columns={[
            {
              header: "Dataset",
              accessorKey: "label",
              cell: (i) => {
                const row = i.row.original;
                return (
                  <div>
                    <Link href={row.href} style={{ fontWeight: 600 }}>
                      {row.label}
                    </Link>
                    <div className="muted" style={{ fontSize: 11.5 }}>
                      {row.source}
                    </div>
                  </div>
                );
              },
            },
            {
              header: "As Of",
              accessorKey: "asOfDate",
              cell: (i) => (
                <span className="mono">{String(i.getValue() || "—")}</span>
              ),
            },
            {
              header: "Freshness",
              accessorKey: "freshness",
              cell: (i) => {
                const row = i.row.original;
                const badge = labelFreshness(row.freshness);
                return (
                  <div title={row.freshnessReason}>
                    <span
                      className={`tag ${badge.tone ? `tag-${badge.tone}` : ""}`}
                    >
                      {badge.text}
                    </span>
                  </div>
                );
              },
            },
            {
              header: "Coverage",
              accessorKey: "coverage",
              cell: (i) => {
                const cov = i.row.original.coverage;
                const badge = labelCoverage(cov.state);
                const frac =
                  cov.numerator !== null
                    ? cov.denominator !== null
                      ? `${cov.numerator.toLocaleString("en-IN")} / ${cov.denominator.toLocaleString("en-IN")}${cov.percent !== null ? ` (${cov.percent}%)` : ""}`
                      : `${cov.numerator.toLocaleString("en-IN")} rows`
                    : "Unavailable";
                return (
                  <div title={`${cov.scope} — ${cov.definition}`}>
                    <span
                      className={`tag ${badge.tone ? `tag-${badge.tone}` : ""}`}
                    >
                      {badge.text}
                    </span>
                    <div
                      className="mono"
                      style={{ fontSize: 11.5, marginTop: 2 }}
                    >
                      {frac}
                    </div>
                  </div>
                );
              },
            },
          ]}
        />
      </section>

      {/* 4. Recent Job Runs */}
      <section
        id="recent-jobs"
        aria-labelledby="recent-jobs-heading"
        style={{ marginBottom: 28 }}
      >
        <h2 id="recent-jobs-heading" style={{ fontSize: 18, marginBottom: 10 }}>
          Recent job runs
        </h2>
        <DataTable
          data={jobs}
          columns={[
            {
              header: "Job",
              accessorKey: "label",
              cell: (i) => {
                const j = i.row.original;
                return (
                  <div>
                    <strong>{j.label}</strong>
                    <div className="mono muted" style={{ fontSize: 11.5 }}>
                      {j.timeIst}
                    </div>
                  </div>
                );
              },
            },
            {
              header: "Job Status",
              accessorKey: "state",
              cell: (i) => {
                const job = i.row.original;
                const r = job.lastObservedRun;
                if (job.missedRunDetected)
                  return <span className="tag tag-neg">Missed run</span>;
                if (job.unfinishedRun)
                  return (
                    <span className="tag tag-neg">Run did not finish</span>
                  );
                if (job.state === "UNKNOWN")
                  return <span className="tag">Unknown</span>;
                if (!r)
                  return <span className="tag">No runs observed yet</span>;
                const tone =
                  r.outcome === "SUCCEEDED"
                    ? "pos"
                    : r.outcome === "FAILED"
                      ? "neg"
                      : undefined;
                return (
                  <span className={`tag ${tone ? `tag-${tone}` : ""}`}>
                    {r.outcome} ({r.triggerType})
                  </span>
                );
              },
            },
            {
              header: "Last Observed (IST)",
              accessorKey: "lastObservedRun",
              cell: (i) => (
                <span className="mono">
                  {formatIst(i.row.original.lastObservedRun?.startedAt)}
                </span>
              ),
            },
            {
              header: "Next Expected (IST)",
              accessorKey: "nextExpectedRunAt",
              cell: (i) => (
                <span className="mono">{formatIst(String(i.getValue()))}</span>
              ),
            },
            {
              header: "Summary",
              accessorKey: "scope",
              cell: (i) => {
                const job = i.row.original;
                const summary = job.missedRunDetected
                  ? `Expected ${formatIst(job.missedRunAt)}`
                  : job.unfinishedRun
                    ? "Execution exceeded the grace period."
                    : job.state === "UNKNOWN"
                      ? "Run history is unavailable."
                      : (job.lastObservedRun?.summary ??
                        (job.state === "RUNNING"
                          ? "Execution in progress."
                          : "Awaiting scheduled trigger."));
                return <span style={{ fontSize: 12 }}>{summary}</span>;
              },
            },
          ]}
        />
      </section>

      {/* 5. Secondary Section: Schedule Configuration & Raw Storage Details */}
      <details>
        <summary
          style={{
            cursor: "pointer",
            fontWeight: 700,
            fontSize: 15,
            padding: "8px 0",
          }}
        >
          Schedule configuration &amp; raw storage inventory (
          {inv.data?.tables.length ?? "—"} tables)
        </summary>
        <div style={{ marginTop: 12 }}>
          {inv.isError && inv.data && (
            <div style={{ marginBottom: 12 }}>
              <Banner tone="warn">
                Showing the previous inventory snapshot. The latest refresh
                failed.{" "}
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => void inv.refetch()}
                >
                  Retry inventory
                </button>
              </Banner>
            </div>
          )}
          {inv.isLoading && !inv.data ? (
            <Skeleton height={180} />
          ) : inv.isError && !inv.data ? (
            <ErrorState
              title="Storage inventory unavailable"
              message={
                inv.error?.message || "Storage inventory endpoint unreachable"
              }
              onRetry={() => void inv.refetch()}
            />
          ) : !inv.data ? (
            <Banner tone="warn">
              Storage inventory has not been received.
            </Banner>
          ) : inventoryTables.length === 0 ? (
            <Banner tone="info">
              {inv.data.tables.length === 0
                ? "The inventory returned no tables."
                : "No inventory tables match this category."}
            </Banner>
          ) : (
            <DataTable
              data={inventoryTables}
              columns={[
                { header: "Dataset", accessorKey: "label" },
                {
                  header: "Table",
                  accessorKey: "storage",
                  cell: (i) => (
                    <span className="mono">{String(i.getValue())}</span>
                  ),
                },
                { header: "Source", accessorKey: "source" },
                {
                  header: "Rows",
                  accessorKey: "rowCount",
                  cell: (i) => {
                    const row = i.row.original;
                    if (
                      row.queryStatus === "UNAVAILABLE" ||
                      row.rowCount === null
                    ) {
                      return <span className="tag tag-neg">Unavailable</span>;
                    }
                    return (
                      <span className="mono">
                        {Number(row.rowCount).toLocaleString("en-IN")}
                      </span>
                    );
                  },
                },
                {
                  header: "Last Date",
                  accessorKey: "lastUpdated",
                  cell: (i) => (
                    <span className="mono">{String(i.getValue() || "—")}</span>
                  ),
                },
                { header: "Schedule (IST)", accessorKey: "schedule" },
              ]}
            />
          )}
        </div>
      </details>
    </div>
  );
}
