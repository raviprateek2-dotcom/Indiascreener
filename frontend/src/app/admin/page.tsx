"use client";

/**
 * Admin dashboard -- BUILD_PLAN.md Prompt 11.
 *
 * The `status !== "signed-in" || !user.is_admin` gate below is
 * presentation only, exactly like SiteHeader.tsx's private-links
 * comment already says for the nav: it makes the page not render for
 * the wrong audience, but the actual security boundary is
 * get_current_admin on every backend route (app/api/deps.py), which
 * this page's own fetch calls hit regardless of what this component
 * renders. A non-admin who somehow lands here sees a message, not data
 * -- every fetcher below would 403 anyway.
 */

import { useCallback, useState } from "react";

import { AdminAccountsPanel } from "@/components/AdminAccountsPanel";
import { AdminApiUsagePanel } from "@/components/AdminApiUsagePanel";
import { AdminDataQualityPanel } from "@/components/AdminDataQualityPanel";
import { AdminJobRunsPanel } from "@/components/AdminJobRunsPanel";
import { AdminScreenReportsPanel } from "@/components/AdminScreenReportsPanel";
import { AdminSubscriptionPanel } from "@/components/AdminSubscriptionPanel";
import { AdminUniverseHealthPanel } from "@/components/AdminUniverseHealthPanel";
import { useSession } from "@/components/SessionProvider";
import { ApiError } from "@/lib/session";
import {
  disableAccount,
  dismissScreenReport,
  exportAccountAsAdmin,
  deleteAccountAsAdmin,
  fetchAdminAccounts,
  fetchAdminApiUsage,
  fetchAdminDataQualityFlags,
  fetchAdminJobRuns,
  fetchAdminScreenReports,
  fetchSubscriptionMetrics,
  fetchUniverseHealth,
  grantAccountTrial,
  reactivateAccount,
  retriggerIngestion,
  reviewDataQualityFlag,
  setAccountTier,
  takedownScreen,
} from "@/lib/session";
import { useAsyncResource } from "@/lib/useAsyncResource";

