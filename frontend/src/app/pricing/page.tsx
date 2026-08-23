"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useSession } from "@/components/SessionProvider";
import { Disclaimer } from "@/components/Disclaimer";
import { useSubscription } from "@/lib/subscription";
import { ApiError, createCheckout } from "@/lib/session";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

const FREE_FEATURES = [
  "Fundamental screener (all presets)",
  "3 free technical scanners",
  "Watchlist (up to 20 stocks)",
  "3 alerts",
  "3 saved screens",
  "Stock detail pages",
  "Sector matrix & compare",
  "CSV/XLSX export (watermarked)",
];

const PRO_FEATURES = [
  "Everything in Free, plus:",
  "All 14+ technical scanners",
  "DSL screener (custom queries)",
  "Key metrics customization",
  "Unlimited watchlist",
  "Up to 100 alerts",
  "Unlimited saved screens",
  "Clean exports (no watermark)",
  "Priority data refresh",
];

function CheckIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  );
}

export default function PricingPage() {
  const session = useSession();
  const { isPro, isTrialActive, trialDaysLeft } = useSubscription();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isSignedIn = session.status === "signed-in";

  async function handleSubscribe() {
    if (!isSignedIn) {
      router.push("/signup");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { subscription_id, razorpay_key_id } = await createCheckout();
      const options = {
        key: razorpay_key_id,
        subscription_id,
        name: "IndiScreener",
        description: "Pro Plan - Monthly",
        handler: () => {
          router.push("/billing?success=1");
        },
        modal: {
          ondismiss: () => setLoading(false),
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Could not start checkout. Please try again.");
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-12 lg:py-20">
      <div className="text-center">
        <h1 className="font-display text-hero text-text-primary">
          Simple, transparent pricing
        </h1>
        <p className="mt-3 text-body text-text-secondary max-w-xl mx-auto">
          Start with a 14-day free Pro trial. No credit card required.
          Downgrade to Free anytime — your data is always preserved.
        </p>
      </div>

      <div className="mt-12 grid gap-8 md:grid-cols-2 max-w-3xl mx-auto">
        {/* Free tier */}
        <div className="rounded-xl border border-border bg-surface p-6 flex flex-col">
          <h2 className="font-display text-card-heading text-text-primary">Free</h2>
          <p className="mt-1 text-sm text-text-secondary">For casual investors</p>
          <div className="mt-4 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-text-primary">&#8377;0</span>
            <span className="text-sm text-text-secondary">/month</span>
          </div>
          <ul className="mt-6 flex flex-col gap-2.5 flex-1">
            {FREE_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm text-text-secondary">
                <CheckIcon />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            {isSignedIn ? (
              isPro ? (
                <span className="block rounded-md border border-border px-4 py-2 text-center text-sm text-text-secondary">
                  {isTrialActive ? "Included in your trial" : "Your current plan"}
                </span>
              ) : (
                <span className="block rounded-md border border-border px-4 py-2 text-center text-sm text-text-primary font-medium">
                  Current plan
                </span>
              )
            ) : (
              <Link
                href="/signup"
                className="block rounded-md border border-border px-4 py-2 text-center text-sm text-text-primary font-medium transition-colors hover:bg-elevated"
              >
                Get started
              </Link>
            )}
          </div>
        </div>

        {/* Pro tier */}
        <div className="rounded-xl border-2 border-accent bg-surface p-6 flex flex-col relative">
          <div className="absolute -top-3 left-6 rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-black">
            Most popular
          </div>
          <h2 className="font-display text-card-heading text-text-primary">Pro</h2>
          <p className="mt-1 text-sm text-text-secondary">For serious investors</p>
          <div className="mt-4 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-text-primary">&#8377;299</span>
            <span className="text-sm text-text-secondary">/month (GST incl.)</span>
          </div>
          <ul className="mt-6 flex flex-col gap-2.5 flex-1">
            {PRO_FEATURES.map((f) => (
              <li key={f} className="flex items-start gap-2 text-sm text-text-secondary">
                <CheckIcon />
                <span>{f}</span>
              </li>
            ))}
          </ul>
          <div className="mt-6">
            {error && (
              <p className="mb-2 text-xs text-red-500">{error}</p>
            )}
            {isPro ? (
              <Link
                href="/billing"
                className="block rounded-md bg-accent/15 px-4 py-2 text-center text-sm font-medium text-accent transition-colors hover:bg-accent/25"
              >
                {isTrialActive
                  ? `Trial active (${trialDaysLeft}d left) — Manage`
                  : "Manage subscription"}
              </Link>
            ) : (
              <button
                type="button"
                onClick={handleSubscribe}
                disabled={loading}
                className="w-full rounded-md bg-accent px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-accent/90 active:scale-[0.98] disabled:opacity-60"
              >
                {loading
                  ? "Opening checkout..."
                  : isSignedIn
                    ? "Subscribe to Pro"
                    : "Start 14-day free trial"}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="mt-12 rounded-lg border border-border bg-elevated/50 p-6 max-w-3xl mx-auto">
        <h3 className="font-display text-card-heading text-text-primary mb-4">
          Frequently asked questions
        </h3>
        <dl className="flex flex-col gap-4 text-sm">
          <div>
            <dt className="font-medium text-text-primary">What happens when my trial ends?</dt>
            <dd className="mt-1 text-text-secondary">
              You automatically move to the Free plan. All your data (watchlists,
              alerts, saved screens) is preserved — you just can&apos;t add beyond Free
              limits until you subscribe.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-text-primary">Can I cancel anytime?</dt>
            <dd className="mt-1 text-text-secondary">
              Yes. Cancel from your billing page. You keep Pro access until the end
              of your current billing period, plus a 3-day grace period.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-text-primary">Is GST included?</dt>
            <dd className="mt-1 text-text-secondary">
              Yes. The displayed price of &#8377;299/month is inclusive of all taxes.
              Razorpay handles invoicing and GST compliance.
            </dd>
          </div>
          <div>
            <dt className="font-medium text-text-primary">What payment methods are accepted?</dt>
            <dd className="mt-1 text-text-secondary">
              UPI, credit/debit cards, net banking, and wallets — all powered by Razorpay.
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-8 max-w-3xl mx-auto">
        <Disclaimer />
      </div>
    </main>
  );
}
