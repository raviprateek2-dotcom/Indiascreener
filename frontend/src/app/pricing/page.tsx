"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Lightbulb } from "lucide-react";

import { useSession } from "@/components/SessionProvider";
import { Disclaimer } from "@/components/Disclaimer";
import { useSubscription } from "@/lib/subscription";
import { ApiError, createCheckout, verifyLifetime } from "@/lib/session";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type BillingCycle = "monthly" | "semi_annual" | "annual" | "lifetime";

interface PricingPlan {
  id: BillingCycle;
  name: string;
  badge?: string;
  price: number;
  // Anchor price shown struck-through beside the real price (e.g. was ₹500).
  originalPrice?: number;
  periodLabel: string;
  subtext: string;
  savingsPill?: string;
  features: string[];
  ctaText: string;
  featured?: boolean;
}

const PLANS: PricingPlan[] = [
  {
    id: "monthly",
    name: "Pro Monthly",
    price: 299,
    originalPrice: 500,
    periodLabel: "/month",
    subtext: "Billed monthly. Cancel anytime.",
    savingsPill: "Launch offer · 40% off",
    features: [
      "Full 1,000+ Indian stock screener",
      "All 14+ real-time technical scanners",
      "DuPont 3-stage ROE & Wall St Cash Flow cascades",
      "Up to 100 custom fundamental/technical alerts",
      "Unlimited watchlists & screen saves",
      "Clean unwatermarked CSV/Excel data exports",
      "Daily EOD data sync with priority refresh",
    ],
    ctaText: "Start 14-Day Free Trial",
  },
  {
    id: "semi_annual",
    name: "Pro 6 Months",
    badge: "Save 16%",
    price: 1499,
    periodLabel: "/6 months (₹250/mo)",
    subtext: "Billed semi-annually (GST incl.)",
    savingsPill: "Save ₹295 vs Monthly",
    features: [
      "Everything in Pro Monthly",
      "6-Month full terminal access",
      "10-Year historical financial model spreadsheets",
      "Commodity-to-equity impact sensitivities",
      "Advanced multi-factor DSL query builder",
      "Institutional ownership & smart-money matrix",
      "Priority email support",
    ],
    ctaText: "Get 6 Months Pro",
  },
  {
    id: "annual",
    name: "Pro 1 Year",
    badge: "Best Value · Save 30%",
    featured: true,
    price: 2499,
    periodLabel: "/year (₹208/mo)",
    subtext: "Billed annually. 2 Months Free included.",
    savingsPill: "Save ₹1,089 vs Monthly",
    features: [
      "Everything in Pro 6 Months",
      "Full 1-Year access with 2 months FREE",
      "Instant 1-click PDF institutional dossier builder",
      "DCF intrinsic valuation sensitivity matrices",
      "Full forensic Piotroski & Altman Z-Score models",
      "Forensic accounting red-flag audit suite",
      "VIP priority feature request access",
    ],
    ctaText: "Get 1 Year (Best Value)",
  },
];

const LIFETIME_TIER = {
  name: "Founding Member (Lifetime)",
  badge: "Founding Member · Lifetime Terminal Access",
  price: 11000,
  subtext: "One-time payment forever. No renewals. Ever.",
  features: [
    "Permanent Lifetime Access to all Pro features",
    "All future platform updates & modules included at ₹0",
    "Exclusive Founding Member Terminal Access & Verified Badge",
    "Private direct Discord & WhatsApp analyst lounge",
    "Early access to Beta features (AI Research Copilot)",
    "Priority server compute & instant query execution",
  ],
  ctaText: "Join as Lifetime Founding Member",
};

