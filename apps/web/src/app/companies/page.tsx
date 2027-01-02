"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppSettings } from "@/components/Providers";
import { formatNumber } from "@/lib/format";
import {
  DataTable,
  EmptyState,
  ErrorState,
  PageHeroBand,
  Skeleton,
} from "@/components/Primitives";

function CompaniesDirectoryInner() {
  const router = useRouter();
  const sp = useSearchParams();
  const { grouping } = useAppSettings();

  const q = sp.get("q") || "";
  const sector = sp.get("sector") || "all";
  const capTier = sp.get("capTier") || "all";
  const letter = sp.get("letter") || "";
  const page = Number(sp.get("page") || "1");
  const limit = Math.min(
    100,
    Math.max(25, Number(sp.get("limit") || "25") || 25),
  );
  const activeOnly = sp.get("activeOnly") !== "false";
  const sortBy = sp.get("sortBy") || "market_cap";
  const sortOrder = sp.get("sortOrder") || "DESC";
  const [searchDraft, setSearchDraft] = React.useState(q);

  const sectorsQ = useQuery({
    queryKey: ["sectors-all"],
    queryFn: api.getSectors,
  });

  const dirQ = useQuery({
    queryKey: [
      "directory",
      q,
      sector,
      capTier,
      letter,
      page,
      limit,
      activeOnly,
      sortBy,
      sortOrder,
    ],
    queryFn: () => {
      const p = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortBy,
        sortOrder,
      });
      if (q) p.set("q", q);
      if (sector !== "all") p.set("sector", sector);
      if (capTier !== "all") p.set("capTier", capTier);
      if (letter) p.set("letter", letter);
      if (activeOnly) p.set("activeOnly", "true");
      return api.getDirectory(p);
    },
  });

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(sp.toString());
    if (!val || val === "all") next.delete(key);
    else next.set(key, val);
    if (key !== "page") next.set("page", "1");
    router.push(`/companies?${next.toString()}`);
  };

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Indian Equities Directory"
        subtitle="Filter, sort, and inspect 4,972 NSE & BSE listed companies by sector, market cap tier, and valuation."
        pills={["4,972 Listed Equities", "13 Sectors", "Real-Time URL Filters"]}
        motif="grid"
      />
      <div
        style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}
      >
        {[
          { id: "all", label: "All Caps" },
          { id: "large", label: "Large Cap (>₹20k Cr)" },
          { id: "mid", label: "Mid Cap (₹5k–20k Cr)" },
          { id: "small", label: "Small Cap (<₹5k Cr)" },
        ].map((tier) => (
          <button
            key={tier.id}
            type="button"
            className={`btn-chip ${capTier === tier.id ? "active" : ""}`}
            onClick={() => updateParam("capTier", tier.id)}
          >
            {tier.label}
          </button>
        ))}
      </div>

      <div
        className="card"
        style={{ marginBottom: 16, display: "grid", gap: 12 }}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateParam("q", searchDraft.trim());
          }}
          style={{
            display: "flex",
            gap: 10,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <input
            type="search"
            aria-label="Filter companies"
            placeholder="Filter by symbol or name..."
            value={searchDraft}
            onChange={(e) => setSearchDraft(e.target.value)}
            style={{
              height: 40,
              padding: "0 12px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
              minWidth: 220,
              flex: "1 1 220px",
            }}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            style={{ height: 40 }}
          >
            Filter
          </button>

          <select
            aria-label="Filter by sector"
            value={sector}
            onChange={(e) => updateParam("sector", e.target.value)}
            style={{
              height: 40,
              padding: "0 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
            }}
          >
            <option value="all">All Sectors</option>
            {(sectorsQ.data || []).map((s) => (
              <option key={s.sector} value={s.sector}>
                {s.sector} ({s.company_count})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by market cap tier"
            value={capTier}
            onChange={(e) => updateParam("capTier", e.target.value)}
            style={{
              height: 40,
              padding: "0 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
            }}
          >
            <option value="all">All Cap Tiers</option>
            <option value="large">Large Cap (≥ ₹20,000 Cr)</option>
            <option value="mid">Mid Cap (₹5,000–20,000 Cr)</option>
            <option value="small">Small Cap (₹500–5,000 Cr)</option>
            <option value="micro">Micro Cap (&lt; ₹500 Cr)</option>
          </select>

          <select
            aria-label="Sort by metric"
            value={sortBy}
            onChange={(e) => updateParam("sortBy", e.target.value)}
            style={{
              height: 40,
              padding: "0 10px",
              border: "1px solid var(--border-strong)",
              borderRadius: 6,
              background: "var(--bg)",
              color: "var(--text)",
            }}
          >
            <option value="market_cap">Sort: Market Cap</option>
            <option value="current_price">Sort: Price</option>
            <option value="pe_ratio">Sort: P/E Ratio</option>
            <option value="roce">Sort: ROCE %</option>
          </select>

          <button
            type="button"
            className="btn btn-sm"
            style={{ height: 40 }}
            onClick={() =>
              updateParam("sortOrder", sortOrder === "DESC" ? "ASC" : "DESC")
            }
          >
            {sortOrder === "DESC" ? "↓ High–Low" : "↑ Low–High"}
          </button>

          <label
            style={{
              display: "inline-flex",
              gap: 6,
              alignItems: "center",
              cursor: "pointer",
              fontSize: 13,
            }}
          >
            <input
              type="checkbox"
              checked={activeOnly}
              onChange={(e) =>
                updateParam("activeOnly", e.target.checked ? "true" : "false")
              }
            />
            <span>Active Only</span>
          </label>

          {dirQ.data && (
            <div
              style={{
                marginLeft: "auto",
                display: "flex",
                gap: 10,
                alignItems: "center",
              }}
            >
              <select
                aria-label="Rows per page"
                value={String(limit)}
                onChange={(e) => updateParam("limit", e.target.value)}
                style={{
                  height: 34,
                  padding: "0 8px",
                  border: "1px solid var(--border-strong)",
                  borderRadius: 6,
                  background: "var(--bg)",
                  color: "var(--text)",
                  fontSize: 12,
                }}
              >
                <option value="25">25 / page</option>
                <option value="50">50 / page</option>
                <option value="100">100 / page</option>
              </select>
              <span className="mono" style={{ fontSize: 13 }}>
                Showing {dirQ.data.total === 0 ? 0 : (page - 1) * limit + 1}–
                {Math.min(page * limit, dirQ.data.total)} of{" "}
                {formatNumber(dirQ.data.total, grouping)}
              </span>
            </div>
          )}
        </form>

        <div
          style={{
            display: "flex",
            gap: 4,
            flexWrap: "wrap",
            alignItems: "center",
          }}
          aria-label="Filter by starting letter"
        >
          <button
            type="button"
            className={`btn-chip ${!letter ? "active" : ""}`}
            onClick={() => updateParam("letter", "")}
          >
            All
          </button>
          {"ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("").map((ch) => (
            <button
              key={ch}
              type="button"
              className={`btn-chip ${letter === ch ? "active" : ""}`}
              style={{ padding: "4px 8px" }}
              onClick={() => updateParam("letter", letter === ch ? "" : ch)}
            >
              {ch}
            </button>
          ))}
        </div>
      </div>

      {dirQ.isLoading ? (
        <Skeleton height={300} />
      ) : dirQ.isError ? (
        <ErrorState
          message={dirQ.error.message}
          onRetry={() => dirQ.refetch()}
        />
      ) : !dirQ.data || dirQ.data.companies.length === 0 ? (
        <EmptyState
          title="No matching equities found"
          message="Relax your search or sector filter to view all listed companies."
          action={
            <Link href="/companies" className="btn">
              Reset filters
            </Link>
          }
        />
      ) : (
        <>
          <DataTable
            data={dirQ.data.companies}
            columns={[
              {
                header: "Symbol",
                accessorKey: "symbol",
                cell: (i) => (
                  <Link
                    href={`/company/${String(i.getValue())}`}
                    className="mono"
                    style={{ fontWeight: 700 }}
                  >
                    {String(i.getValue())}
                  </Link>
                ),
              },
              { header: "Company", accessorKey: "name" },
              { header: "Sector", accessorKey: "sector" },
              {
                header: "Price ₹",
                accessorKey: "current_price",
                cell: (i) => (
                  <span className="mono">
                    {formatNumber(i.getValue() as number, grouping)}
                  </span>
                ),
              },
              {
                header: "Mkt Cap Cr",
                accessorKey: "market_cap",
                cell: (i) => (
                  <span className="mono">
                    {formatNumber(i.getValue() as number, grouping)}
                  </span>
                ),
              },
              {
                header: "P/E",
                accessorKey: "pe_ratio",
                cell: (i) => (
                  <span className="mono">{String(i.getValue() ?? "—")}</span>
                ),
              },
              {
                header: "ROCE %",
                accessorKey: "roce",
                cell: (i) => (
                  <span className="mono">{String(i.getValue() ?? "—")}</span>
                ),
              },
            ]}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginTop: 16,
            }}
          >
            <button
              type="button"
              className="btn btn-sm"
              disabled={page <= 1}
              onClick={() => updateParam("page", String(page - 1))}
            >
              ← Previous
            </button>
            <span className="mono" style={{ fontSize: 13 }}>
              Page {dirQ.data.page} of {dirQ.data.totalPages}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              disabled={page >= dirQ.data.totalPages}
              onClick={() => updateParam("page", String(page + 1))}
            >
              Next →
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function CompaniesPage() {
  return (
    <Suspense
      fallback={
        <div className="container" style={{ paddingTop: 32 }}>
          <Skeleton height={300} />
        </div>
      }
    >
      <CompaniesDirectoryInner />
    </Suspense>
  );
}
