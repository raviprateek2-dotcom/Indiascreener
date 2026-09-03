import type { Metadata } from "next";

import { BacktestStudio } from "@/components/backtest/BacktestStudio";
import { CustomFormulaEvaluator } from "@/components/CustomFormulaEvaluator";
import { Disclaimer } from "@/components/Disclaimer";

export const metadata: Metadata = {
  title: "Backtesting",
  description:
    "Backtest any screening strategy against historical prices — point-in-time, equal-weighted, rebalanced. Hypothetical and educational only.",
};

export default function BacktestPage() {
  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-8 px-6 py-10 lg:px-8 lg:py-14">
      <header className="flex flex-col gap-2 border-b border-border pb-6">
        <p className="font-mono text-xs uppercase tracking-widest text-accent">Research</p>
        <h1 className="font-display text-hero text-text-primary">Strategy Backtesting</h1>
        <p className="max-w-2xl text-body text-text-secondary">
          If you had run a screen periodically, bought its matches equal-weighted, and rebalanced —
          what would the returns have looked like? Every backtest is point-in-time (it only ever
          uses data that would have been known on the day), and every result carries its
          assumptions and limitations in plain sight.
        </p>
      </header>

      <BacktestStudio />

      {/* Point-in-Time Formula Expression DSL */}
      <CustomFormulaEvaluator />

      <Disclaimer />
    </main>
  );
}
