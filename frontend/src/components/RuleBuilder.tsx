"use client";

/**
 * One metric/operator/value rule -- BUILD_PLAN.md Prompt 4's "shared
 * visual rule builder ... not a free-text formula box".
 *
 * Shared is the operative word: this is the alerts condition editor
 * today and the screener's rule row tomorrow. Two separate builders
 * would be two chances to offer something the evaluator rejects.
 *
 * **The metric list comes from the server**, from the same METRICS
 * registry the evaluator enforces (GET /screener/metrics). Nothing here
 * hardcodes a metric name, so a metric added or retired on the backend
 * changes this UI without anyone editing it. That is rule 3's "one
 * whitelist, in one place" carried through to the interface.
 *
 * A free-text formula box is exactly what rule 3 exists to prevent, so
 * the value field is the only free input and it is `type="number"`.
 */

import { MetricLabel } from "@/components/MetricLabel";
import type { ScreenerMetric } from "@/lib/types";

// Rendered wording for the operator vocabulary the server sends. Unknown
// operators fall back to their raw name rather than being dropped: if the
// backend gains one, showing it awkwardly beats hiding a capability.
const OPERATOR_WORDS: Record<string, string> = {
  lt: "is below",
  lte: "is at or below",
  gt: "is above",
  gte: "is at or above",
  eq: "equals",
  neq: "does not equal",
  between: "is between",
};

export type Rule = {
  metric: string;
  operator: string;
  value: string;
  /** Second bound, used only when operator is "between". */
  value2: string;
};

export function RuleBuilder({
  metrics,
  operators,
  rule,
  onChange,
  idPrefix = "rule",
}: {
  metrics: ScreenerMetric[];
  operators: string[];
  rule: Rule;
  onChange: (next: Rule) => void;
  idPrefix?: string;
}) {
  const selected = metrics.find((m) => m.name === rule.metric);
  const isBetween = rule.operator === "between";

  return (
    <div className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${idPrefix}-metric`}
          className="text-label uppercase text-text-secondary"
        >
          Metric
        </label>
        <div className="flex items-center gap-1.5">
          <select
            id={`${idPrefix}-metric`}
            value={rule.metric}
            onChange={(e) => onChange({ ...rule, metric: e.target.value })}
            className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
          >
            {metrics.map((metric) => (
              <option key={metric.name} value={metric.name}>
                {metric.display_name}
              </option>
            ))}
          </select>
          {/* A popover can't live inside an <option>, so the definition
              affordance sits beside the select and describes whichever
              metric is currently chosen -- see MetricLabel's showLabel doc. */}
          {selected ? (
            <MetricLabel metric={selected.name} label={selected.display_name} showLabel={false} />
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${idPrefix}-operator`}
          className="text-label uppercase text-text-secondary"
        >
          Condition
        </label>
        <select
          id={`${idPrefix}-operator`}
          value={rule.operator}
          onChange={(e) => onChange({ ...rule, operator: e.target.value })}
          className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
        >
          {operators.map((operator) => (
            <option key={operator} value={operator}>
              {OPERATOR_WORDS[operator] ?? operator}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label
          htmlFor={`${idPrefix}-value`}
          className="text-label uppercase text-text-secondary"
        >
          {isBetween ? "From" : "Value"}
          {selected?.unit ? ` (${selected.unit})` : ""}
        </label>
        <input
          id={`${idPrefix}-value`}
          type="number"
          inputMode="decimal"
          step="any"
          value={rule.value}
          onChange={(e) => onChange({ ...rule, value: e.target.value })}
          className="w-32 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
        />
      </div>

      {isBetween ? (
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor={`${idPrefix}-value2`}
            className="text-label uppercase text-text-secondary"
          >
            To{selected?.unit ? ` (${selected.unit})` : ""}
          </label>
          <input
            id={`${idPrefix}-value2`}
            type="number"
            inputMode="decimal"
            step="any"
            value={rule.value2}
            onChange={(e) => onChange({ ...rule, value2: e.target.value })}
            className="w-32 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
          />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Turns a rule into the node shape the backend parses, or returns a
 * reason it can't.
 *
 * `nodeType` is the one place the two DSLs differ. The alerts parser
 * discriminates on `type: "metric"` (because it also accepts
 * `"corporate_action"`), while the screener's uses `type: "condition"`
 * (because it also accepts `"group"`). Metric names, operators and value
 * shapes are identical, which is why one builder serves both — but the
 * wrapper is not, and silently emitting the wrong one produces a 422
 * that reads like a validation bug.
 *
 * Validation happens here *and* on the server. This copy exists to give
 * immediate feedback, never to be the only check: `parse_condition` and
 * `parse_query` remain the authorities.
 */
export function ruleToCondition(
  rule: Rule,
  nodeType: "metric" | "condition" = "metric",
): { condition: object } | { error: string } {
  const value = Number(rule.value);
  if (rule.value.trim() === "" || Number.isNaN(value)) {
    return { error: "Enter a number to compare against." };
  }

  if (rule.operator === "between") {
    const upper = Number(rule.value2);
    if (!rule.value2 || rule.value2.trim() === "" || Number.isNaN(upper)) {
      return { error: "A 'between' rule needs both a lower and an upper value." };
    }
    if (value > upper) {
      return { error: "The lower value must not be greater than the upper one." };
    }
    return {
      condition: {
        type: nodeType,
        metric: rule.metric,
        operator: "between",
        value: [value, upper],
      },
    };
  }

  return {
    condition: {
      type: nodeType,
      metric: rule.metric,
      operator: rule.operator,
      value,
    },
  };
}
