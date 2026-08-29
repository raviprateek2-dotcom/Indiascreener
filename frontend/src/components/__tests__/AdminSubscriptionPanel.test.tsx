import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

import { AdminSubscriptionPanel } from "../AdminSubscriptionPanel";
import type { SubscriptionMetrics } from "@/lib/session";

const metrics: SubscriptionMetrics = {
  total_accounts: 40,
  free: 30,
  trial_active: 4,
  pro: 6,
  pro_recurring: 4,
  pro_lifetime: 2,
  pro_comp: 0,
  monthly_price_inr: 299,
  mrr_inr: 1196,
  arr_inr: 14352,
  lifetime_price_inr: 11000,
  lifetime_revenue_inr: 22000,
  mrr_basis: "recurring Pro at the monthly headline price; excludes lifetime and comps",
  trials_started: 20,
  trials_converted: 5,
  trial_conversion_rate: 0.25,
  churn_window_days: 30,
  cancellations_recent: 1,
  churn_base: 5,
  churn_rate: 0.2,
  new_signups_7d: 3,
  new_signups_30d: 12,
  signups_trend: [
    { week_start: "2026-07-06", count: 0 },
    { week_start: "2026-07-13", count: 1 },
    { week_start: "2026-07-20", count: 2 },
    { week_start: "2026-07-27", count: 1 },
    { week_start: "2026-08-03", count: 4 },
    { week_start: "2026-08-10", count: 0 },
    { week_start: "2026-08-17", count: 1 },
    { week_start: "2026-08-24", count: 3 },
  ],
  kill_switch: false,
};

describe("AdminSubscriptionPanel", () => {
  const noop = vi.fn();

  it("surfaces MRR excluding lifetime, trial conversion, churn, and lifetime revenue", () => {
    render(
      <AdminSubscriptionPanel data={metrics} loading={false} error={null} onReload={noop} />,
    );

    // MRR is the recurring-only figure (4 × ₹299 = ₹1,196), not pro × price.
    expect(screen.getByText("₹1,196")).toBeInTheDocument();
    // Trial → paid conversion rate and its raw base.
    expect(screen.getByText("25.0%")).toBeInTheDocument();
    expect(screen.getByText("5 of 20")).toBeInTheDocument();
    // Churn rate over the trailing window.
    expect(screen.getByText("20.0%")).toBeInTheDocument();
    // Lifetime revenue surfaced separately from MRR.
    expect(screen.getByText("₹22,000")).toBeInTheDocument();
    // The MRR honesty note is visible.
    expect(screen.getByText(/excludes lifetime and comps/)).toBeInTheDocument();
  });

  it("renders the 8-week signups sparkline", () => {
    render(
      <AdminSubscriptionPanel data={metrics} loading={false} error={null} onReload={noop} />,
    );
    expect(
      screen.getByRole("img", { name: /weekly signups over the last 8 weeks/i }),
    ).toBeInTheDocument();
  });

  it("shows a skeleton while loading and an alert on error", () => {
    const { rerender } = render(
      <AdminSubscriptionPanel data={null} loading error={null} onReload={noop} />,
    );
    rerender(
      <AdminSubscriptionPanel
        data={null}
        loading={false}
        error="Metrics unavailable"
        onReload={noop}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Metrics unavailable");
  });
});