export default function AdminPage() {
  const { status, user } = useSession();
  // Hooks can't be called conditionally, but firing four admin-only
  // fetches for every visitor who merely lands on /admin -- signed-out,
  // signed-in-but-not-admin -- is still wrong even though the backend's
  // get_current_admin dependency would 403 every one of them. Each
  // loader below checks isAdmin itself and stays pending until it's
  // true, so the real fetchers only ever run for an actual admin.
  const isAdmin = status === "signed-in" && user.is_admin;

  const loadJobRuns = useCallback(
    () => (isAdmin ? fetchAdminJobRuns() : new Promise<never>(() => {})),
    [isAdmin],
  );
  const jobRuns = useAsyncResource(loadJobRuns);

  const loadFlags = useCallback(
    () => (isAdmin ? fetchAdminDataQualityFlags(false) : new Promise<never>(() => {})),
    [isAdmin],
  );
  const flags = useAsyncResource(loadFlags);
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const loadUsage = useCallback(
    () => (isAdmin ? fetchAdminApiUsage() : new Promise<never>(() => {})),
    [isAdmin],
  );
  const usage = useAsyncResource(loadUsage);

  const [search, setSearch] = useState("");
  const loadAccounts = useCallback(
    () => (isAdmin ? fetchAdminAccounts(search || undefined) : new Promise<never>(() => {})),
    [isAdmin, search],
  );
  const accounts = useAsyncResource(loadAccounts);
  const [busyAccountId, setBusyAccountId] = useState<string | null>(null);
  const [accountActionError, setAccountActionError] = useState<string | null>(null);

  const loadScreenReports = useCallback(
    () => (isAdmin ? fetchAdminScreenReports() : new Promise<never>(() => {})),
    [isAdmin],
  );
  const screenReports = useAsyncResource(loadScreenReports);
  const [busyReportId, setBusyReportId] = useState<number | null>(null);
  const [reportActionError, setReportActionError] = useState<string | null>(null);

  const loadSubMetrics = useCallback(
    () => (isAdmin ? fetchSubscriptionMetrics() : new Promise<never>(() => {})),
    [isAdmin],
  );
  const subMetrics = useAsyncResource(loadSubMetrics);

  const loadUniverseHealth = useCallback(
    () => (isAdmin ? fetchUniverseHealth() : new Promise<never>(() => {})),
    [isAdmin],
  );
  const universeHealth = useAsyncResource(loadUniverseHealth);

  async function handleRetrigger(jobType: string) {
    await retriggerIngestion(jobType);
    jobRuns.reload();
  }

  async function handleReview(flagId: number) {
    setReviewingId(flagId);
    try {
      await reviewDataQualityFlag(flagId);
      flags.reload();
    } finally {
      setReviewingId(null);
    }
  }

  async function withAccountAction(id: string, action: () => Promise<void>) {
    setBusyAccountId(id);
    setAccountActionError(null);
    try {
      await action();
      accounts.reload();
    } catch (err) {
      setAccountActionError(
        err instanceof ApiError ? err.message : "That action couldn't be completed.",
      );
    } finally {
      setBusyAccountId(null);
    }
  }

  async function handleDisable(id: string) {
    await withAccountAction(id, async () => {
      await disableAccount(id);
    });
  }

  async function handleReactivate(id: string) {
    await withAccountAction(id, async () => {
      await reactivateAccount(id);
    });
  }

  async function handleDelete(id: string) {
    await withAccountAction(id, async () => {
      await deleteAccountAsAdmin(id);
    });
  }

  async function handleTakedown(reportId: number) {
    setBusyReportId(reportId);
    setReportActionError(null);
    try {
      await takedownScreen(reportId);
      screenReports.reload();
    } catch (err) {
      setReportActionError(
        err instanceof ApiError ? err.message : "That action couldn't be completed.",
      );
    } finally {
      setBusyReportId(null);
    }
  }

  async function handleDismiss(reportId: number) {
    setBusyReportId(reportId);
    setReportActionError(null);
    try {
      await dismissScreenReport(reportId);
      screenReports.reload();
    } catch (err) {
      setReportActionError(
        err instanceof ApiError ? err.message : "That action couldn't be completed.",
      );
    } finally {
      setBusyReportId(null);
    }
  }

  async function handleSetTier(id: string, tier: string) {
    await withAccountAction(id, async () => {
      await setAccountTier(id, tier);
      subMetrics.reload();
    });
  }

  async function handleGrantTrial(id: string) {
    await withAccountAction(id, async () => {
      await grantAccountTrial(id);
      subMetrics.reload();
    });
  }

  async function handleExport(id: string) {
    setBusyAccountId(id);
    setAccountActionError(null);
    try {
      const blob = await exportAccountAsAdmin(id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `indiscreener-export-${id}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setAccountActionError("The export couldn't be generated.");
    } finally {
      setBusyAccountId(null);
    }
  }

  if (status === "checking") {
    return (
      <main className="mx-auto max-w-5xl px-6 py-10 lg:px-8 lg:py-14">
        <p className="text-body text-text-secondary">Loading…</p>
      </main>
    );
  }

  if (status !== "signed-in" || !user.is_admin) {
    return (
      <main className="mx-auto max-w-md px-6 py-14 lg:py-20">
        <h1 className="font-display text-section-heading text-text-primary">Admin</h1>
        <p className="mt-4 text-body text-text-secondary">
          This page is only available to admin accounts.
        </p>
      </main>
    );
  }

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-10 px-6 py-10 lg:px-8 lg:py-14">
      <h1 className="font-display text-section-heading text-text-primary">Admin</h1>

      {universeHealth.data && (
        <AdminUniverseHealthPanel
          data={universeHealth.data}
          onRefresh={() => universeHealth.reload()}
        />
      )}

      <section className="flex flex-col gap-4" aria-labelledby="subscription-heading">
        <h2 id="subscription-heading" className="font-display text-card-heading text-text-primary">
          Subscriptions
        </h2>
        <AdminSubscriptionPanel
          data={subMetrics.data}
          loading={subMetrics.loading}
          error={subMetrics.error}
          onReload={() => subMetrics.reload()}
        />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="job-runs-heading">
        <h2 id="job-runs-heading" className="font-display text-card-heading text-text-primary">
          Ingestion health
        </h2>
        <AdminJobRunsPanel
          data={jobRuns.data}
          loading={jobRuns.loading}
          error={jobRuns.error}
          onRetrigger={handleRetrigger}
        />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="data-quality-heading">
        <h2 id="data-quality-heading" className="font-display text-card-heading text-text-primary">
          Data quality review
        </h2>
        <AdminDataQualityPanel
          flags={flags.data}
          loading={flags.loading}
          error={flags.error}
          reviewingId={reviewingId}
          onReview={handleReview}
        />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="api-usage-heading">
        <h2 id="api-usage-heading" className="font-display text-card-heading text-text-primary">
          IndianAPI budget usage
        </h2>
        <AdminApiUsagePanel data={usage.data} loading={usage.loading} error={usage.error} />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="accounts-heading">
        <h2 id="accounts-heading" className="font-display text-card-heading text-text-primary">
          Accounts
        </h2>
        <AdminAccountsPanel
          accounts={accounts.data}
          loading={accounts.loading}
          error={accounts.error}
          search={search}
          onSearchChange={setSearch}
          busyId={busyAccountId}
          actionError={accountActionError}
          onDisable={handleDisable}
          onReactivate={handleReactivate}
          onExport={handleExport}
          onDelete={handleDelete}
          onSetTier={handleSetTier}
          onGrantTrial={handleGrantTrial}
        />
      </section>

      <section className="flex flex-col gap-4" aria-labelledby="screen-reports-heading">
        <h2 id="screen-reports-heading" className="font-display text-card-heading text-text-primary">
          Screen reports
        </h2>
        <AdminScreenReportsPanel
          reports={screenReports.data}
          loading={screenReports.loading}
          error={screenReports.error}
          busyId={busyReportId}
          actionError={reportActionError}
          onTakedown={handleTakedown}
          onDismiss={handleDismiss}
        />
      </section>
    </main>
  );
}
