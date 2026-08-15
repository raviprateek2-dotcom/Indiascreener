"use client";

/**
 * Live worked example embedded in the "How screening works" article --
 * BUILD_PLAN.md Prompt 8: "tie explanations to real, live data."
 *
 * Hand-built for this one article, not a general markdown block syntax --
 * a deliberate choice recorded in PROJECT_STATUS.md. Article
 * `content_markdown` stays plain sanitised text: app/services/sanitize.py's
 * allow-list renderer has no room for scripts or embeds, and that's a
 * security boundary worth keeping rather than a gap to route around. This
 * component is real React rendered by the page itself, never derived from
 * database content, so it never goes near `dangerouslySetInnerHTML`.
 *
 * Fetches every Nifty 250 company's value for one metric through the same
 * `POST /screener/run` the full screener page uses, with a deliberately
 * permissive condition (`value: PERMISSIVE_THRESHOLD`) instead of a new
 * backend endpoint -- there is no dedicated "give me the whole
 * distribution" route, and this reuses the real, tested, whitelisted
 * evaluator (CLAUDE.md rule 3) rather than adding one just for a demo.
 * A company missing this metric is absent from the response the same way
 * the article itself describes -- excluded, not zero.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { fetchScreenerMetrics, runScreen } from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";
import { useThemeColors } from "@/lib/useThemeColors";
import type { ScreenerMetric } from "@/lib/types";

const DEFAULT_METRIC = "roe";
const BUCKET_COUNT = 10;
// Below any real metric value on this snapshot (percentages, ratios,
// prices, ₹cr figures) -- fetches every company with this figure
// present, not a meaningfully filtered subset.
const PERMISSIVE_THRESHOLD = -1e15;

const TOKENS = [
  "--color-series-1",
  "--color-elevated",
  "--color-text-secondary",
  "--color-text-primary",
  "--color-border",
  "--color-surface",
] as const;

function loadMetrics(): Promise<ScreenerMetric[]> {
  return fetchScreenerMetrics().then((r) => r.metrics);
}

type Bucket = { label: string; count: number; matches: boolean };

export function ScreenerLiveDemo() {
  const colors = useThemeColors(TOKENS);
  const metricsResource = useAsyncResource(loadMetrics);
  const [metric, setMetric] = useState(DEFAULT_METRIC);
  const [threshold, setThreshold] = useState<number | null>(null);

  const loadValues = useCallback(
    () =>
      runScreen({
        query: { type: "condition", metric, operator: "gte", value: PERMISSIVE_THRESHOLD },
      }).then((result) => ({
        values: result.results
          .map((row) => row[metric])
          .filter((v): v is number => typeof v === "number"),
        metric,
      })),
    [metric],
  );
  const valuesResource = useAsyncResource(loadValues);
  const valuesData = valuesResource.data;
  const values = valuesData?.metric === metric ? valuesData.values : null;

  // Seeds the threshold at the metric's median the first time its values
  // load, so the chart opens on a meaningful split instead of an empty
  // control. Only once per metric (tracked in a ref, not state) -- once
  // someone has moved the control themselves, their choice should stick.
  // Deferred to a microtask, same discipline as useThemeColors and
  // ThemeProvider's own mount effects, so a synchronous setState never
  // lands directly in the effect body.
  const seededMetricRef = useRef<string | null>(null);
  useEffect(() => {
    if (!values || values.length === 0 || seededMetricRef.current === metric) return;
    void Promise.resolve().then(() => {
      const sorted = [...values].sort((a, b) => a - b);
      setThreshold(Math.round(sorted[Math.floor(sorted.length / 2)] * 100) / 100);
      seededMetricRef.current = metric;
    });
  }, [values, metric]);

  const matchedCount = useMemo(
    () => (values && threshold !== null ? values.filter((v) => v >= threshold).length : null),
    [values, threshold],
  );

  const buckets = useMemo<Bucket[]>(() => {
    if (!values || values.length === 0) return [];
    const min = Math.min(...values);
    const max = Math.max(...values);
    if (min === max) {
      return [{ label: min.toFixed(1), count: values.length, matches: threshold !== null && min >= threshold }];
    }
    const width = (max - min) / BUCKET_COUNT;
    const bins = Array.from({ length: BUCKET_COUNT }, (_, i) => ({ lo: min + i * width, count: 0 }));
    for (const v of values) {
      const idx = Math.min(BUCKET_COUNT - 1, Math.floor((v - min) / width));
      bins[idx].count += 1;
    }
    return bins.map((b) => ({
      label: b.lo.toFixed(1),
      count: b.count,
      matches: threshold !== null && b.lo >= threshold,
    }));
  }, [values, threshold]);

  const selectedMetric = metricsResource.data?.find((m) => m.name === metric) ?? null;

  function handleMetricChange(name: string) {
    setMetric(name);
    setThreshold(null);
  }

  return (
    <div className="my-8 rounded-md border border-border bg-surface p-4 sm:p-6">
      <h3 className="font-display text-card-heading text-text-primary">Try it</h3>
      <p className="pt-1 text-body text-text-secondary">
        Pick a metric and a value, and see how many Nifty 250 companies with
        that figure available match right now.
      </p>

      <div className="flex flex-wrap items-end gap-4 pt-4">
        <div className="flex flex-col gap-1">
          <label htmlFor="demo-metric" className="text-label uppercase text-text-secondary">
            Metric
          </label>
          <select
            id="demo-metric"
            value={metric}
            onChange={(e) => handleMetricChange(e.target.value)}
            className="rounded-md border border-border bg-base px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          >
            {(metricsResource.data ?? []).map((m) => (
              <option key={m.name} value={m.name}>
                {m.display_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1">
          <label htmlFor="demo-threshold" className="text-label uppercase text-text-secondary">
            {selectedMetric?.display_name ?? "Value"} at least
          </label>
          <input
            id="demo-threshold"
            type="number"
            value={threshold ?? ""}
            onChange={(e) => setThreshold(e.target.value === "" ? null : Number(e.target.value))}
            className="w-32 rounded-md border border-border bg-base px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
      </div>

      <p className="pt-4 text-body text-text-primary" role="status">
        {valuesResource.error
          ? null
          : valuesResource.loading || values === null
            ? "Loading live figures…"
            : matchedCount === null
              ? "Enter a value to see how many companies match."
              : `${matchedCount} of ${values.length} companies with this figure match.`}
      </p>

      {valuesResource.error ? (
        <p className="pt-2 text-body text-text-secondary">
          Live figures couldn&apos;t be loaded right now.
        </p>
      ) : null}

      {values && values.length > 0 ? (
        <>
          <div className="h-48 pt-4" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={buckets} margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
                <CartesianGrid stroke={colors["--color-elevated"]} strokeDasharray="2 4" vertical={false} />
                <XAxis
                  dataKey="label"
                  stroke={colors["--color-text-secondary"]}
                  tick={{ fill: colors["--color-text-secondary"], fontSize: 10 }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  stroke={colors["--color-text-secondary"]}
                  tick={{ fill: colors["--color-text-secondary"], fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={28}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: colors["--color-surface"],
                    border: `1px solid ${colors["--color-border"]}`,
                    borderRadius: "6px",
                    fontSize: "13px",
                  }}
                  labelStyle={{ color: colors["--color-text-primary"] }}
                  itemStyle={{ color: colors["--color-text-secondary"] }}
                  formatter={(value: number) => [`${value} companies`, "Count"]}
                />
                <Bar dataKey="count" isAnimationActive={false}>
                  {buckets.map((b, i) => (
                    <Cell
                      key={i}
                      fill={b.matches ? colors["--color-series-1"] : colors["--color-elevated"]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Text alternative for the chart -- WCAG 1.1.1, same discipline
              as ShareholdingTrend's AccessibleTable. */}
          <table className="sr-only">
            <caption>
              Distribution of {selectedMetric?.display_name ?? metric} across the Nifty 250
            </caption>
            <thead>
              <tr>
                <th scope="col">Range starting at</th>
                <th scope="col">Companies</th>
                <th scope="col">Matches current value</th>
              </tr>
            </thead>
            <tbody>
              {buckets.map((b, i) => (
                <tr key={i}>
                  <td>{b.label}</td>
                  <td>{b.count}</td>
                  <td>{b.matches ? "Yes" : "No"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </div>
  );
}
