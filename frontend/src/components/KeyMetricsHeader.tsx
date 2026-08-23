"use client";

/**
 * Editable key-metrics header — BUILD_PLAN_V2 Prompt 18c.
 *
 * The server-rendered page (app/stocks/[symbol]/page.tsx) always ships
 * `initialKeyMetrics`: the platform default, computed cookie-lessly so
 * the cached SSR HTML is identical for every visitor. This component is
 * the client island that swaps in a signed-in visitor's own selection
 * *after* mount, by re-fetching company detail with the browser's real
 * cookies attached (fetchCompanyDetailClient) — never by personalising
 * the cached response itself, which would risk serving User A's
 * selection to User B (CLAUDE.md rule 7). A logged-out visitor, or one
 * who has never customised, never triggers that extra request at all.
 *
 * Free/Pro tier gating (BUILD_PLAN_V2: "Free tier gets the default set,
 * Pro gets customisation") is NOT implemented — Prompt 21 hasn't added
 * any tier concept yet. Every signed-in visitor can open the picker
 * today; see app/services/key_metrics.py's docstring on the backend.
 */

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";

import { useSession } from "./SessionProvider";
import { useSubscription } from "@/lib/subscription";
import { formatMetricValue } from "@/lib/format";
import {
  fetchCompanyDetailClient,
  fetchKeyMetricsPreference,
  resetKeyMetricsPreference,
  updateKeyMetricsPreference,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";
import type { AvailableMetric, KeyMetric } from "@/lib/types";

const MIN_METRICS = 1;
const MAX_METRICS = 12;

function categoryLabel(category: string): string {
  return category.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

function Tile({ metric }: { metric: KeyMetric }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-label uppercase text-text-secondary">{metric.display_name}</dt>
      <dd className="text-card-heading tabular-nums text-text-primary">
        {formatMetricValue(metric.value, metric.unit)}
      </dd>
    </div>
  );
}

function Picker({
  available,
  initialSelected,
  onCancel,
  onSaved,
}: {
  available: AvailableMetric[];
  initialSelected: string[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const [selected, setSelected] = useState<string[]>(initialSelected);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const byCategory = new Map<string, AvailableMetric[]>();
    for (const m of available) {
      const list = byCategory.get(m.category) ?? [];
      list.push(m);
      byCategory.set(m.category, list);
    }
    return byCategory;
  }, [available]);

  function toggle(metric: string) {
    setSelected((prev) =>
      prev.includes(metric) ? prev.filter((m) => m !== metric) : [...prev, metric],
    );
  }

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await updateKeyMetricsPreference(selected);
      onSaved();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "That couldn't be saved. Nothing has changed.",
      );
    }
    setSaving(false);
  }

  const outOfRange = selected.length < MIN_METRICS || selected.length > MAX_METRICS;

  return (
    <div className="flex flex-col gap-4 rounded-md border border-border bg-surface p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-card-heading text-text-primary">Choose your key metrics</h3>
        <span className="text-label text-text-secondary">
          {selected.length} / {MAX_METRICS} selected
        </span>
      </div>

      <div className="flex max-h-80 flex-col gap-4 overflow-y-auto">
        {[...grouped.entries()].map(([category, metrics]) => (
          <div key={category} className="flex flex-col gap-1.5">
            <h4 className="text-label uppercase text-text-secondary">
              {categoryLabel(category)}
            </h4>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {metrics.map((m) => (
                <label
                  key={m.metric}
                  className="flex items-center gap-2 text-body text-text-primary"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(m.metric)}
                    onChange={() => toggle(m.metric)}
                  />
                  {m.display_name}
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>

      {outOfRange ? (
        <p className="text-body text-text-secondary">
          Select between {MIN_METRICS} and {MAX_METRICS} metrics.
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-body text-loss">
          {error}
        </p>
      ) : null}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={save}
          disabled={saving || outOfRange}
          className="rounded-md bg-accent px-4 py-2 text-body font-medium text-[color:theme(colors.base)] transition-colors hover:opacity-90 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="rounded-md border border-border px-4 py-2 text-body text-text-primary transition-colors hover:bg-elevated"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}

export function KeyMetricsHeader({
  symbol,
  initialKeyMetrics,
}: {
  symbol: string;
  initialKeyMetrics: KeyMetric[];
}) {
  const { status } = useSession();
  const { isPro } = useSubscription();
  const [editing, setEditing] = useState(false);

  const loadPreference = useCallback(async () => {
    if (status !== "signed-in") return null;
    return fetchKeyMetricsPreference();
  }, [status]);
  const preference = useAsyncResource(loadPreference);

  const isCustomised = preference.data !== null && !preference.data.is_default;

  const loadPersonalized = useCallback(async () => {
    if (!isCustomised) return null;
    const detail = await fetchCompanyDetailClient(symbol);
    return detail.key_metrics;
  }, [isCustomised, symbol]);
  const personalized = useAsyncResource(loadPersonalized);

  const keyMetrics = personalized.data ?? initialKeyMetrics;

  async function handleReset() {
    await resetKeyMetricsPreference();
    preference.reload();
    personalized.reload();
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-label uppercase text-text-secondary">Key metrics</span>
        {status === "signed-in" && preference.data ? (
          isPro ? (
            <div className="flex gap-3">
              {!preference.data.is_default ? (
                <button
                  type="button"
                  onClick={handleReset}
                  className="text-label text-text-secondary underline decoration-border underline-offset-4 hover:decoration-accent"
                >
                  Reset to default
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setEditing((v) => !v)}
                className="text-label text-text-secondary underline decoration-border underline-offset-4 hover:decoration-accent"
              >
                {editing ? "Close" : "Edit"}
              </button>
            </div>
          ) : (
            <Link
              href="/pricing"
              className="text-label text-accent hover:underline underline-offset-4"
            >
              Pro — Customize
            </Link>
          )
        ) : null}
      </div>

      {editing && preference.data?.available ? (
        <Picker
          available={preference.data.available}
          initialSelected={preference.data.selected}
          onCancel={() => setEditing(false)}
          onSaved={() => {
            setEditing(false);
            preference.reload();
            personalized.reload();
          }}
        />
      ) : (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-3 lg:grid-cols-4">
          {keyMetrics.map((metric) => (
            <Tile key={metric.metric} metric={metric} />
          ))}
        </dl>
      )}
    </div>
  );
}
