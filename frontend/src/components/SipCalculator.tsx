"use client";

/**
 * SIP & lumpsum calculator — BUILD_PLAN_V2 Prompt 19.
 *
 * **This is arithmetic, not a forecast.** Every number here is
 * `principal * (1 + rate)^years` (lumpsum) or the standard SIP annuity
 * formula (see lib/sipCalculator.ts) at whatever rate the person
 * dragging the slider chose -- never a rate this app suggests, expects,
 * or backs into from real market data. The header says so before any
 * number does, and the disclaimer repeats it, because "projected
 * value" without that framing reads exactly like a promise.
 *
 * Slider-driven per the prompt's own spec, with the numeric value
 * always shown alongside the slider -- a bare `<input type="range">`
 * with no visible value is unusable for anyone who needs a precise
 * figure, not just an approximate drag.
 */

import { useId, useMemo, useState } from "react";

import { Disclaimer } from "./Disclaimer";
import { SipGrowthChart } from "./SipGrowthChart";
import { formatIndianCurrencyScaled } from "@/lib/format";
import { buildGrowthSeries, stepUpSipFutureValue, inflationAdjustedValue } from "@/lib/sipCalculator";
import { useThemeColors } from "@/lib/useThemeColors";

type Mode = "sip" | "lumpsum";

const TOKENS = [
  "--color-series-1",
  "--color-series-3",
  "--color-text-secondary",
  "--color-elevated",
  "--color-surface",
  "--color-border",
  "--color-text-primary",
] as const;

const DEFAULTS = {
  sip: { amount: 10_000, rate: 12, years: 10, stepUp: 0, inflation: 6 },
  lumpsum: { amount: 100_000, rate: 10, years: 10, stepUp: 0, inflation: 6 },
};

function Slider({
  label,
  value,
  min,
  max,
  step,
  displayValue,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  displayValue: string;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-body text-text-primary">
          {label}
        </label>
        <span className="tabular-nums text-body font-medium text-text-primary">
          {displayValue}
        </span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="accent-accent h-2 w-full cursor-pointer rounded-lg bg-surface-muted"
      />
    </div>
  );
}

