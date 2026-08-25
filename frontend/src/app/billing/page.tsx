"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { useSession } from "@/components/SessionProvider";
import { useSubscription } from "@/lib/subscription";
import {
  ApiError,
  cancelSubscription,
  createCheckout,
  fetchSubscriptionStatus,
  reactivateSubscription,
} from "@/lib/session";

declare global {
  interface Window {
    Razorpay: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type SubscriptionStatus = {
  subscription_tier: string;
  effective_tier: string;
  is_trial: boolean;
  trial_days_remaining: number | null;
  subscription_expires_at: string | null;
  razorpay_subscription_id: string | null;
  limits: Record<string, unknown>;
};

export default function BillingPage() {
  const session = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isPro, isTrialActive, trialDaysLeft, rawTier } = useSubscription();

  const [status, setStatus] = useState<SubscriptionStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const justSubscribed = searchParams.get("success") === "1";
  const handledSuccess = useRef(false);

  useEffect(() => {
    if (session.status === "signed-out") {
      router.push("/login");
      return;
    }
    if (session.status !== "signed-in") return;

    if (justSubscribed && !handledSuccess.current) {
      handledSuccess.current = true;
      setMessage("Welcome to Pro! Your subscription is active.");
      session.refresh();
    }

    let cancelled = false;
    fetchSubscriptionStatus()
      .then((s) => {
        if (cancelled) return;
        setStatus(s);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // session.refresh() (called above on the justSubscribed path) makes
    // SessionProvider re-render with a new `session` object, which would
    // re-trigger this effect and re-fetch a second time if `session`
    // itself were a dependency -- session.status is the only part of it
    // this effect actually needs to react to.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session.status, router, justSubscribed]);

  if (session.status === "checking" || loading) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-14">
        <div className="animate-pulse space-y-4">
          <div className="h-8 w-48 rounded bg-elevated" />
          <div className="h-4 w-64 rounded bg-elevated" />
          <div className="h-32 rounded bg-elevated" />
        </div>
      </main>
    );
  }

  if (session.status === "signed-out") return null;

  async function handleCancel() {
    if (!confirm("Cancel your Pro subscription? You'll keep Pro access until the end of your current billing period.")) return;
    setActionLoading(true);
    setMessage(null);
    try {
      await cancelSubscription();
      setMessage("Subscription cancelled. You'll keep Pro access until the end of your billing period.");
      const s = await fetchSubscriptionStatus();
      setStatus(s);
      await session.refresh();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not cancel. Please try again.");
    }
    setActionLoading(false);
  }

  async function handleReactivate() {
    setActionLoading(true);
    setMessage(null);
    try {
      const { subscription_id, razorpay_key_id } = await reactivateSubscription();
      const options = {
        key: razorpay_key_id,
        subscription_id,
        name: "IndiScreener",
        description: "Pro Plan - Monthly",
        handler: () => {
          router.push("/billing?success=1");
        },
        modal: {
          ondismiss: () => setActionLoading(false),
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not reactivate. Please try again.");
      setActionLoading(false);
    }
  }

  async function handleSubscribe() {
    setActionLoading(true);
    setMessage(null);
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
          ondismiss: () => setActionLoading(false),
        },
      };
      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : "Could not start checkout. Please try again.");
      setActionLoading(false);
    }
  }

  const expiresAt = status?.subscription_expires_at
    ? new Date(status.subscription_expires_at).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  const hasRazorpaySub = !!status?.razorpay_subscription_id;

  return (
    <main className="mx-auto max-w-2xl px-6 py-14 lg:py-20">
      <h1 className="font-display text-section-heading text-text-primary">
        Billing
      </h1>

      {message && (
        <div className="mt-4 rounded-md border border-accent/30 bg-accent/10 px-4 py-3 text-sm text-text-primary">
          {message}
        </div>
      )}

      <div className="mt-8 rounded-xl border border-border bg-surface p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              {isPro ? "Pro" : "Free"} plan
            </h2>
            {isTrialActive && (
              <p className="text-sm text-accent font-medium mt-0.5">
                Trial active — {trialDaysLeft} day{trialDaysLeft !== 1 ? "s" : ""} remaining
              </p>
            )}
            {!isPro && rawTier === "free" && (
              <p className="text-sm text-text-secondary mt-0.5">
                Free plan with limited features
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="text-2xl font-bold text-text-primary">
              {isPro ? "₹299" : "₹0"}
            </span>
            <span className="text-sm text-text-secondary">/mo</span>
          </div>
        </div>

        {expiresAt && isPro && !isTrialActive && (
          <p className="mt-3 text-sm text-text-secondary">
            {hasRazorpaySub ? "Next billing date" : "Access until"}: {expiresAt}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-3">
          {isPro && hasRazorpaySub && (
            <button
              type="button"
              onClick={handleCancel}
              disabled={actionLoading}
              className="rounded-md border border-red-500/30 px-4 py-2 text-sm text-red-500 transition-colors hover:bg-red-500/10 disabled:opacity-60"
            >
              Cancel subscription
            </button>
          )}
          {!isPro && (
            <button
              type="button"
              onClick={handleSubscribe}
              disabled={actionLoading}
              className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-accent/90 disabled:opacity-60"
            >
              {actionLoading ? "Loading..." : "Subscribe to Pro"}
            </button>
          )}
          {isPro && !hasRazorpaySub && !isTrialActive && (
            <button
              type="button"
              onClick={handleReactivate}
              disabled={actionLoading}
              className="rounded-md bg-accent px-4 py-2 text-sm font-semibold text-black transition-colors hover:bg-accent/90 disabled:opacity-60"
            >
              {actionLoading ? "Loading..." : "Reactivate subscription"}
            </button>
          )}
          <Link
            href="/pricing"
            className="rounded-md border border-border px-4 py-2 text-sm text-text-secondary transition-colors hover:text-text-primary hover:border-text-secondary"
          >
            View plans
          </Link>
        </div>
      </div>

      {status?.limits && (
        <div className="mt-8 rounded-xl border border-border bg-surface p-6">
          <h3 className="text-sm font-semibold text-text-primary mb-4">
            Your plan limits
          </h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-text-secondary">Watchlist</span>
              <p className="font-medium text-text-primary">
                {String(status.limits.max_watchlist ?? "Unlimited")}
              </p>
            </div>
            <div>
              <span className="text-text-secondary">Alerts</span>
              <p className="font-medium text-text-primary">
                {String(status.limits.max_alerts ?? "Unlimited")}
              </p>
            </div>
            <div>
              <span className="text-text-secondary">Saved screens</span>
              <p className="font-medium text-text-primary">
                {String(status.limits.max_screens ?? "Unlimited")}
              </p>
            </div>
            <div>
              <span className="text-text-secondary">Export watermark</span>
              <p className="font-medium text-text-primary">
                {status.limits.export_watermark ? "Yes" : "No"}
              </p>
            </div>
            <div>
              <span className="text-text-secondary">DSL queries</span>
              <p className="font-medium text-text-primary">
                {status.limits.dsl_access ? "Enabled" : "Disabled"}
              </p>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
