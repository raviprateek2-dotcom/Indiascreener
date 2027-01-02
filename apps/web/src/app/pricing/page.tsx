"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { z } from "zod";
import { Banner, Card, PageHeroBand, Tag } from "@/components/Primitives";
import type { CardTheme, MotifKind } from "@/lib/visualThemes";

const PLANS: Array<{
  id: string;
  name: string;
  price: string;
  desc: string;
  features: string[];
  cta: string;
  href: string;
  paid: boolean;
  theme: CardTheme;
  motif: MotifKind;
}> = [
  {
    id: "free",
    name: "Free Account",
    price: "₹ 0 / forever",
    desc: "Free account with saved watchlist & 5-year history.",
    features: [
      "Search 4,250+ NSE & BSE equities",
      "5-year quarterly & annual financials",
      "1 watchlist & 25 screener runs/day",
      "Forensic score summary",
    ],
    cta: "Browse equities",
    href: "/companies",
    paid: false,
    theme: "card-theme-emerald",
    motif: "filter",
  },
  {
    id: "pro_monthly",
    name: "Pro Research",
    price: "₹ 499 / month",
    desc: "Full 10-year XBRL history, Excel financial models, and daily alert digests.",
    features: [
      "10-year XBRL financial history",
      "Full Beneish M-Score & DuPont decomposition",
      "Multi-tab Excel financial model exports",
      "Unlimited saved screens & daily alert digests",
    ],
    cta: "Review & upgrade",
    href: "/login?redirect=/pricing",
    paid: true,
    theme: "card-theme-sapphire",
    motif: "shield",
  },
  {
    id: "institutional_annual",
    name: "Institutional & Quant API",
    price: "₹ 19,999 / year",
    desc: "Programmatic JSON API keys, bulk CSV dumps, and priority support.",
    features: [
      "Scoped API keys via /account",
      "High-throughput screener & EOD API",
      "Bulk sector & peer comparison exports",
      "Priority onboarding & SLA",
    ],
    cta: "Review & upgrade",
    href: "/account",
    paid: true,
    theme: "card-theme-gold",
    motif: "vault",
  },
];

const AiPlanConfig = z.object({
  plans: z.array(
    z.object({
      plan: z.enum(["FREE", "PAID"]),
      daily: z.number().int().nonnegative(),
      monthly: z.number().int().nonnegative(),
      premiumMonthly: z.number().int().nonnegative(),
      modelIds: z.array(z.string()),
    }),
  ),
  catalog: z.array(z.object({ id: z.string(), name: z.string() })),
});
type AiPlanConfig = z.infer<typeof AiPlanConfig>;

function planEntitlement(config: AiPlanConfig | null, paid: boolean) {
  const plan = config?.plans.find((p) => p.plan === (paid ? "PAID" : "FREE"));
  if (!plan || !config)
    return {
      allowance: "AI allowances currently unavailable",
      models: "Availability not verified",
    };
  const models = plan.modelIds.map(
    (id) => config.catalog.find((m) => m.id === id)?.name ?? id,
  );
  return {
    allowance: `${plan.daily} AI requests/day · ${plan.monthly}/month${paid ? ` · up to ${plan.premiumMonthly} premium/month` : ""}`,
    models: models.length
      ? models.join(", ")
      : "No eligible models currently enabled",
  };
}