function ModeToggle({ value, onChange }: { value: Mode; onChange: (m: Mode) => void }) {
  const options: { key: Mode; label: string }[] = [
    { key: "sip", label: "SIP (monthly)" },
    { key: "lumpsum", label: "Lumpsum (one-time)" },
  ];
  return (
    <div role="tablist" aria-label="Investment mode" className="flex gap-1">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(option.key)}
            className={[
              "rounded px-3 py-1.5 text-label uppercase transition-colors",
              selected
                ? "bg-elevated text-text-primary"
                : "text-text-secondary hover:text-text-primary",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function SipCalculator() {
  const [mode, setMode] = useState<Mode>("sip");
  const [amount, setAmount] = useState(DEFAULTS.sip.amount);
  const [rate, setRate] = useState(DEFAULTS.sip.rate);
  const [years, setYears] = useState(DEFAULTS.sip.years);
  const [stepUp, setStepUp] = useState(DEFAULTS.sip.stepUp);
  const [inflation, setInflation] = useState(DEFAULTS.sip.inflation);
  const colors = useThemeColors(TOKENS);

  function handleModeChange(next: Mode) {
    setMode(next);
    setAmount(DEFAULTS[next].amount);
    setRate(DEFAULTS[next].rate);
    setYears(DEFAULTS[next].years);
  }

  const series = useMemo(() => {
    if (mode === "sip" && stepUp > 0) {
      return stepUpSipFutureValue(amount, rate, years, stepUp).growthSeries;
    }
    return buildGrowthSeries(mode, amount, rate, years);
  }, [mode, amount, rate, years, stepUp]);

  const final = series[series.length - 1];
  const growth = final.projectedValue - final.invested;
  const realPurchasingPower = inflationAdjustedValue(final.projectedValue, inflation, years);

  return (
    <section className="flex flex-col gap-6" aria-labelledby="sip-calculator-heading">
      <div className="flex flex-col gap-2">
        <h1
          id="sip-calculator-heading"
          className="font-display text-section-heading text-text-primary"
        >
          SIP &amp; lumpsum calculator
        </h1>
        <p className="text-body text-text-secondary">
          A plain compound-interest projection at a rate you choose — not a forecast, and not what any real investment is expected to return.
        </p>
      </div>

      <ModeToggle value={mode} onChange={handleModeChange} />

      <div className="flex flex-col gap-5 rounded-md border border-border bg-surface p-5">
        <Slider
          label={mode === "sip" ? "Monthly investment" : "Lumpsum amount"}
          value={amount}
          min={mode === "sip" ? 500 : 10_000}
          max={mode === "sip" ? 200_000 : 10_000_000}
          step={mode === "sip" ? 500 : 10_000}
          displayValue={formatIndianCurrencyScaled(amount)}
          onChange={setAmount}
        />
        <Slider
          label="Annual rate you're choosing to project at"
          value={rate}
          min={1}
          max={30}
          step={0.5}
          displayValue={`${rate}%`}
          onChange={setRate}
        />
        <Slider
          label="Duration"
          value={years}
          min={1}
          max={30}
          step={1}
          displayValue={`${years} year${years === 1 ? "" : "s"}`}
          onChange={setYears}
        />
        {mode === "sip" && (
          <Slider
            label="Annual Step-Up Contribution Increase"
            value={stepUp}
            min={0}
            max={25}
            step={1}
            displayValue={`${stepUp}% yearly`}
            onChange={setStepUp}
          />
        )}
        <Slider
          label="Expected Annual Inflation Rate"
          value={inflation}
          min={0}
          max={12}
          step={0.5}
          displayValue={`${inflation}%`}
          onChange={setInflation}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <dl className="rounded-md border border-border bg-surface p-4">
          <dt className="text-label uppercase text-text-secondary">Amount invested</dt>
          <dd className="pt-1 text-card-heading tabular-nums text-text-primary">
            {formatIndianCurrencyScaled(final.invested)}
          </dd>
        </dl>
        <dl className="rounded-md border border-border bg-surface p-4">
          <dt className="text-label uppercase text-text-secondary">Projected growth</dt>
          <dd className="pt-1 text-card-heading tabular-nums text-text-primary">
            {formatIndianCurrencyScaled(growth)}
          </dd>
        </dl>
        <dl className="rounded-md border border-accent bg-surface p-4">
          <dt className="text-label uppercase text-text-secondary">Projected value</dt>
          <dd className="pt-1 text-card-heading tabular-nums text-text-primary">
            {formatIndianCurrencyScaled(final.projectedValue)}
          </dd>
        </dl>
        <dl className="rounded-md border border-emerald-500/40 bg-surface p-4">
          <dt className="text-label uppercase text-emerald-400">Real Value (Inflation-Adjusted)</dt>
          <dd className="pt-1 text-card-heading tabular-nums text-emerald-400">
            {formatIndianCurrencyScaled(realPurchasingPower)}
          </dd>
        </dl>
      </div>

      <SipGrowthChart series={series} colors={colors} />

      {/* Text alternative for the chart, same discipline as every other
          chart on this site (docs/DESIGN_SYSTEM.md). */}
      <table className="sr-only">
        <caption>Amount invested vs. projected value, by year</caption>
        <thead>
          <tr>
            <th scope="col">Year</th>
            <th scope="col">Amount invested</th>
            <th scope="col">Projected value</th>
          </tr>
        </thead>
        <tbody>
          {series.map((point) => (
            <tr key={point.year}>
              <th scope="row">{point.year}</th>
              <td>{formatIndianCurrencyScaled(point.invested)}</td>
              <td>{formatIndianCurrencyScaled(point.projectedValue)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <Disclaimer text="This is an arithmetic projection at a rate you chose, computed with plain compound interest — not a forecast, not a promise of return, and not investment advice. Real returns vary and can be negative. Consult a SEBI-registered investment adviser before making investment decisions." />
    </section>
  );
}
