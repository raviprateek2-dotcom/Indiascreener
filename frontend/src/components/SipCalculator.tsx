"use client";

/**
 * Institutional Wealth Compounder & Step-Up SIP Scenario Planner
 *
 * Provides forward compounding (SIP / Lumpsum), reverse goal target planning,
 * FY26 LTCG Section 112A tax impact modeling, inflation discounting,
 * and complete year-by-year schedule export.
 */

import { useId, useMemo, useState } from "react";
import { Download } from "lucide-react";
import { Disclaimer } from "./Disclaimer";
import { SipGrowthChart } from "./SipGrowthChart";
import { formatIndianCurrencyScaled } from "@/lib/format";
import { buildGrowthSeries, stepUpSipFutureValue, inflationAdjustedValue } from "@/lib/sipCalculator";
import { useThemeColors } from "@/lib/useThemeColors";

type Mode = "sip" | "lumpsum" | "target";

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
  target: { targetAmount: 10_000_000, rate: 12, years: 10, stepUp: 10, inflation: 6 },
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
    { key: "target", label: "Target Wealth Goal" },
  ];
  return (
    <div role="tablist" aria-label="Investment mode" className="flex flex-wrap gap-1.5 p-1 rounded-xl bg-surface-muted/30 border border-border/60">
      {options.map((option) => {
        const selected = value === option.key;
        return (
          <button
            key={option.key}
            role="tab"
            type="button"
            aria-selected={selected}
            onClick={() => onChange(option.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all press-scale ${
              selected
                ? "bg-accent text-accent-contrast shadow-sm"
                : "text-text-secondary hover:text-text-primary"
            }`}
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
  const [targetAmount, setTargetAmount] = useState(DEFAULTS.target.targetAmount);
  const [rate, setRate] = useState(DEFAULTS.sip.rate);
  const [years, setYears] = useState(DEFAULTS.sip.years);
  const [stepUp, setStepUp] = useState(DEFAULTS.sip.stepUp);
  const [inflation, setInflation] = useState(DEFAULTS.sip.inflation);
  const [showSchedule, setShowSchedule] = useState(false);
  const colors = useThemeColors(TOKENS);

  function handleModeChange(next: Mode) {
    setMode(next);
    if (next === "target") {
      setRate(DEFAULTS.target.rate);
      setYears(DEFAULTS.target.years);
      setStepUp(DEFAULTS.target.stepUp);
    } else {
      setAmount(DEFAULTS[next].amount);
      setRate(DEFAULTS[next].rate);
      setYears(DEFAULTS[next].years);
    }
  }

  // If in Target mode, calculate required initial monthly SIP
  const computedSipAmount = useMemo(() => {
    if (mode !== "target") return amount;
    const unitResult = stepUpSipFutureValue(1000, rate, years, stepUp);
    if (unitResult.futureValue <= 0) return 1000;
    const ratio = targetAmount / unitResult.futureValue;
    return Math.round(1000 * ratio);
  }, [mode, amount, targetAmount, rate, years, stepUp]);

  const effectiveAmount = mode === "target" ? computedSipAmount : amount;

  const series = useMemo(() => {
    if (mode === "lumpsum") {
      return buildGrowthSeries("lumpsum", effectiveAmount, rate, years);
    }
    if (stepUp > 0) {
      return stepUpSipFutureValue(effectiveAmount, rate, years, stepUp).growthSeries;
    }
    return buildGrowthSeries("sip", effectiveAmount, rate, years);
  }, [mode, effectiveAmount, rate, years, stepUp]);

  const final = series[series.length - 1];
  const growth = final.projectedValue - final.invested;
  const realPurchasingPower = inflationAdjustedValue(final.projectedValue, inflation, years);

  // FY26 LTCG Tax calculation: ₹1.25L exemption, 12.5% tax on excess capital gains
  const taxableGains = Math.max(0, growth - 125_000);
  const estimatedLtcgTax = taxableGains * 0.125;
  const netPostTaxValue = Math.max(final.invested, final.projectedValue - estimatedLtcgTax);

  const handleExportCsv = () => {
    const headers = [
      "Year",
      "Cumulative_Invested",
      "Gross_Projected_Value",
      "Capital_Gains",
      "Real_Purchasing_Power",
    ];

    const rows = series.map((pt) => {
      const g = pt.projectedValue - pt.invested;
      const real = inflationAdjustedValue(pt.projectedValue, inflation, pt.year);
      return [pt.year, pt.invested, pt.projectedValue, g, real];
    });

    const csvContent =
      "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map((e) => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `wealth-compounding-schedule-${years}y.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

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

      <div className="flex flex-col gap-5 rounded-2xl border border-border bg-surface p-5 sm:p-6 shadow-sm">
        {mode === "target" ? (
          <Slider
            label="Target Wealth Goal"
            value={targetAmount}
            min={1_000_000}
            max={100_000_000}
            step={500_000}
            displayValue={formatIndianCurrencyScaled(targetAmount)}
            onChange={setTargetAmount}
          />
        ) : (
          <Slider
            label={mode === "sip" ? "Monthly investment" : "Lumpsum amount"}
            value={amount}
            min={mode === "sip" ? 500 : 10_000}
            max={mode === "sip" ? 200_000 : 10_000_000}
            step={mode === "sip" ? 500 : 10_000}
            displayValue={formatIndianCurrencyScaled(amount)}
            onChange={setAmount}
          />
        )}

        <Slider
          label="Expected Annual Return Rate (CAGR)"
          value={rate}
          min={1}
          max={30}
          step={0.5}
          displayValue={`${rate}%`}
          onChange={setRate}
        />

        <Slider
          label="Investment Horizon Duration"
          value={years}
          min={1}
          max={30}
          step={1}
          displayValue={`${years} year${years === 1 ? "" : "s"}`}
          onChange={setYears}
        />

        {mode !== "lumpsum" && (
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

      {mode === "target" && (
        <div className="p-4 rounded-xl bg-accent/10 border border-accent/30 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-accent uppercase tracking-wider">Required Monthly Contribution:</span>
            <div className="text-xl sm:text-2xl font-mono font-black text-text-primary mt-0.5">
              {formatIndianCurrencyScaled(computedSipAmount)} / month
            </div>
          </div>
          <span className="text-xs text-text-secondary">
            Starting with {stepUp}% annual step-up over {years} years to achieve {formatIndianCurrencyScaled(targetAmount)}.
          </span>
        </div>
      )}

      {/* Primary KPI Metrics Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <dl className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <dt className="text-label uppercase text-text-secondary">Amount invested</dt>
          <dd className="pt-1 text-card-heading font-mono tabular-nums text-text-primary font-bold">
            {formatIndianCurrencyScaled(final.invested)}
          </dd>
        </dl>

        <dl className="rounded-xl border border-border bg-surface p-4 shadow-xs">
          <dt className="text-label uppercase text-text-secondary">Projected growth</dt>
          <dd className="pt-1 text-card-heading font-mono tabular-nums text-text-primary font-bold">
            {formatIndianCurrencyScaled(growth)}
          </dd>
        </dl>

        <dl className="rounded-xl border border-accent bg-surface p-4 shadow-xs">
          <dt className="text-label uppercase text-accent font-semibold">Projected value</dt>
          <dd className="pt-1 text-card-heading font-mono tabular-nums text-text-primary font-black">
            {formatIndianCurrencyScaled(final.projectedValue)}
          </dd>
        </dl>

        <dl className="rounded-xl border border-gain/40 bg-surface p-4 shadow-xs">
          <dt className="text-label uppercase text-gain font-semibold">Real Value (Inflation-Adjusted)</dt>
          <dd className="pt-1 text-card-heading font-mono tabular-nums text-gain font-black">
            {formatIndianCurrencyScaled(realPurchasingPower)}
          </dd>
        </dl>
      </div>

      {/* Indian FY26 Section 112A Tax Impact Card */}
      <div className="p-4 rounded-xl border border-border/70 bg-surface-muted/20 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-xs font-bold text-text-primary flex items-center gap-1.5">
            FY26 Indian Capital Gains Tax Impact (Sec 112A)
          </span>
          <span className="text-xs text-text-secondary">
            Estimated 12.5% LTCG on equity gains above ₹1.25 Lakh exemption: <strong>{formatIndianCurrencyScaled(estimatedLtcgTax)}</strong>
          </span>
        </div>
        <div className="text-right">
          <span className="text-[11px] text-text-secondary uppercase">Net Post-Tax In-Hand:</span>
          <div className="text-lg font-mono font-bold text-text-primary">
            {formatIndianCurrencyScaled(netPostTaxValue)}
          </div>
        </div>
      </div>

      <SipGrowthChart series={series} colors={colors} />

      {/* Schedule Table Toggle & CSV Export */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setShowSchedule(!showSchedule)}
            className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
          >
            {showSchedule ? "▼ Hide Annual Compounding Schedule" : "▶ View Year-by-Year Compounding Schedule"}
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-semibold text-text-secondary hover:text-text-primary hover:border-text-secondary/40 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export Schedule CSV
          </button>
        </div>

        {showSchedule && (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full border-collapse text-xs text-right text-table-cell">
              <thead>
                <tr className="border-b border-border bg-base/50 text-text-secondary uppercase text-[11px]">
                  <th className="text-left py-2.5 px-3 font-semibold">Year</th>
                  <th className="py-2.5 px-3 font-semibold">Cumulative Invested</th>
                  <th className="py-2.5 px-3 font-semibold">Gains Earned</th>
                  <th className="py-2.5 px-3 font-semibold">Projected Value</th>
                  <th className="py-2.5 px-3 font-semibold">Inflation-Adjusted Value</th>
                </tr>
              </thead>
              <tbody>
                {series.map((pt) => {
                  const g = pt.projectedValue - pt.invested;
                  const real = inflationAdjustedValue(pt.projectedValue, inflation, pt.year);
                  return (
                    <tr key={pt.year} className="border-b border-border/40 last:border-b-0 hover:bg-base/30 transition-colors">
                      <td className="text-left py-2 px-3 font-bold text-text-primary">
                        Year {pt.year}
                      </td>
                      <td className="py-2 px-3 font-mono text-text-secondary">
                        {formatIndianCurrencyScaled(pt.invested)}
                      </td>
                      <td className="py-2 px-3 font-mono text-gain font-semibold">
                        {formatIndianCurrencyScaled(g)}
                      </td>
                      <td className="py-2 px-3 font-mono text-text-primary font-bold">
                        {formatIndianCurrencyScaled(pt.projectedValue)}
                      </td>
                      <td className="py-2 px-3 font-mono text-text-secondary">
                        {formatIndianCurrencyScaled(real)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Screen Reader Table -- sr-only on the wrapping <div>, not the
          <table> (height:1px is a minimum on display:table, so the table
          would keep full height and extend page scroll; see
          ValuationHistory's AccessibleTable). */}
      <div className="sr-only">
        <table>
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
      </div>

      <Disclaimer text="This is an arithmetic projection at a rate you chose, computed with plain compound interest — not a forecast, not a promise of return, and not investment advice. Real returns vary and can be negative. Consult a SEBI-registered investment adviser before making investment decisions." />
    </section>
  );
}
