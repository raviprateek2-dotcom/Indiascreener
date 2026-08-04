import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { describeCondition } from "../AlertsList";
import { RuleBuilder, ruleToCondition, type Rule } from "../RuleBuilder";
import type { ScreenerMetric } from "@/lib/types";

const METRICS: ScreenerMetric[] = [
  { name: "close", display_name: "Price", unit: "₹", category: "technical" },
  { name: "pe", display_name: "P/E", unit: "x", category: "valuation" },
  { name: "rsi_14", display_name: "RSI (14)", unit: "", category: "technical" },
];

const OPERATORS = ["lt", "lte", "gt", "gte", "eq", "neq", "between"];

function rule(overrides: Partial<Rule> = {}): Rule {
  return { metric: "close", operator: "lt", value: "1000", value2: "", ...overrides };
}

describe("RuleBuilder", () => {
  it("offers exactly the metrics the server sent, and nothing else", () => {
    // Hardcoding a metric list here is the drift the /screener/metrics
    // endpoint exists to prevent: the UI must not be able to offer
    // something the evaluator would reject.
    render(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={rule()}
        onChange={vi.fn()}
      />,
    );
    const options = screen.getAllByRole("option");
    const metricNames = options
      .map((o) => o.textContent)
      .filter((label) => METRICS.some((m) => m.display_name === label));
    expect(metricNames).toEqual(["Price", "P/E", "RSI (14)"]);
  });

  it("has no free-text expression field", () => {
    // Rule 3: a formula box is the thing a structured builder replaces.
    render(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={rule()}
        onChange={vi.fn()}
      />,
    );
    const textInputs = screen
      .getAllByRole("spinbutton")
      .concat(screen.queryAllByRole("textbox"));
    // The only free input is numeric.
    expect(screen.queryAllByRole("textbox")).toHaveLength(0);
    expect(textInputs.length).toBeGreaterThan(0);
  });

  it("reveals a second bound only for 'between'", () => {
    const { rerender } = render(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={rule()}
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByLabelText(/^to/i)).not.toBeInTheDocument();

    rerender(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={rule({ operator: "between" })}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/^from/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^to/i)).toBeInTheDocument();
  });

  it("shows the metric's unit so the number isn't ambiguous", () => {
    render(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={rule({ metric: "pe" })}
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByLabelText(/value \(x\)/i)).toBeInTheDocument();
  });

  it("reports the change rather than mutating the rule it was given", () => {
    const onChange = vi.fn();
    const original = rule();
    render(
      <RuleBuilder
        metrics={METRICS}
        operators={OPERATORS}
        rule={original}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText(/metric/i), { target: { value: "pe" } });
    expect(onChange).toHaveBeenCalledWith({ ...original, metric: "pe" });
    expect(original.metric).toBe("close");
  });
});

describe("ruleToCondition", () => {
  it("builds the shape the backend parser expects", () => {
    expect(ruleToCondition(rule())).toEqual({
      condition: { type: "metric", metric: "close", operator: "lt", value: 1000 },
    });
  });

  it("refuses an empty value rather than sending NaN", () => {
    expect(ruleToCondition(rule({ value: "" }))).toEqual({
      error: expect.stringContaining("number"),
    });
  });

  it("refuses a reversed 'between' range", () => {
    // The server rejects this too; catching it here saves a round trip
    // and says something more specific than a 422.
    const result = ruleToCondition(
      rule({ operator: "between", value: "200", value2: "100" }),
    );
    expect(result).toEqual({ error: expect.stringContaining("lower value") });
  });

  it("sends 'between' as a two-element array", () => {
    expect(
      ruleToCondition(rule({ operator: "between", value: "100", value2: "200" })),
    ).toEqual({
      condition: {
        type: "metric",
        metric: "close",
        operator: "between",
        value: [100, 200],
      },
    });
  });
});

describe("describeCondition", () => {
  it("states the condition without advising on it", () => {
    const described = describeCondition(
      { type: "metric", metric: "close", operator: "lt", value: 1000 },
      METRICS,
    );
    expect(described).toBe("Price is below 1000 ₹");
    for (const word of ["buy", "sell", "should", "recommend"]) {
      expect(described.toLowerCase()).not.toContain(word);
    }
  });

  it("describes a corporate-action condition in its own terms", () => {
    expect(
      describeCondition(
        { type: "corporate_action", action_type: "Dividend", days_before: 3 },
        METRICS,
      ),
    ).toBe("Dividend within 3 days");
  });

  it("falls back to the raw metric name if the registry lacks it", () => {
    // A retired metric shouldn't render as "undefined" on an alert the
    // user can still see and delete.
    const described = describeCondition(
      { type: "metric", metric: "retired_metric", operator: "gt", value: 5 },
      METRICS,
    );
    expect(described).toContain("retired_metric");
  });
});
