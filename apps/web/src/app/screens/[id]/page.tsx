"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppSettings } from "@/components/Providers";
import { buildCsv, formatNumber } from "@/lib/format";
import {
  DataTable,
  EmptyState,
  ErrorState,
  PageHeroBand,
  Skeleton,
  Tag,
} from "@/components/Primitives";
import { DeeperScreenPanel } from "@/components/DeeperScreenPanel";

export default function SavedScreenDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { grouping } = useAppSettings();
  const [cohortFilter, setCohortFilter] = useState("");
  const savedQ = useQuery({
    queryKey: ["saved-screens"],
    queryFn: api.getSavedScreens,
  });
  const screen = (savedQ.data || []).find((s) => String(s.id) === params.id);

  const runQ = useQuery({
    queryKey: ["screen-run", screen?.formula],
    queryFn: () => api.runScreenQuery(screen!.formula),
    enabled: Boolean(screen?.formula),
    retry: false,
  });

  const exportCsv = () => {
    if (!runQ.data?.results.length || !screen) return;
    const csv = buildCsv(
      ["Symbol", "Company", "Price", "Market Cap Cr", "P/E", "ROCE %"],
      runQ.data.results.map((r) => [
        r.symbol,
        r.name,
        r.current_price,
        r.market_cap,
        r.pe_ratio,
        r.roce,
      ]),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `screen-${screen.id}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (savedQ.isLoading) {
    return (
      <div
        className="container"
        style={{ paddingTop: 32, display: "grid", gap: 12 }}
      >
        <p style={{ color: "var(--muted)", margin: 0 }}>
          Loading saved screen...
        </p>
        <Skeleton height={200} />
      </div>
    );
  }

  if (!screen) {
    return (
      <div className="container" style={{ paddingTop: 32 }}>
        <EmptyState
          title="Saved screen not found"
          message="This screen ID does not exist."
          action={
            <Link href="/screens" className="btn">
              Back to Screener
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title={screen.name}
        subtitle={screen.formula}
        pills={[
          `Saved Screen #${screen.id}`,
          runQ.data
            ? `${runQ.data.total ?? runQ.data.results.length} Matches`
            : "AST Screener",
        ]}
        motif="filter"
      />
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 12,
          marginBottom: 16,
        }}
      >
        <Tag>Saved Screen #{screen.id}</Tag>
        <div
          style={{
            display: "flex",
            gap: 8,
            flexWrap: "wrap",
            alignItems: "center",
          }}
        >
          <Link
            href={`/screens?formula=${encodeURIComponent(screen.formula)}`}
            className="btn btn-primary btn-sm"
          >
            Edit in Screener →
          </Link>
          {runQ.data && runQ.data.results.length > 0 && (
            <button type="button" className="btn btn-sm" onClick={exportCsv}>
              Download CSV
            </button>
          )}
        </div>
      </div>

      {runQ.data && (
        <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
          Showing {runQ.data.results.length}
          {runQ.data.total && runQ.data.total > runQ.data.results.length
            ? ` of ${runQ.data.total} total matches`
            : " matches"}
        </p>
      )}

      {runQ.isLoading ? (
        <div style={{ display: "grid", gap: 10 }}>
          <p style={{ color: "var(--muted)", margin: 0 }}>
            Evaluating formula across 4,900+ companies...
          </p>
          <Skeleton height={240} />
        </div>
      ) : runQ.isError ? (
        <ErrorState
          message={runQ.error.message}
          onRetry={() => runQ.refetch()}
        />
      ) : !runQ.data || runQ.data.results.length === 0 ? (
        <EmptyState
          title="No matching equities"
          message="No companies currently pass this saved screen."
        />
      ) : (
        <>
          <DeeperScreenPanel
            formula={screen.formula}
            results={runQ.data.results}
            totalMatches={runQ.data.total}
            onApplyFormula={(next) =>
              router.push(`/screens?formula=${encodeURIComponent(next)}`)
            }
            cohortFilter={cohortFilter}
            onCohortFilterChange={setCohortFilter}
          />
          <DataTable
            data={
              cohortFilter.trim()
                ? runQ.data.results.filter(
                    (r) =>
                      r.symbol
                        .toLowerCase()
                        .includes(cohortFilter.trim().toLowerCase()) ||
                      r.name
                        .toLowerCase()
                        .includes(cohortFilter.trim().toLowerCase()),
                  )
                : runQ.data.results
            }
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
        </>
      )}
    </div>
  );
}