export default function PricingPage() {
  const [aiConfig, setAiConfig] = useState<AiPlanConfig | null>(null);
  const [billingEnabled, setBillingEnabled] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">(
    "monthly",
  );
  const [selectedPlan, setSelectedPlan] = useState<string | null>(null);
  const [currentTier, setCurrentTier] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const p = params.get("plan");
    const c = params.get("cycle");
    if (c === "annual" || c === "monthly") setBillingCycle(c);
    if (p) setSelectedPlan(p);

    const controller = new AbortController();
    fetch("/api/v1/research-ai/models", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((body) => {
        const parsed = AiPlanConfig.safeParse(body);
        if (parsed.success) setAiConfig(parsed.data);
      })
      .catch(() => {});

    const tok = readBrowserToken();
    setToken(tok);
    fetch("/api/v1/billing/config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.enabled) setBillingEnabled(true);
      })
      .catch(() => {});

    if (tok) {
      fetch("/api/v1/billing/status", {
        headers: { Authorization: `Bearer ${tok}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d?.tier) setCurrentTier(String(d.tier));
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, []);

  const handleCheckout = async (planId: string) => {
    setMsg("");
    if (!token) {
      setMsg("Please sign in first to upgrade your plan.");
      return;
    }
    if (!billingEnabled || !aiConfig) {
      setMsg("Online checkout is currently unavailable in this environment.");
      return;
    }
    const r = await fetch("/api/v1/billing/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ planId }),
    });
    const j = (await r.json().catch(() => ({}))) as {
      error?: string;
      order?: { id?: string };
    };
    if (!r.ok) {
      setMsg(j.error || `Checkout unavailable (${r.status})`);
      return;
    }
    setMsg(
      `Order ${j.order?.id || ""} created. Complete payment in Razorpay checkout.`,
    );
  };

  const reviewTarget = selectedPlan
    ? PLANS.find(
        (p) =>
          p.id === selectedPlan ||
          (selectedPlan === "pro_annual" && p.id === "pro_monthly"),
      )
    : null;
  const reviewAmount =
    selectedPlan === "pro_annual" ? "₹ 4,999 / year" : reviewTarget?.price;

  return (
    <div className="container" style={{ paddingTop: 24, paddingBottom: 48 }}>
      <PageHeroBand
        title="Plans & Entitlements"
        subtitle="Clear research allowances, included AI models, and transparent renewal and cancellation terms."
        pills={[
          currentTier ? `Current plan: ${currentTier}` : "Free Forever",
          "Pro Research",
          "Quant API Keys",
        ]}
        motif="vault"
      />

      <div style={{ marginBottom: 20 }}>
        <Banner tone={billingEnabled ? "info" : "warn"}>
          <span>
            {billingEnabled ? (
              <>
                <strong>Razorpay Checkout Ready:</strong> Subscriptions include
                inclusive tax pricing, instant Pro activation after verified
                payment, and self-serve cancellation in{" "}
                <Link href="/account">/account</Link>. Terms on{" "}
                <Link href="/legal">/legal</Link>.
              </>
            ) : (
              <>
                <strong>Checkout Unavailable in Preview:</strong> Plan review is
                enabled, while online card/UPI checkout is disabled in this
                environment. Renewal and cancellation terms are published on{" "}
                <Link href="/legal">/legal</Link>.
              </>
            )}
          </span>
        </Banner>
      </div>

      {msg && (
        <div role="status" style={{ marginBottom: 16 }}>
          <Banner tone="info">{msg}</Banner>
        </div>
      )}

      {reviewTarget && (
        <Card style={{ marginBottom: 20, borderColor: "var(--accent)" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 10,
            }}
          >
            <div>
              <strong style={{ fontSize: 16 }}>
                Review and continue: {reviewTarget.name} ({billingCycle})
              </strong>
              <div
                style={{ fontSize: 13, color: "var(--muted)", marginTop: 4 }}
              >
                Amount due: <strong className="mono">{reviewAmount}</strong>{" "}
                (inclusive of applicable taxes) ·{" "}
                {planEntitlement(aiConfig, reviewTarget.paid).allowance} ·
                Cancel anytime in Account (effective at period end).
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {token ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  disabled={!billingEnabled || !aiConfig}
                  onClick={() => void handleCheckout(selectedPlan!)}
                >
                  {billingEnabled
                    ? "Continue to Checkout →"
                    : "Checkout Unavailable"}
                </button>
              ) : (
                <Link
                  href={`/login?redirect=${encodeURIComponent(`/pricing?plan=${selectedPlan}&cycle=${billingCycle}`)}`}
                  className="btn btn-primary btn-sm"
                >
                  Sign in to continue →
                </Link>
              )}
              <Link href="/research" className="btn btn-sm">
                Return to research
              </Link>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setSelectedPlan(null)}
              >
                Dismiss
              </button>
            </div>
          </div>
        </Card>
      )}

      <div
        style={{
          display: "flex",
          gap: 8,
          alignItems: "center",
          flexWrap: "wrap",
          marginBottom: 18,
        }}
      >
        <button
          type="button"
          className={`btn-chip ${billingCycle === "monthly" ? "active" : ""}`}
          onClick={() => setBillingCycle("monthly")}
        >
          Monthly Billing
        </button>
        <button
          type="button"
          className={`btn-chip ${billingCycle === "annual" ? "active" : ""}`}
          onClick={() => setBillingCycle("annual")}
        >
          Annual Billing (Save 17%)
        </button>
      </div>

      <div className="grid-3">
        {PLANS.map((plan) => {
          const displayPrice =
            plan.id === "pro_monthly" && billingCycle === "annual"
              ? "₹ 4,999 / year"
              : plan.price;
          const checkoutId =
            plan.id === "pro_monthly" && billingCycle === "annual"
              ? "pro_annual"
              : plan.id;
          return (
            <Card
              key={plan.id}
              surface
              theme={plan.theme}
              motif={plan.motif}
              className="pricing-card"
            >
              <div>
                <Tag>{plan.name}</Tag>
                <div
                  className="mono"
                  style={{
                    fontSize: 24,
                    fontWeight: 700,
                    margin: "10px 0 6px",
                  }}
                >
                  {displayPrice}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    marginBottom: 8,
                  }}
                >
                  {planEntitlement(aiConfig, plan.paid).allowance}
                </div>
                <p
                  style={{
                    fontSize: 13,
                    color: "var(--text-secondary)",
                    margin: "0 0 10px",
                  }}
                >
                  {plan.desc}
                </p>
                <div
                  style={{
                    fontSize: 12,
                    color: "var(--muted)",
                    marginBottom: 10,
                  }}
                >
                  <strong>Models:</strong>{" "}
                  {planEntitlement(aiConfig, plan.paid).models}
                </div>
                <ul
                  style={{
                    paddingLeft: 18,
                    margin: "0 0 16px",
                    fontSize: 13,
                    lineHeight: 1.7,
                  }}
                >
                  {plan.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
              </div>
              <div>
                {plan.paid ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setSelectedPlan(checkoutId)}
                  >
                    {plan.cta} →
                  </button>
                ) : (
                  <Link href={plan.href} className="btn btn-primary">
                    {plan.cta} →
                  </Link>
                )}
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
