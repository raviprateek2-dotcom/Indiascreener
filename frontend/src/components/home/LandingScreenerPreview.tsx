"use client";

/**
 * Live "Quality Compounders" preview for signed-out visitors.
 *
 * Sources its name, description, and filter query from the real
 * `quality-compounders` preset (backend/app/services/screener/presets.py)
 * via fetchScreenerPresets(), and its rows from a real runScreen() call —
 * both public, no-login endpoints (screener.py's own docstring: screening
 * requires no login and never touches per-user data). This used to render
 * a hardcoded sample array under a "Live Fundamental Screening" label,
 * which was inaccurate; sourcing the query from the preset itself means
 * the on-page filter description can never drift from what's actually run,
 * the way the old hand-typed "ROE > 20%" copy had drifted from the real
 * "ROE >= 15%" preset.
 */

import React, { useCallback } from "react";
import Link from "next/link";
import { DataTable, ColumnDef } from "../DataTable";
import { Badge } from "../Badge";
import { Card } from "../Card";
import { CompanyLogo } from "../CompanyLogo";
import { StaleDataBanner } from "../StaleDataBanner";
import { fetchScreenerPresets, runScreen } from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { formatCurrency, formatPercent, formatRatio } from "@/lib/format";

const PREVIEW_PRESET_SLUG = "quality-compounders";
const PREVIEW_LIMIT = 5;

type PreviewRow = {
  symbol: string;
  name: string;
  sector: string;
  close: number;
  roe: number;
  pe: number;
};

function loadPreset() {
  return fetchScreenerPresets().then(
    (presets) => presets.find((p) => p.slug === PREVIEW_PRESET_SLUG) ?? null,
  );
}

export function LandingScreenerPreview() {
  const presetResource = useAsyncResource(loadPreset, {
    cacheKey: "landing-preview-preset",
    ttlMs: 300_000,
  });
  const preset = presetResource.data;

  const loadRows = useCallback(() => {
    if (!preset) return Promise.resolve(null);
    return runScreen({
      query: preset.query,
      sort_by: "roe",
      sort_dir: "desc",
      limit: PREVIEW_LIMIT,
    });
  }, [preset]);
  const rowsResource = useAsyncResource(loadRows);

  const columns: ColumnDef<PreviewRow>[] = [
    {
      key: "symbol",
      header: "Company",
      render: (_, row) => (
        <div className="flex items-center gap-2.5">
          <CompanyLogo symbol={row.symbol} name={row.name} size={28} ariaHidden />
          <div className="flex flex-col">
            <span className="font-semibold text-text-primary">{row.symbol}</span>
            <span className="text-xs text-text-secondary truncate max-w-[160px] sm:max-w-xs">
              {row.name}
            </span>
          </div>
        </div>
      ),
    },
    {
      key: "sector",
      header: "Sector",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
      render: (val) => <span className="text-xs text-text-secondary">{val}</span>,
    },
    {
      key: "close",
      header: "Price",
      align: "right",
      render: (val) => <span className="font-mono font-medium">{formatCurrency(val)}</span>,
    },
    {
      key: "roe",
      header: "ROE",
      align: "right",
      render: (val) => (
        <span className="font-mono font-bold text-gain">{formatPercent(val, 1)}</span>
      ),
    },
    {
      key: "pe",
      header: "P/E",
      align: "right",
      render: (val) => <span className="font-mono text-text-primary">{formatRatio(val, 1)}</span>,
    },
  ];

  // ScreenerRunResult.results is a generic Record<string, string | number |
  // null> row (any metric can be selected/absent), narrower than PreviewRow
  // here only asserts. Safe in practice: the columns above only ever read
  // symbol/name/sector/close/roe/pe, and formatCurrency/formatPercent/
  // formatRatio (lib/format.ts) already accept null/undefined -- a missing
  // field renders as empty rather than crashing, it just isn't type-checked.
  const rows = (rowsResource.data?.results ?? []) as unknown as PreviewRow[];

  // Distinguish "the snapshot isn't warm yet" from "this filter genuinely
  // matched nothing". Right after a deploy/restart the screener's snapshot
  // cache is cold and returns 0 rows with a null refresh timestamp; showing
  // the table's definitive "No records found" there is misleading on the
  // flagship page. A real zero-match result carries a real refresh time.
  const dataNotReady =
    !!rowsResource.data && rows.length === 0 && !rowsResource.data.snapshot_refreshed_at;
  const showFallback = !!rowsResource.error || dataNotReady;

  return (
    <Card variant="elevated" padding="none" className="overflow-hidden shadow-lg border-border/80">
      <div className="p-4 sm:p-5 border-b border-border/60 bg-surface/90 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-gain animate-pulse" />
          <div>
            <h3 className="font-semibold text-sm sm:text-base text-text-primary">
              {preset ? `Preset: ${preset.name}` : "Preset: Quality Compounders"}
            </h3>
            <p className="text-xs text-text-secondary">
              {preset?.description ?? "Loading live filter…"}
            </p>
          </div>
        </div>
        <Link
          href="/screener"
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
        >
          <span>Run 50+ Metric Screen</span>
          <span>→</span>
        </Link>
      </div>

      {showFallback ? (
        <p className="px-4 py-3 text-xs text-text-secondary">
          {rowsResource.error
            ? "Live figures couldn't be loaded right now."
            : "Live figures are updating — check back in a moment."}
        </p>
      ) : (
        <>
          <DataTable
            columns={columns}
            data={rows}
            keyExtractor={(r) => r.symbol}
            loading={presetResource.loading || rowsResource.loading}
            className="border-0 rounded-none shadow-none"
          />
          {rowsResource.data ? (
            <div className="px-4 pb-3">
              <StaleDataBanner refreshedAt={rowsResource.data.snapshot_refreshed_at} />
            </div>
          ) : null}
        </>
      )}
    </Card>
  );
}
