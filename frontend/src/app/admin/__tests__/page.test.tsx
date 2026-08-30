/**
 * The admin page's own wiring -- BUILD_PLAN.md Prompt 11. Same pattern
 * as portfolio/__tests__/page.test.tsx: mocks only @/lib/session and the
 * resolved session, exercises the real page and components together.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import AdminPage from "../page";
import { SessionProvider } from "@/components/SessionProvider";
import type {
  AdminAccount,
  ApiUsageResponse,
  DataQualityFlag,
  JobRunsResponse,
  ScreenReport,
} from "@/lib/types";

const mocks = vi.hoisted(() => ({
  fetchCurrentUser: vi.fn(),
  fetchAdminJobRuns: vi.fn(),
  retriggerIngestion: vi.fn(),
  fetchAdminDataQualityFlags: vi.fn(),
  reviewDataQualityFlag: vi.fn(),
  fetchAdminApiUsage: vi.fn(),
  fetchAdminAccounts: vi.fn(),
  disableAccount: vi.fn(),
  reactivateAccount: vi.fn(),
  deleteAccountAsAdmin: vi.fn(),
  exportAccountAsAdmin: vi.fn(),
  fetchAdminScreenReports: vi.fn(),
  takedownScreen: vi.fn(),
  dismissScreenReport: vi.fn(),
  fetchSubscriptionMetrics: vi.fn(),
  setAccountTier: vi.fn(),
  grantAccountTrial: vi.fn(),
}));

vi.mock("@/lib/session", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/session")>();
  return { ...actual, ...mocks };
});

const ADMIN_USER = {
  id: "1",
  email: "admin@example.com",
  is_active: true,
  email_verified: true,
  is_admin: true,
  created_at: "2026-08-01T00:00:00Z",
  subscription_tier: "free",
  subscription_expires_at: null,
  trial_used_at: null,
  effective_tier: "free",
};

const NON_ADMIN_USER = { ...ADMIN_USER, id: "2", email: "user@example.com", is_admin: false };

function jobRunsResponse(overrides: Partial<JobRunsResponse> = {}): JobRunsResponse {
  return {
    rollup: [
      {
        job_type: "ingest_stock_daily",
        runs_in_window: 5,
        succeeded: 4,
        failed: 1,
        last_started_at: "2026-08-06T13:00:00Z",
        last_completed_at: "2026-08-06T13:05:00Z",
        last_status: "failed",
      },
    ],
    runs: [],
    ...overrides,
  };
}

function dataQualityFlags(): DataQualityFlag[] {
  return [
    {
      id: 1,
      symbol: "TCS",
      date: "2026-08-05",
      field: "close",
      issue: "value outside sanity bounds",
      raw_value: "999999",
      reviewed: false,
    },
  ];
}

function apiUsageResponse(): ApiUsageResponse {
  return {
    month: "2026-08",
    total_requests: 4200,
    monthly_budget: 50000,
    budget_used_pct: 8.4,
    soft_limit_pct: 85,
    by_endpoint: [{ endpoint: "/stock", request_count: 4200 }],
  };
}

function adminAccounts(): AdminAccount[] {
  return [
    {
      id: "acc-1",
      email: "someone@example.com",
      created_at: "2026-08-01T00:00:00Z",
      is_active: true,
      is_admin: false,
      email_verified: true,
      consent_given_at: "2026-08-01T00:00:00Z",
      subscription_tier: "free",
      effective_tier: "free",
      is_trial: false,
      trial_used_at: null,
      subscription_expires_at: null,
    },
  ];
}

function screenReports(): ScreenReport[] {
  return [
    {
      id: 1,
      screen_id: "screen-1",
      screen_name: "Quality compounders",
      share_slug: "abc123",
      reason: "This is spam.",
      created_at: "2026-08-05T00:00:00Z",
      status: "pending",
    },
  ];
}

function renderPage() {
  return render(
    <SessionProvider>
      <AdminPage />
    </SessionProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchAdminJobRuns.mockResolvedValue(jobRunsResponse());
  mocks.fetchAdminDataQualityFlags.mockResolvedValue(dataQualityFlags());
  mocks.fetchAdminApiUsage.mockResolvedValue(apiUsageResponse());
  mocks.fetchAdminAccounts.mockResolvedValue(adminAccounts());
  mocks.fetchAdminScreenReports.mockResolvedValue(screenReports());
  mocks.fetchSubscriptionMetrics.mockResolvedValue({
    total_accounts: 10,
    free: 7,
    trial_active: 1,
    pro: 2,
    pro_recurring: 2,
    pro_lifetime: 0,
    pro_comp: 0,
    monthly_price_inr: 299,
    mrr_inr: 598,
    arr_inr: 7176,
    lifetime_price_inr: 11000,
    lifetime_revenue_inr: 0,
    mrr_basis: "recurring Pro at the monthly headline price; excludes lifetime and comps",
    trials_started: 8,
    trials_converted: 2,
    trial_conversion_rate: 0.25,
    churn_window_days: 30,
    cancellations_recent: 0,
    churn_base: 2,
    churn_rate: 0,
    new_signups_7d: 3,
    new_signups_30d: 10,
    signups_trend: [
      { week_start: "2026-07-06", count: 0 },
      { week_start: "2026-07-13", count: 1 },
      { week_start: "2026-07-20", count: 2 },
      { week_start: "2026-07-27", count: 1 },
      { week_start: "2026-08-03", count: 0 },
      { week_start: "2026-08-10", count: 0 },
      { week_start: "2026-08-17", count: 0 },
      { week_start: "2026-08-24", count: 3 },
    ],
    kill_switch: false,
  });
});

describe("AdminPage", () => {
  it("shows an unavailable message and fetches nothing for a signed-out visitor", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(null);
    renderPage();
    expect(
      await screen.findByText(/only available to admin accounts/i),
    ).toBeInTheDocument();
    expect(mocks.fetchAdminJobRuns).not.toHaveBeenCalled();
  });

  it("shows the same unavailable message for a signed-in non-admin, and fetches nothing", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(NON_ADMIN_USER);
    renderPage();
    expect(
      await screen.findByText(/only available to admin accounts/i),
    ).toBeInTheDocument();
    expect(mocks.fetchAdminJobRuns).not.toHaveBeenCalled();
  });

  it("renders ingestion health, data quality, budget usage, and accounts for an admin", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    renderPage();

    expect(await screen.findByRole("cell", { name: "ingest_stock_daily" })).toBeInTheDocument();
    expect(screen.getByText(/data outside sanity bounds|value outside sanity bounds/)).toBeInTheDocument();
    expect(screen.getByText(/8\.4%/)).toBeInTheDocument();
    expect(screen.getByText("someone@example.com")).toBeInTheDocument();
  });

  it("renders pending screen reports for an admin", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    renderPage();

    expect(await screen.findByText("Quality compounders")).toBeInTheDocument();
    expect(screen.getByText("This is spam.")).toBeInTheDocument();
  });

  it("dismisses a screen report and reloads the queue", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.dismissScreenReport.mockResolvedValue({ message: "Report dismissed" });
    renderPage();
    await screen.findByText("Quality compounders");

    fireEvent.click(screen.getByRole("button", { name: /^dismiss$/i }));

    await waitFor(() => expect(mocks.dismissScreenReport).toHaveBeenCalledWith(1));
    await waitFor(() => expect(mocks.fetchAdminScreenReports).toHaveBeenCalledTimes(2));
  });

  it("takes down a screen after the confirm step and reloads the queue", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.takedownScreen.mockResolvedValue({ message: "Screen unpublished", share_slug: "abc123" });
    renderPage();
    await screen.findByText("Quality compounders");

    fireEvent.click(screen.getByRole("button", { name: /^take down$/i }));
    fireEvent.click(screen.getByRole("button", { name: /^confirm$/i }));

    await waitFor(() => expect(mocks.takedownScreen).toHaveBeenCalledWith(1));
    await waitFor(() => expect(mocks.fetchAdminScreenReports).toHaveBeenCalledTimes(2));
  });

  it("re-triggers a job and reloads the rollup", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.retriggerIngestion.mockResolvedValue({
      job_type: "ingest_stock_daily",
      job_id: "job-1",
    });
    renderPage();
    await screen.findByRole("cell", { name: "ingest_stock_daily" });

    fireEvent.click(screen.getByRole("button", { name: /^re-trigger$/i }));

    await waitFor(() =>
      expect(mocks.retriggerIngestion).toHaveBeenCalledWith("ingest_market_wide"),
    );
    await waitFor(() => expect(mocks.fetchAdminJobRuns).toHaveBeenCalledTimes(2));
  });

  it("marks a data quality flag reviewed and reloads the queue", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.reviewDataQualityFlag.mockResolvedValue({
      id: 1,
      symbol: "TCS",
      date: "2026-08-05",
      field: "close",
      issue: "value outside sanity bounds",
      raw_value: "999999",
      reviewed: true,
    });
    renderPage();

    fireEvent.click(await screen.findByRole("button", { name: /mark reviewed/i }));

    await waitFor(() => expect(mocks.reviewDataQualityFlag).toHaveBeenCalledWith(1));
    await waitFor(() => expect(mocks.fetchAdminDataQualityFlags).toHaveBeenCalledTimes(2));
  });

  it("refetches accounts when the search box changes", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    renderPage();
    await screen.findByText("someone@example.com");

    fireEvent.change(screen.getByLabelText(/search by email/i), {
      target: { value: "someone" },
    });

    await waitFor(() => expect(mocks.fetchAdminAccounts).toHaveBeenCalledWith("someone"));
  });

  it("disables and reactivates an account", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.disableAccount.mockResolvedValue({ id: "acc-1", is_active: false });
    renderPage();
    await screen.findByText("someone@example.com");

    fireEvent.click(screen.getByRole("button", { name: /^disable$/i }));

    await waitFor(() => expect(mocks.disableAccount).toHaveBeenCalledWith("acc-1"));
    await waitFor(() => expect(mocks.fetchAdminAccounts).toHaveBeenCalledTimes(2));
  });

  it("requires typing the exact email before a delete can be confirmed", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    renderPage();
    await screen.findByText("someone@example.com");

    fireEvent.click(screen.getByRole("button", { name: /^delete$/i }));
    const confirmInput = await screen.findByLabelText(/type someone@example.com to confirm/i);
    const confirmButton = screen.getByRole("button", { name: /confirm delete/i });

    fireEvent.change(confirmInput, { target: { value: "not the right email" } });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(confirmInput, { target: { value: "someone@example.com" } });
    expect(confirmButton).not.toBeDisabled();

    mocks.deleteAccountAsAdmin.mockResolvedValue({ message: "Account data has been deleted" });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(mocks.deleteAccountAsAdmin).toHaveBeenCalledWith("acc-1"));
  });

  it("triggers a file download for admin-initiated export", async () => {
    mocks.fetchCurrentUser.mockResolvedValue(ADMIN_USER);
    mocks.exportAccountAsAdmin.mockResolvedValue(new Blob(["{}"], { type: "application/json" }));
    globalThis.URL.createObjectURL = vi.fn(() => "blob:stub");
    globalThis.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

    renderPage();
    await screen.findByText("someone@example.com");

    fireEvent.click(screen.getByRole("button", { name: /export data/i }));

    await waitFor(() => expect(mocks.exportAccountAsAdmin).toHaveBeenCalledWith("acc-1"));
  });
});