const MATRIX_CATEGORIES = [
  {
    name: "Core Screener & Technicals",
    items: [
      { feature: "Listed Stock Universe", free: "1,000+ Stocks", pro: "1,000+ Stocks", lifetime: "1,000+ Stocks" },
      { feature: "Technical Scanners", free: "3 Basic Scanners", pro: "All 14+ Advanced Scanners", lifetime: "All 14+ Scanners + Custom Scans" },
      { feature: "Moving Averages (SMA/EMA)", free: "Basic (50/200)", pro: "SMA 50/200, EMA 20/50/200, Bollinger", lifetime: "Full Multi-Timeframe Suite" },
      { feature: "RSI-14 & MACD Sub-Panes", free: "Limited", pro: "Real-Time Interactive", lifetime: "Real-Time Interactive" },
    ],
  },
  {
    name: "Financial Analysis & Forensics",
    items: [
      { feature: "Historical Financials Depth", free: "3 Years", pro: "10 Years Audited", lifetime: "10 Years + Full History" },
      { feature: "Wall Street Cash Flow & FCF Waterfall", free: "Basic Summary", pro: "Complete 3-Stage Cascade", lifetime: "Complete 3-Stage Cascade" },
      { feature: "DuPont 3-Stage ROE Factor Model", free: "Summary Only", pro: "Full Factor Decomposition", lifetime: "Full Factor Decomposition" },
      { feature: "Forensic Checks (Piotroski & Altman)", free: "Score Only", pro: "Itemized 9-Point Audit", lifetime: "Itemized 9-Point Audit" },
      { feature: "Promoter Pledge Encumbrance Gauge", free: "Flag Only", pro: "Full Risk Tier Analysis", lifetime: "Full Risk Tier Analysis" },
    ],
  },
  {
    name: "Alerts, Watchlists & Exports",
    items: [
      { feature: "Active Watchlist Items", free: "Up to 20 Stocks", pro: "Unlimited", lifetime: "Unlimited Multi-Lists" },
      { feature: "Real-Time Threshold Alerts", free: "3 Alerts", pro: "Up to 100 Alerts", lifetime: "Unlimited Alerts" },
      { feature: "Custom Screen DSL Queries", free: "3 Saved Screens", pro: "Unlimited Screens", lifetime: "Unlimited Screens" },
      { feature: "Excel (.xlsx) / CSV Financial Models", free: "Watermarked", pro: "Clean Institutional .xlsx", lifetime: "Clean Institutional .xlsx" },
      { feature: "1-Click PDF Research Dossier", free: "✕", pro: "✓ Instant Memo", lifetime: "✓ Instant Memo + Custom Logo" },
    ],
  },
];

function CheckIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 text-gain-strong" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function PricingPage() {
  const session = useSession();
  const { isPro, isTrialActive, trialDaysLeft } = useSubscription();
  const router = useRouter();
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>("annual");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignedIn = session.status === "signed-in";

  async function handleSubscribe(planId: BillingCycle) {
    if (!isSignedIn) {
      router.push("/signup");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await createCheckout(planId);
      const base = {
        key: result.razorpay_key_id,
        name: "TheScreener",
        modal: { ondismiss: () => setLoading(false) },
      };

      if (result.mode === "order") {
        // One-time Lifetime payment: verify the signed success callback on the
        // server before granting access, so the amount can't be tampered.
        const options = {
          ...base,
          order_id: result.order_id,
          amount: result.amount,
          currency: result.currency ?? "INR",
          description: "TheScreener Lifetime — Founding Member",
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              await verifyLifetime({
                razorpay_order_id: resp.razorpay_order_id,
                razorpay_payment_id: resp.razorpay_payment_id,
                razorpay_signature: resp.razorpay_signature,
              });
              router.push("/billing?success=1");
            } catch {
              setError("Payment received but activation failed — please contact support.");
              setLoading(false);
            }
          },
        };
        new window.Razorpay(options).open();
      } else {
        const options = {
          ...base,
          subscription_id: result.subscription_id,
          description: `Pro Plan — ${planId.toUpperCase()}`,
          handler: () => router.push("/billing?success=1"),
        };
        new window.Razorpay(options).open();
      }
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start checkout. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-10 lg:py-16 flex flex-col gap-12">
      {/* Top Header */}
      <div className="text-center max-w-3xl mx-auto flex flex-col gap-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/30 text-xs font-bold text-accent self-center">
          <span>INSTITUTIONAL PRICING FOR INDIAN TRADERS &amp; INVESTORS</span>
        </div>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-extrabold text-text-primary">
          Invest with clarity. Zero noise.
        </h1>
        <p className="text-sm sm:text-base text-text-secondary leading-relaxed">
          Start with a 14-day free trial. No credit card required. Upgrade for 6 months, 1 year, or secure a Lifetime Founding Member pass.
        </p>

        {/* Billing Frequency Selector */}
        <div className="mt-4 inline-flex items-center gap-1.5 p-1.5 rounded-xl bg-surface border border-border/80 self-center shadow-xs">
          <button
            type="button"
            onClick={() => setSelectedCycle("monthly")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all press-scale ${
              selectedCycle === "monthly"
                ? "bg-elevated text-text-primary shadow-xs border border-border"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            Monthly (₹299)
          </button>
          <button
            type="button"
            onClick={() => setSelectedCycle("semi_annual")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all press-scale ${
              selectedCycle === "semi_annual"
                ? "bg-elevated text-text-primary shadow-xs border border-border"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            6 Months (Save 16%)
          </button>
          <button
            type="button"
            onClick={() => setSelectedCycle("annual")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all press-scale ${
              selectedCycle === "annual"
                ? "bg-accent text-accent-contrast shadow-sm font-bold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            1 Year (Save 30% · 2 Mo Free)
          </button>
          <button
            type="button"
            onClick={() => setSelectedCycle("lifetime")}
            className={`px-3 sm:px-4 py-2 rounded-lg text-xs font-semibold transition-all press-scale ${
              selectedCycle === "lifetime"
                ? "bg-series-4 text-white shadow-sm font-bold"
                : "text-text-secondary hover:text-text-primary"
            }`}
          >
            👑 Lifetime
          </button>
        </div>
      </div>

      {/* Free Tier + 3 Main Subscription Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Free Plan Card */}
        <div className="holo-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between border border-border/80 bg-surface">
          <div>
            <h3 className="font-display text-xl font-bold text-text-primary">Free Community</h3>
            <p className="text-xs text-text-secondary mt-1">For casual market observers</p>
            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-3xl sm:text-4xl font-mono font-extrabold text-text-primary">₹0</span>
              <span className="text-xs text-text-secondary">/forever</span>
            </div>
            <p className="text-xs text-text-secondary mt-1">Basic screening tools with essential metrics</p>

            <ul className="mt-6 space-y-3 border-t border-border/50 pt-5">
              {[
                "1,000+ Indian listed stock universe",
                "3 Basic technical scanners",
                "1 Watchlist (up to 20 stocks)",
                "3 Active price/metric alerts",
                "3 Saved custom screens",
                "Standard sector matrices",
                "Watermarked CSV data export",
              ].map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-xs text-text-secondary">
                  <CheckIcon />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8">
            {isSignedIn ? (
              <span className="block rounded-xl border border-border px-4 py-2.5 text-center text-xs font-semibold text-text-secondary bg-surface-muted/50">
                {isPro ? "Included with your account" : "Your current active tier"}
              </span>
            ) : (
              <Link
                href="/signup"
                className="block rounded-xl border border-border bg-surface hover:bg-elevated px-4 py-2.5 text-center text-xs font-semibold text-text-primary transition-colors"
              >
                Create Free Account
              </Link>
            )}
          </div>
        </div>

        {/* Dynamic Selected Pro Tier Card */}
        {(() => {
          const currentPlan = PLANS.find((p) => p.id === selectedCycle) || PLANS[2];
          return (
            <div className="holo-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between border-2 border-accent bg-surface relative shadow-lg shadow-accent/5 md:scale-105">
              <div className="absolute -top-3.5 left-6 rounded-full bg-accent px-3 py-0.5 text-xs font-extrabold text-accent-contrast shadow-xs">
                {currentPlan.badge || "RECOMMENDED"}
              </div>

              <div>
                <h3 className="font-display text-xl font-bold text-text-primary">{currentPlan.name}</h3>
                <p className="text-xs text-text-secondary mt-1">For serious investors &amp; positional traders</p>

                <div className="mt-4 flex items-baseline gap-2">
                  {currentPlan.originalPrice ? (
                    <span className="font-mono text-lg text-text-secondary/50 line-through">
                      ₹{currentPlan.originalPrice.toLocaleString("en-IN")}
                    </span>
                  ) : null}
                  <span className="text-3xl sm:text-4xl font-mono font-extrabold text-text-primary">
                    ₹{currentPlan.price.toLocaleString("en-IN")}
                  </span>
                  <span className="text-xs text-text-secondary">{currentPlan.periodLabel}</span>
                </div>
                <p className="text-xs text-gain font-semibold mt-1">
                  {currentPlan.savingsPill || currentPlan.subtext}
                </p>

                <ul className="mt-6 space-y-3 border-t border-border/50 pt-5">
                  {currentPlan.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 text-xs font-medium text-text-primary">
                      <CheckIcon />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-8">
                {error && <p className="mb-2 text-xs text-loss font-semibold">{error}</p>}
                {isPro ? (
                  <Link
                    href="/billing"
                    className="block rounded-xl bg-accent/20 border border-accent/40 px-4 py-2.5 text-center text-xs font-bold text-accent transition-colors hover:bg-accent/30"
                  >
                    {isTrialActive ? `Trial active (${trialDaysLeft}d left) — Manage` : "Manage Active Subscription"}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSubscribe(currentPlan.id)}
                    disabled={loading}
                    className="w-full rounded-xl bg-accent px-4 py-3 text-xs font-extrabold text-accent-contrast transition-all hover:bg-accent/90 press-scale disabled:opacity-60 shadow-md"
                  >
                    {loading
                      ? "Opening Razorpay checkout..."
                      : isSignedIn
                      ? `Subscribe to ${currentPlan.name}`
                      : "Start 14-Day Free Pro Trial"}
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {/* Lifetime Founding Member Card */}
        <div className="holo-card rounded-2xl p-6 sm:p-7 flex flex-col justify-between border-2 border-series-4/80 bg-surface/95 relative shadow-lg shadow-series-4/10">
          <div className="absolute -top-3.5 left-6 rounded-full bg-gradient-to-r from-series-4 to-accent px-3 py-0.5 text-xs font-extrabold text-white shadow-xs">
            {LIFETIME_TIER.badge}
          </div>

          <div>
            <h3 className="font-display text-xl font-bold text-text-primary">{LIFETIME_TIER.name}</h3>
            <p className="text-xs text-text-secondary mt-1">One-time payment. Never pay again.</p>

            <div className="mt-4 flex items-baseline gap-1">
              <span className="text-3xl sm:text-4xl font-mono font-extrabold text-text-primary">
                ₹{LIFETIME_TIER.price.toLocaleString("en-IN")}
              </span>
              <span className="text-xs text-text-secondary">/one-time</span>
            </div>
            <p className="text-xs text-series-4 font-semibold mt-1">{LIFETIME_TIER.subtext}</p>

            <ul className="mt-6 space-y-3 border-t border-border/50 pt-5">
              {LIFETIME_TIER.features.map((f) => (
                <li key={f} className="flex items-center gap-2.5 text-xs font-medium text-text-primary">
                  <CheckIcon />
                  <span>{f}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={() => handleSubscribe("lifetime")}
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-series-4 to-accent px-4 py-3 text-xs font-extrabold text-white transition-all hover:opacity-90 press-scale disabled:opacity-60 shadow-md"
            >
              {loading ? "Opening checkout..." : LIFETIME_TIER.ctaText}
            </button>
          </div>
        </div>
      </div>

      {/* Value Proposition / ROI Banner */}
      <div className="p-6 rounded-2xl bg-surface-muted/40 border border-border/80 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-xl bg-accent/15 border border-accent/30 shrink-0 flex items-center justify-center">
            <Lightbulb className="w-6 h-6 text-accent" />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-text-primary">
              The Math Behind TheScreener Pro
            </h3>
            <p className="text-xs text-text-secondary mt-1 leading-relaxed">
              For a portfolio of ₹5 Lakhs, a single avoided accounting trap (such as spotting heavy promoter pledging or low cash flow conversion) saves over ₹50,000—covering your Pro access for more than 20 years.
            </p>
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          <span className="text-xs font-mono px-3 py-1.5 rounded-lg bg-gain/15 text-gain font-bold border border-gain/30">
            100% Risk-Free 14-Day Trial
          </span>
        </div>
      </div>

      {/* Detailed Feature Comparison Matrix */}
      <div className="flex flex-col gap-6">
        <div className="text-center">
          <h2 className="font-display text-2xl font-bold text-text-primary">
            Full Feature Comparison Matrix
          </h2>
          <p className="text-xs text-text-secondary mt-1">
            Compare capabilities across Free, Pro, and Lifetime tiers
          </p>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-border bg-surface shadow-xs">
          <table className="w-full min-w-max border-collapse text-xs">
            <thead>
              <tr className="bg-surface-muted border-b border-border text-text-secondary">
                <th scope="col" className="py-3.5 px-5 text-left font-bold uppercase w-1/3">
                  Capability
                </th>
                <th scope="col" className="py-3.5 px-5 text-center font-bold uppercase w-1/5">
                  Free
                </th>
                <th scope="col" className="py-3.5 px-5 text-center font-bold uppercase text-accent w-1/5">
                  Pro (6M / 1Y)
                </th>
                <th scope="col" className="py-3.5 px-5 text-center font-bold uppercase text-series-4 w-1/5">
                  Lifetime Founding
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {MATRIX_CATEGORIES.map((cat) => (
                <tr key={cat.name} className="bg-transparent">
                  <td colSpan={4} className="p-0">
                    <div className="bg-surface-muted/60 px-5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-text-secondary border-y border-border/50">
                      {cat.name}
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-border/30">
                        {cat.items.map((row) => (
                          <tr key={row.feature} className="hover:bg-base/30 transition-colors">
                            <td className="py-3 px-5 text-text-primary font-medium w-1/3">
                              {row.feature}
                            </td>
                            <td className="py-3 px-5 text-center text-text-secondary font-mono w-1/5">
                              {row.free}
                            </td>
                            <td className="py-3 px-5 text-center text-accent font-semibold font-mono w-1/5">
                              {row.pro}
                            </td>
                            <td className="py-3 px-5 text-center text-series-4 font-bold font-mono w-1/5">
                              {row.lifetime}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Frequently Asked Questions */}
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 max-w-4xl mx-auto w-full">
        <h3 className="font-display text-xl font-bold text-text-primary mb-6">
          Frequently Asked Questions
        </h3>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="flex flex-col gap-1.5">
            <dt className="font-bold text-text-primary text-sm">What happens when my trial ends?</dt>
            <dd className="text-text-secondary leading-relaxed">
              You automatically move to the Free tier. All your created watchlists, alerts, and saved custom screens remain fully preserved.
            </dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt className="font-bold text-text-primary text-sm">Can I cancel anytime?</dt>
            <dd className="text-text-secondary leading-relaxed">
              Yes. You can cancel with 1 click from your Billing page. You retain full Pro access until your current paid cycle ends.
            </dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt className="font-bold text-text-primary text-sm">Is GST invoice provided?</dt>
            <dd className="text-text-secondary leading-relaxed">
              Yes, all displayed pricing includes GST. Download compliant GST tax invoices directly from your Account billing tab.
            </dd>
          </div>
          <div className="flex flex-col gap-1.5">
            <dt className="font-bold text-text-primary text-sm">What payment methods are supported?</dt>
            <dd className="text-text-secondary leading-relaxed">
              Instant UPI (GPay, PhonePe, Paytm), Net Banking (all Indian banks), and Debit/Credit Cards via secure Razorpay checkout.
            </dd>
          </div>
        </dl>
      </div>

      <Disclaimer />
    </main>
  );
}

