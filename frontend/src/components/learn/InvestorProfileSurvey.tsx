"use client";

import Link from "next/link";
import React, { useState } from "react";

interface SurveyQuestion {
  id: number;
  question: string;
  subtitle: string;
  options: {
    label: string;
    description: string;
    points: number; // 1 (Defensive) to 4 (Aggressive Growth)
  }[];
}

const SURVEY_QUESTIONS: SurveyQuestion[] = [
  {
    id: 1,
    question: "What is your primary investment time horizon for this capital?",
    subtitle: "Your holding period dictates the amount of market volatility you can absorb.",
    options: [
      {
        label: "Under 1 year (Tactical / Liquid)",
        description: "Need capital preservation and quick liquidity with minimal capital volatility.",
        points: 1,
      },
      {
        label: "1 to 3 years (Medium Horizon)",
        description: "Looking for inflation-beating yields with moderate tolerance for market swings.",
        points: 2,
      },
      {
        label: "3 to 7 years (Core Compounding)",
        description: "Willing to ride out intermediate market drawdowns for solid capital growth.",
        points: 3,
      },
      {
        label: "7+ years (Long-Term Wealth Multiplier)",
        description: "Focused exclusively on multi-bagger terminal value through full economic cycles.",
        points: 4,
      },
    ],
  },
  {
    id: 2,
    question: "How do you react if your overall portfolio drops 20% during a market correction?",
    subtitle: "Behavioral discipline is the single biggest determinant of long-term alpha.",
    options: [
      {
        label: "Sell all or part of my portfolio to prevent further losses",
        description: "Capital preservation is paramount; significant paper drawdowns cause severe stress.",
        points: 1,
      },
      {
        label: "Feel nervous and pause all new investments until recovery",
        description: "Prefer defensive stocks with high dividend yields and strong balance sheets.",
        points: 2,
      },
      {
        label: "Hold patiently according to my long-term thesis",
        description: "Comfortable with cyclical swings and focused on 3-year fundamental trajectories.",
        points: 3,
      },
      {
        label: "Deploy additional cash into high-quality companies trading at steep discounts",
        description: "View market panic as prime accumulation opportunities for intrinsic value compounding.",
        points: 4,
      },
    ],
  },
  {
    id: 3,
    question: "What is your primary financial objective for equity allocations?",
    subtitle: "Aligning cash flow yield vs capital appreciation goals.",
    options: [
      {
        label: "Regular income and high dividend payouts",
        description: "Prefer cash dividend yields > 3% from mature public sector or utility leaders.",
        points: 1,
      },
      {
        label: "Steady capital preservation with modest growth (10-12% CAGR)",
        description: "Target large-cap Nifty 50 compounders with low debt and stable ROE.",
        points: 2,
      },
      {
        label: "High long-term capital compounding (15-18% CAGR)",
        description: "Target high-ROCE mid-caps, market share gainers, and operating margin expansions.",
        points: 3,
      },
      {
        label: "Aggressive alpha & multi-bagger breakout growth (20%+ CAGR)",
        description: "Willing to take calculated risks in small-caps, special turnarounds, and momentum breakouts.",
        points: 4,
      },
    ],
  },
  {
    id: 4,
    question: "How do you evaluate potential stock selections before investing?",
    subtitle: "Your analytical approach guides your ideal learning track.",
    options: [
      {
        label: "I rely on broad index funds or large-cap bluechips with zero debt",
        description: "Keep it simple and disciplined without active balance sheet modeling.",
        points: 1,
      },
      {
        label: "I check valuation multiples (P/E, P/B) and historical dividend records",
        description: "Value-conscious approach ensuring I never overpay for established businesses.",
        points: 2,
      },
      {
        label: "I dissect 10-year financials: DuPont ROE, Free Cash Flows & Beneish forensics",
        description: "Rigorous fundamental analysis with strict governance and cash flow validation.",
        points: 3,
      },
      {
        label: "I combine DCF intrinsic models with quantitative technical momentum & breakouts",
        description: "Full institutional mosaic: fundamentals, quantitative factor rules, and technical triggers.",
        points: 4,
      },
    ],
  },
  {
    id: 5,
    question: "What is your comfort level with small & mid-cap equity allocations?",
    subtitle: "Small-caps offer higher growth potential alongside sharper liquidity swings.",
    options: [
      {
        label: "0% (Exclusively Large-Caps & Index Leaders)",
        description: "Zero appetite for small-cap liquidity risk.",
        points: 1,
      },
      {
        label: "Up to 20% in proven Mid-Caps",
        description: "Balanced approach with large-cap core stability.",
        points: 2,
      },
      {
        label: "40% to 60% in high-growth Mid & Small-Caps",
        description: "Significant allocation to emerging sector champions.",
        points: 3,
      },
      {
        label: "70%+ in Small-Cap & Micro-Cap compounders",
        description: "Maximum growth tilt with high volatility endurance.",
        points: 4,
      },
    ],
  },
];

