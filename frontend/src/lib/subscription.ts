/**
 * Subscription tier helpers — Prompt 21 monetization.
 *
 * useSubscription() derives the tier, trial state, and limits from the
 * session's User object. No additional API calls — /auth/me already
 * returns effective_tier and trial_used_at.
 */

import { useSession } from "@/components/SessionProvider";

const TRIAL_DURATION_DAYS = 14;

export function useSubscription() {
  const { user } = useSession();

  const tier = user?.effective_tier ?? "free";
  const isPro = tier === "pro";
  const rawTier = user?.subscription_tier ?? "free";

  const isTrialActive =
    rawTier === "free" &&
    isPro &&
    user?.trial_used_at != null;

  const trialDaysLeft = (() => {
    if (!user?.trial_used_at) return null;
    const start = new Date(user.trial_used_at);
    const end = new Date(start.getTime() + TRIAL_DURATION_DAYS * 86_400_000);
    const diff = Math.ceil((end.getTime() - Date.now()) / 86_400_000);
    return diff > 0 ? diff : 0;
  })();

  return { tier, isPro, isTrialActive, trialDaysLeft, rawTier };
}

export interface SubscriptionStatus {
  subscription_tier: string;
  effective_tier: string;
  is_trial: boolean;
  trial_days_remaining: number | null;
  subscription_expires_at: string | null;
  razorpay_subscription_id: string | null;
  limits: Record<string, unknown>;
}