type ArchetypeResult = {
  title: string;
  badge: string;
  color: string;
  tagline: string;
  description: string;
  targetAllocation: { asset: string; pct: number; color: string }[];
  recommendedTrack: { id: string; title: string; link: string };
  screenerPreset: { name: string; dsl: string; href: string };
};

export function InvestorProfileSurvey() {
  const [currentStep, setCurrentStep] = useState<number>(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState<boolean>(false);

  const totalScore = Object.values(answers).reduce((sum, val) => sum + val, 0);

  const getArchetype = (score: number): ArchetypeResult => {
    if (score <= 8) {
      return {
        title: "Defensive Capital Preserver & Dividend Allocator",
        badge: "Conservative & Income",
        color: "text-gain-strong bg-gain-strong/10 border-gain-strong/30",
        tagline: "Focus on capital safety, high dividend yields, and zero balance-sheet distress.",
        description:
          "Your profile prioritizes low drawdown risk and regular cash flow generation. You compound wealth steadily by backing established large-cap leaders with bulletproof balance sheets.",
        targetAllocation: [
          { asset: "Large-Cap Nifty 50 Leaders", pct: 60, color: "bg-series-1" },
          { asset: "High-Yield Dividend Champions", pct: 25, color: "bg-series-2" },
          { asset: "Short-Duration Debt / Liquid", pct: 15, color: "bg-series-3" },
        ],
        recommendedTrack: {
          id: "foundations",
          title: "Track 1: Stock Market & Valuation Foundations",
          link: "#track-foundations",
        },
        screenerPreset: {
          name: "Large Cap Dividend Yielders",
          dsl: "Market Cap >= ₹50,000 Cr AND Dividend Yield >= 2.5% AND Debt to Equity < 0.5",
          href: "/screener?query=Market%20Cap%20%3E%3D%2050000%20AND%20Dividend%20Yield%20%3E%3D%202.5",
        },
      };
    }
    if (score <= 13) {
      return {
        title: "Quality Compounder & Intrinsic Value Allocator",
        badge: "Core Long-Term Wealth",
        color: "text-accent bg-accent/10 border-accent/30",
        tagline: "High-ROCE moats, consistent operating cash flows, and reasonable entry valuations.",
        description:
          "Your profile aligns with classical quality investing. You target businesses generating superior Return on Capital Employed (ROCE > 20%) that can reinvest cash flows at high rates of return.",
        targetAllocation: [
          { asset: "Quality Large-Cap Compounders", pct: 50, color: "bg-series-1" },
          { asset: "High-ROCE Mid-Cap Moats", pct: 35, color: "bg-series-2" },
          { asset: "Opportunistic Cash / Debt", pct: 15, color: "bg-series-3" },
        ],
        recommendedTrack: {
          id: "financial-mastery",
          title: "Track 2: Financial Statement & Margin Mastery",
          link: "#track-financial-mastery",
        },
        screenerPreset: {
          name: "High ROCE + FCF Compounders",
          dsl: "ROCE >= 20% AND ROE >= 18% AND Debt to Equity < 0.4 AND CFO > PAT",
          href: "/screener?query=ROCE%20%3E%3D%2020%20AND%20ROE%20%3E%3D%2018%20AND%20Debt%20to%20Equity%20%3C%200.4",
        },
      };
    }
    if (score <= 17) {
      return {
        title: "High-Growth Alpha & Forensic Disciplined Investor",
        badge: "Active Growth & Alpha",
        color: "text-series-4 bg-series-4/10 border-series-4/30",
        tagline: "Earnings acceleration, market share capture, and strict forensic red-flag screening.",
        description:
          "You aim for aggressive multi-year wealth compounding through high earnings growth, backed by strict forensic auditing (Altman Z''-Score & Beneish M-Score) to avoid corporate governance pitfalls.",
        targetAllocation: [
          { asset: "Emerging Mid & Small-Cap Leaders", pct: 55, color: "bg-series-1" },
          { asset: "Quality Large-Cap Anchors", pct: 35, color: "bg-series-2" },
          { asset: "Tactical Special Situations", pct: 10, color: "bg-series-3" },
        ],
        recommendedTrack: {
          id: "forensic-risk",
          title: "Track 3: Institutional Forensic & Risk Audit",
          link: "#track-forensic-risk",
        },
        screenerPreset: {
          name: "Accelerating Earnings + Clean Balance Sheet",
          dsl: "PAT Growth 3Y >= 20% AND ROCE >= 18% AND Piotroski F-Score >= 7",
          href: "/screener?query=PAT%20Growth%20%3E%3D%2020%20AND%20ROCE%20%3E%3D%2018",
        },
      };
    }
    return {
      title: "Quantitative Alpha & Multi-Factor Momentum Strategist",
      badge: "Maximum Alpha & Momentum",
      color: "text-loss-strong bg-loss-strong/10 border-loss-strong/30",
      tagline: "DCF intrinsic bounds merged with 50/200 DMA trend transitions and volume breakout triggers.",
      description:
        "You seek maximum capital appreciation through quantitative multi-factor models. You combine intrinsic valuation bounds with Relative Rotation Graphs (RRG) and volume-confirmed momentum.",
      targetAllocation: [
        { asset: "Momentum Breakout & Growth Stocks", pct: 60, color: "bg-series-1" },
        { asset: "High-Beta Mid-Cap Turnarounds", pct: 25, color: "bg-series-2" },
        { asset: "Hedging / Cash Float", pct: 15, color: "bg-series-3" },
      ],
      recommendedTrack: {
        id: "technical-momentum",
        title: "Track 5: Technical Momentum & Sector Rotation",
        link: "#track-technical-momentum",
      },
      screenerPreset: {
        name: "Golden Cross + 52W High Breakouts",
        dsl: "Price > 50 DMA AND 50 DMA > 200 DMA AND Volume Ratio >= 1.5",
        href: "/screener?query=Price%20%3E%2050DMA%20AND%20Volume%20Ratio%20%3E%3D%201.5",
      },
    };
  };

  const handleSelectOption = (questionId: number, points: number) => {
    const nextAnswers = { ...answers, [questionId]: points };
    setAnswers(nextAnswers);
    if (currentStep < SURVEY_QUESTIONS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      setSubmitted(true);
    }
  };

  const handleReset = () => {
    setAnswers({});
    setCurrentStep(0);
    setSubmitted(false);
  };

  const currentQ = SURVEY_QUESTIONS[currentStep];
  const archetype = getArchetype(totalScore);

  return (
    <div className="rounded-xl border border-border bg-surface p-6 sm:p-8 shadow-sm">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6 mb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="rounded-full bg-accent/10 px-2.5 py-0.5 text-label font-semibold text-accent">
              Interactive Diagnostic
            </span>
            <span className="text-label text-text-secondary">· 2 mins</span>
          </div>
          <h2 className="font-display text-section-heading text-text-primary">
            Investor Risk & Strategy Archetype Survey
          </h2>
          <p className="text-body text-text-secondary text-sm pt-1">
            Discover your behavioral risk profile, target asset allocation split, and customized Academy curriculum.
          </p>
        </div>
        {submitted ? (
          <button
            onClick={handleReset}
            className="rounded-md border border-border px-3.5 py-1.5 text-label font-medium text-text-secondary hover:text-text-primary hover:bg-elevated transition-colors self-start sm:self-auto press-scale"
          >
            ↺ Retake Survey
          </button>
        ) : (
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <span className="text-label font-mono text-text-secondary">
              Step {currentStep + 1} of {SURVEY_QUESTIONS.length}
            </span>
          </div>
        )}
      </div>

      {!submitted ? (
        <div>
          {/* Progress Bar */}
          <div className="h-1.5 w-full rounded-full bg-elevated mb-6 overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-300 rounded-full"
              style={{ width: `${((currentStep + 1) / SURVEY_QUESTIONS.length) * 100}%` }}
            />
          </div>

          {/* Question */}
          <div className="mb-6">
            <span className="text-label font-semibold uppercase text-accent">Question {currentQ.id}</span>
            <h3 className="font-display text-card-heading text-text-primary mt-1">{currentQ.question}</h3>
            <p className="text-body text-text-secondary text-sm mt-1">{currentQ.subtitle}</p>
          </div>

          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {currentQ.options.map((opt, idx) => {
              const isSelected = answers[currentQ.id] === opt.points;
              return (
                <button
                  key={idx}
                  onClick={() => handleSelectOption(currentQ.id, opt.points)}
                  className={`flex flex-col text-left p-4 rounded-lg border transition-all press-scale ${
                    isSelected
                      ? "border-accent bg-accent/5 ring-1 ring-accent"
                      : "border-border bg-base hover:border-border-strong hover:bg-elevated/40"
                  }`}
                >
                  <span className="font-display text-body font-medium text-text-primary mb-1">
                    {opt.label}
                  </span>
                  <span className="text-label text-text-secondary text-xs leading-relaxed">
                    {opt.description}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Navigation Controls */}
          <div className="flex items-center justify-between mt-6 pt-4 border-t border-border/40">
            <button
              onClick={() => setCurrentStep(Math.max(0, currentStep - 1))}
              disabled={currentStep === 0}
              className="text-label text-text-secondary hover:text-text-primary disabled:opacity-40 disabled:pointer-events-none transition-colors"
            >
              ← Previous
            </button>
            <span className="text-label text-text-secondary text-xs">
              Select an option to proceed
            </span>
          </div>
        </div>
      ) : (
        /* Results View */
        <div className="flex flex-col gap-6 animate-fade-in">
          <div className="rounded-lg border border-border bg-base p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className={`rounded-md px-2.5 py-1 text-label font-semibold border ${archetype.color}`}>
                  {archetype.badge}
                </span>
                <span className="text-label text-text-secondary font-mono">Total Score: {totalScore} / 20</span>
              </div>
              <h3 className="font-display text-hero text-text-primary font-bold">
                {archetype.title}
              </h3>
              <p className="text-body text-accent font-medium text-sm">
                &ldquo;{archetype.tagline}&rdquo;
              </p>
              <p className="text-body text-text-secondary text-sm max-w-2xl pt-1 leading-relaxed">
                {archetype.description}
              </p>
            </div>
          </div>

          {/* 3 Pillars Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Pillar 1: Asset Allocation Split */}
            <div className="rounded-lg border border-border bg-base p-5 flex flex-col justify-between">
              <div>
                <span className="text-label font-semibold text-text-secondary uppercase">Recommended Allocation</span>
                <h4 className="font-display text-card-heading text-text-primary mt-1 mb-4">Strategic Equity Mix</h4>
                <div className="space-y-3">
                  {archetype.targetAllocation.map((item, idx) => (
                    <div key={idx} className="space-y-1">
                      <div className="flex justify-between text-label text-xs">
                        <span className="text-text-secondary">{item.asset}</span>
                        <span className="font-semibold font-mono text-text-primary">{item.pct}%</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-elevated overflow-hidden">
                        <div
                          className={`h-full ${item.color} rounded-full`}
                          style={{ width: `${item.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Pillar 2: Curated Learning Path */}
            <div className="rounded-lg border border-border bg-base p-5 flex flex-col justify-between">
              <div>
                <span className="text-label font-semibold text-text-secondary uppercase">Target Curriculum</span>
                <h4 className="font-display text-card-heading text-text-primary mt-1 mb-2">Recommended Learning Track</h4>
                <p className="text-label text-text-secondary text-xs mb-4">
                  Master the exact financial and valuation frameworks customized for your risk profile.
                </p>
                <div className="rounded-md border border-accent/20 bg-accent/5 p-3.5 mb-4">
                  <span className="text-label font-semibold text-accent block">
                    {archetype.recommendedTrack.title}
                  </span>
                </div>
              </div>
              <a
                href={archetype.recommendedTrack.link}
                className="inline-flex items-center justify-center rounded-md bg-accent px-4 py-2 text-label font-medium text-accent-contrast hover:bg-accent-muted transition-colors press-scale"
              >
                Start Curriculum Track →
              </a>
            </div>

            {/* Pillar 3: Screener Preset */}
            <div className="rounded-lg border border-border bg-base p-5 flex flex-col justify-between">
              <div>
                <span className="text-label font-semibold text-text-secondary uppercase">Live Market Screener</span>
                <h4 className="font-display text-card-heading text-text-primary mt-1 mb-2">Tailored Screening Query</h4>
                <p className="text-label text-text-secondary text-xs mb-3">
                  Scan our 1,000-stock universe using rules aligned with your investor archetype.
                </p>
                <div className="rounded-md border border-border bg-elevated/50 p-3 font-mono text-xs text-text-secondary leading-relaxed mb-4">
                  {archetype.screenerPreset.dsl}
                </div>
              </div>
              <Link
                href={archetype.screenerPreset.href}
                className="inline-flex items-center justify-center rounded-md border border-border bg-elevated px-4 py-2 text-label font-medium text-text-primary hover:bg-elevated/80 transition-colors press-scale"
              >
                Run Matching Screen →
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
