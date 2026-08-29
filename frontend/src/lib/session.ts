/**
 * Client-side access to authenticated endpoints.
 *
 * Every call goes through the same-origin proxy at /api/backend/*, never
 * to the backend directly — see that route handler for why.
 *
 * **No token is ever stored or read here.** `access_token` and
 * `refresh_token` are httpOnly, so this module could not read them if it
 * wanted to; `credentials: "same-origin"` lets the browser attach them
 * without JavaScript ever seeing the values. That is CLAUDE.md rule 6
 * enforced by the platform rather than by our own discipline.
 *
 * The one cookie this file does read is `csrf_token`, which is
 * deliberately not httpOnly. Echoing it into the X-CSRF-Token header is
 * the client half of the backend's double-submit check: a cross-site
 * request can send the cookie but cannot read it, so it cannot produce
 * the matching header.
 */

import type {
  AdminAccount,
  Alert,
  AlertTriggers,
  ApiUsageResponse,
  CapitalGainsReport,
  CompanyDetail,
  CompanyRosterItem,
  DataQualityFlag,
  DiscoverScreen,
  DslAutocomplete,
  DslParseResult,
  DslRenderResult,
  EnrichedWatchlist,
  GlossaryTerm,
  HoldingsResponse,
  ImportTransactionsResult,
  JobRunsResponse,
  KeyMetricsPreference,
  MyScreen,
  NotificationsResponse,
  PortfolioAnalyticsResponse,
  PortfolioDeltas,
  ScreenerMetrics,
  ScreenerPreset,
  ScreenerRunResult,
  ScreenReport,
  TechnicalScanner,
  TechnicalScannerRunResponse,
  Transaction,
  User,
  VapidPublicKeyResponse,
  WatchlistDigest,
  XirrResponse,
} from "./types";
import { toast } from "sonner";
import { z } from "zod";
import * as Sentry from "@sentry/nextjs";
import * as schemas from "./schemas";

const BASE = "/api/backend";

/**
 * Validate a response against its Zod schema, but NEVER throw on a
 * mismatch: a schema that has drifted from the real backend response
 * must not take down a page that was otherwise working. Instead the
 * drift is reported loudly (console in dev, Sentry in prod) so it gets
 * fixed, and the raw payload is returned so the UI keeps rendering.
 *
 * This is the deliberate difference from lib/api.ts's SSR fetches, which
 * `.parse()` (hard-throw): there a drift surfaces as a build/render
 * error caught before ship, whereas here it would hit a live user. The
 * previous state -- validation simply skipped for ~75 of 76 client
 * calls -- meant drift was silent AND unreported; this makes it
 * observable without making it user-facing.
 */
function validate<T>(payload: unknown, schema: z.ZodTypeAny | undefined, path: string): T {
  if (schema) {
    const result = schema.safeParse(payload);
    if (!result.success) {
      const message = `Response for "${path}" did not match its schema (returning raw payload)`;
      if (process.env.NODE_ENV !== "production") {
        // warn, not error: the page still renders (raw payload is returned);
        // this is an observability signal that a schema has drifted from the
        // real response, not a failure the user experiences.
        console.warn(message, result.error.issues);
      }
      Sentry.captureException(new Error(message), {
        extra: { path, issues: result.error.issues },
      });
    }
  }
  // Raw payload is returned in all cases (typed by the caller's own
  // annotation). The schema is a runtime observability check, deliberately
  // not the source of the compile-time type -- the hand-written types in
  // types.ts stay authoritative, so wiring a schema in can never introduce
  // a build error from a minor schema/type divergence.
  return payload as T;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export class UpgradeRequiredError extends ApiError {
  readonly currentTier: string;
  readonly requiredTier: string[];
  constructor(detail: { current_tier: string; required_tier: string[] }) {
    super(403, "This feature requires a Pro subscription.");
    this.name = "UpgradeRequiredError";
    this.currentTier = detail.current_tier;
    this.requiredTier = detail.required_tier;
  }
}

function csrfToken(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)csrf_token=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function request<T>(
  path: string,
  // `schema` is z.ZodTypeAny, deliberately NOT z.ZodType<T>: it's a
  // runtime observability check (see validate()), not the source of the
  // compile-time type. Decoupling means a schema that is narrower than
  // the hand-written response type -- e.g. userSchema not yet listing a
  // newly-added field -- can be wired in without a build error, and
  // (because zod objects strip unknown keys by default) without a false
  // "drift" report either. types.ts stays authoritative for `T`.
  init: { method?: string; body?: unknown; schema?: z.ZodTypeAny } = {},
): Promise<T> {
  const method = init.method ?? "GET";
  const headers: Record<string, string> = {};

  if (init.body !== undefined) headers["Content-Type"] = "application/json";
  if (method !== "GET") {
    const token = csrfToken();
    if (token) headers["X-CSRF-Token"] = token;
  }

  const res = await fetch(`${BASE}/${path}`, {
    method,
    headers,
    credentials: "same-origin",
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  if (res.status === 204) return undefined as T;

  const text = await res.text();
  const payload = text ? JSON.parse(text) : null;

  if (!res.ok) {
    if (
      res.status === 403 &&
      payload?.detail &&
      typeof payload.detail === "object" &&
      payload.detail.error === "upgrade_required"
    ) {
      toast("This feature requires Pro", {
        description: "Upgrade to unlock all features.",
        action: { label: "View plans", onClick: () => { window.location.href = "/pricing"; } },
        duration: 6000,
      });
      throw new UpgradeRequiredError(payload.detail);
    }
    const detail =
      payload && typeof payload.detail === "string"
        ? payload.detail
        : `Request failed (${res.status})`;
    throw new ApiError(res.status, detail);
  }

  return validate(payload, init.schema, path);
}

// --- companies (Prompt 19 command palette) -------------------------------

export function fetchCompanyList(): Promise<{ companies: CompanyRosterItem[] }> {
  return request("companies", {
    schema: z.object({ companies: z.array(schemas.companyRosterItemSchema) }),
  });
}

// --- auth ---------------------------------------------------------------

export function signup(input: {
  email: string;
  password: string;
  consent_given: boolean;
  consent_version: string;
}): Promise<User> {
  return request<User>("auth/signup", {
    method: "POST",
    body: input,
    schema: schemas.userSchema,
  });
}

export function login(email: string, password: string): Promise<User> {
  return request<User>("auth/login", {
    method: "POST",
    body: { email, password },
    schema: schemas.userSchema,
  });
}

export function logout(): Promise<{ message: string }> {
  return request("auth/logout", { method: "POST" });
}

export function resendVerification(): Promise<{ message: string }> {
  return request("auth/resend-verification", { method: "POST" });
}

/**
 * Returns null when signed out rather than throwing. "Not logged in" is
 * the expected state for most visitors, not an error condition, and
 * making callers try/catch it would push that mistake into every page.
 */
export async function fetchCurrentUser(): Promise<User | null> {
  try {
    return await request<User>("auth/me", { schema: schemas.userSchema });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) return null;
    throw error;
  }
}

export function requestPasswordReset(email: string): Promise<{ message: string }> {
  return request("auth/password-reset/request", { method: "POST", body: { email } });
}

export function confirmPasswordReset(
  token: string,
  newPassword: string,
): Promise<{ message: string }> {
  return request("auth/password-reset/confirm", {
    method: "POST",
    body: { token, new_password: newPassword },
  });
}

export function verifyEmail(token: string): Promise<{ message: string }> {
  return request(`auth/verify-email?token=${encodeURIComponent(token)}`);
}

// --- watchlist ----------------------------------------------------------

export function fetchEnrichedWatchlist(): Promise<EnrichedWatchlist> {
  return request("watchlist/enriched", { schema: schemas.enrichedWatchlistSchema });
}

export function fetchWatchlistDigest(): Promise<WatchlistDigest> {
  return request("watchlist/digest", { schema: schemas.watchlistDigestSchema });
}

export function addToWatchlist(symbol: string): Promise<{ id: number; symbol: string }> {
  return request("watchlist", { method: "POST", body: { symbol } });
}

export function removeFromWatchlist(itemId: number): Promise<void> {
  return request(`watchlist/${itemId}`, { method: "DELETE" });
}

// --- alerts -------------------------------------------------------------

export function fetchAlerts(): Promise<{ alerts: Alert[]; disclaimer: string }> {
  return request("alerts", {
    schema: z.object({ alerts: z.array(schemas.alertSchema), disclaimer: z.string() }),
  });
}

export function createAlert(input: {
  // Omitted (not empty-string) for screener_trigger, whose screen_id
  // lives inside `condition` instead -- the backend rejects a
  // screener_trigger alert that also carries a symbol.
  symbol?: string;
  condition: Record<string, unknown>;
  notify_email: boolean;
  notify_push?: boolean;
  notify_telegram?: boolean;
  notify_whatsapp?: boolean;
}): Promise<{ alert: Alert; disclaimer: string }> {
  return request("alerts", { method: "POST", body: input });
}

// --- messaging alert channels (Telegram / WhatsApp) ---------------------

export type MessagingChannelState = {
  linked: boolean;
  configured: boolean;
};

export type MessagingChannels = {
  telegram: MessagingChannelState;
  whatsapp: MessagingChannelState;
};

export function fetchMessagingChannels(): Promise<MessagingChannels> {
  return request("account/messaging-channels");
}

export function updateMessagingChannels(input: {
  telegram_chat_id?: string;
  whatsapp_phone?: string;
  clear_telegram?: boolean;
  clear_whatsapp?: boolean;
}): Promise<MessagingChannels> {
  return request("account/messaging-channels", { method: "PUT", body: input });
}

export function deleteAlert(alertId: string): Promise<void> {
  return request(`alerts/${alertId}`, { method: "DELETE" });
}

export function fetchAlertTriggers(alertId: string): Promise<AlertTriggers> {
  return request(`alerts/${alertId}/triggers`, { schema: schemas.alertTriggersSchema });
}

// --- screener_trigger / technical_signal picker sources (Prompt 20) ------

export function fetchMyScreens(): Promise<MyScreen[]> {
  return request("screener/screens/mine", { schema: z.array(schemas.myScreenSchema) });
}

/**
 * Owner-only visibility/metadata update on an existing screen -- never
 * touches query_json (see backend's publish_screen docstring: editing
 * the query means cloning it, not silently mutating something others
 * may already be looking at on the discover feed). name/description
 * are only changed when sent; is_public is always required, so a bare
 * visibility toggle sends just that and leaves the rest untouched.
 */
export function updateScreenVisibility(
  slug: string,
  input: { is_public: boolean; name?: string; description?: string },
): Promise<{ share_slug: string; name: string; type: string }> {
  return request(`screener/screens/${encodeURIComponent(slug)}`, {
    method: "PATCH",
    body: input,
  });
}

/** Copies a public screen into the caller's own account as a new,
 * private-by-default row -- the source screen is never modified. */
export function cloneScreen(
  slug: string,
): Promise<{ share_slug: string; name: string; type: string }> {
  return request(`screener/screens/${encodeURIComponent(slug)}/clone`, { method: "POST" });
}

export function fetchTechnicalScanners(): Promise<TechnicalScanner[]> {
  return request("screener/technical/scanners", { schema: z.array(schemas.technicalScannerSchema) });
}

export function runTechnicalScanner(input: {
  slug: string;
  sort_by?: string | null;
  sort_dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}): Promise<TechnicalScannerRunResponse> {
  return request("screener/technical/run", { method: "POST", body: input });
}

// --- notifications (Prompt 20) -------------------------------------------

export function fetchNotifications(unreadOnly = false): Promise<NotificationsResponse> {
  return request(`notifications${unreadOnly ? "?unread_only=true" : ""}`, {
    schema: schemas.notificationsResponseSchema,
  });
}

export function markNotificationRead(notificationId: string): Promise<{ ok: boolean }> {
  return request(`notifications/${notificationId}/read`, { method: "POST" });
}

export function markAllNotificationsRead(): Promise<{ marked_read: number }> {
  return request("notifications/read-all", { method: "POST" });
}

// --- web push (Prompt 20) -------------------------------------------------

export function fetchVapidPublicKey(): Promise<VapidPublicKeyResponse> {
  return request("push/vapid-public-key", { schema: schemas.vapidPublicKeyResponseSchema });
}

export function subscribeToPush(input: {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}): Promise<{ ok: boolean }> {
  return request("push/subscribe", { method: "POST", body: input });
}

export function unsubscribeFromPush(endpoint: string): Promise<{ ok: boolean }> {
  return request("push/unsubscribe", { method: "POST", body: { endpoint } });
}

// --- screener metadata --------------------------------------------------

/**
 * The evaluator's own metric registry, used to generate the rule
 * builder. Public, but routed through the same proxy as everything else
 * so there is exactly one path from the browser to the backend.
 */
export function fetchScreenerMetrics(): Promise<ScreenerMetrics> {
  return request("screener/metrics", { schema: schemas.screenerMetricsSchema });
}

export function fetchScreenerPresets(): Promise<ScreenerPreset[]> {
  return request("screener/presets", { schema: z.array(schemas.screenerPresetSchema) });
}

// --- Backtesting (Prompt 22) -------------------------------------------------
export interface BacktestResult {
  window?: { start: string; end: string; capped: boolean };
  params?: { lookback: string; rebalance: string; notional: number };
  summary: {
    cagr_pct: number | null;
    max_drawdown_pct: number | null;
    sharpe: number | null;
    total_return_pct: number | null;
    win_rate_pct: number | null;
  };
  nav_curve: { date: string; nav: number }[];
  holdings?: { date: string; matches: number; symbols: string[] }[];
  benchmark: null;
  notes?: string[];
  disclosures: string[];
}

export function fetchBacktestPresets(): Promise<{
  presets: { label: string; cached: boolean; result: BacktestResult }[];
}> {
  return request("backtest/presets");
}

export function runBacktest(payload: {
  query_json: Record<string, unknown>;
  lookback: string;
  rebalance: string;
  notional?: number;
  label?: string;
}): Promise<{ label: string | null; cached: boolean; result: BacktestResult }> {
  return request("backtest/run", { method: "POST", body: payload });
}

export function fetchDiscoverFeed(
  sort: "popularity" | "recency" = "popularity",
  limit = 20,
  offset = 0,
): Promise<DiscoverScreen[]> {
  return request(`screener/discover?sort=${sort}&limit=${limit}&offset=${offset}`, {
    schema: z.array(schemas.discoverScreenSchema),
  });
}

export function reportScreen(slug: string, reason: string): Promise<{ message: string }> {
  return request(`screener/screens/${encodeURIComponent(slug)}/report`, {
    method: "POST",
    body: { reason },
  });
}

export function runScreen(input: {
  query: object;
  sort_by?: string | null;
  sort_dir?: "asc" | "desc";
  limit?: number;
  offset?: number;
}): Promise<ScreenerRunResult> {
  return request("screener/run", {
    method: "POST",
    body: input,
    schema: schemas.screenerRunResultSchema,
  });
}

export function shareScreen(input: {
  name: string;
  type: "fundamental" | "technical";
  query: object;
  is_public?: boolean;
  description?: string;
}): Promise<{ share_slug: string; name: string; type: string }> {
  return request("screener/share", { method: "POST", body: input });
}

export function fetchSharedScreen(
  slug: string,
): Promise<{ name: string; type: string; query: Record<string, unknown>; is_preset: boolean }> {
  return request(`screener/share/${encodeURIComponent(slug)}`);
}

// --- screener DSL (Prompt 17 Slice B) --------------------------------------

export function parseDsl(text: string): Promise<DslParseResult> {
  return request("screener/dsl/parse", {
    method: "POST",
    body: { text },
    schema: schemas.dslParseResultSchema,
  });
}

export function renderDsl(query: object): Promise<DslRenderResult> {
  return request("screener/dsl/render", {
    method: "POST",
    body: { query },
    schema: schemas.dslRenderResultSchema,
  });
}

export function fetchDslAutocomplete(): Promise<DslAutocomplete> {
  return request("screener/dsl/autocomplete", { schema: schemas.dslAutocompleteSchema });
}

// --- learning layer -------------------------------------------------------

/**
 * GET /learn/glossary/{slug} is public, but still routed through the
 * same proxy as everything else client-side -- one path from browser to
 * backend, per this file's own header comment. A metric like "pe" or
 * "roe" renders many times on one page (screener columns, compare
 * table, watchlist headers), so results are cached in memory for the
 * life of the page rather than refetched per <MetricLabel> instance.
 */
const glossaryCache = new Map<string, Promise<GlossaryTerm>>();

export function fetchGlossaryTerm(slug: string): Promise<GlossaryTerm> {
  const cached = glossaryCache.get(slug);
  if (cached) return cached;

  const promise = request<GlossaryTerm>(`learn/glossary/${encodeURIComponent(slug)}`, {
    schema: schemas.glossaryTermSchema,
  });
  // A failed fetch (network error, unknown slug) must not be remembered
  // as the permanent answer -- evict on rejection so the next popover
  // open gets a fresh attempt instead of a cached failure forever.
  promise.catch(() => glossaryCache.delete(slug));
  if (glossaryCache.size > 1000) {
    glossaryCache.clear();
  }
  glossaryCache.set(slug, promise);
  return promise;
}

// --- portfolio tracking (Prompt 10) --------------------------------------

export function fetchTransactions(): Promise<Transaction[]> {
  return request("portfolio/transactions", { schema: z.array(schemas.transactionSchema) });
}

export function recordTransaction(input: {
  symbol: string;
  transaction_type: "buy" | "sell";
  quantity: number;
  price: number;
  transaction_date: string;
  fees?: number | null;
}): Promise<Transaction> {
  return request("portfolio/transactions", {
    method: "POST",
    body: input,
    schema: schemas.transactionSchema,
  });
}

/**
 * Takes the CSV file's text content directly, not a multipart upload --
 * this app has no python-multipart dependency on the backend, so the
 * caller reads the File client-side (FileReader) and passes the text
 * here. All-or-nothing: a non-empty `errors` array means nothing was
 * written, not a partial import to reconcile.
 */
export function importTransactionsCsv(csvText: string): Promise<ImportTransactionsResult> {
  return request("portfolio/transactions/import", {
    method: "POST",
    body: { csv_text: csvText },
    schema: schemas.importTransactionsResultSchema,
  });
}

export function deleteTransaction(transactionId: string): Promise<void> {
  return request(`portfolio/transactions/${transactionId}`, { method: "DELETE" });
}

export function fetchHoldings(): Promise<HoldingsResponse> {
  return request("portfolio/holdings", { schema: schemas.holdingsResponseSchema });
}

export function fetchXirr(): Promise<XirrResponse> {
  return request("portfolio/xirr", { schema: schemas.xirrResponseSchema });
}

export function fetchCapitalGains(financialYear: string): Promise<CapitalGainsReport> {
  return request(`portfolio/capital-gains?financial_year=${encodeURIComponent(financialYear)}`, {
    schema: schemas.capitalGainsReportSchema,
  });
}

export function fetchPortfolioDeltas(): Promise<PortfolioDeltas> {
  return request("portfolio/deltas", { schema: schemas.portfolioDeltasSchema });
}

// --- admin dashboard (Prompt 11) -----------------------------------------

export function fetchAdminJobRuns(): Promise<JobRunsResponse> {
  return request("admin/job-runs", { schema: schemas.jobRunsResponseSchema });
}

export function retriggerIngestion(jobType: string): Promise<{ job_type: string; job_id: string }> {
  return request("admin/ingestion/retrigger", { method: "POST", body: { job_type: jobType } });
}

export function fetchAdminDataQualityFlags(
  reviewed: boolean | null = false,
): Promise<DataQualityFlag[]> {
  const query = reviewed === null ? "" : `?reviewed=${reviewed}`;
  return request(`admin/data-quality-flags${query}`, {
    schema: z.array(schemas.dataQualityFlagSchema),
  });
}

export function reviewDataQualityFlag(flagId: number): Promise<DataQualityFlag> {
  return request(`admin/data-quality-flags/${flagId}/review`, {
    method: "POST",
    schema: schemas.dataQualityFlagSchema,
  });
}

export function fetchAdminApiUsage(): Promise<ApiUsageResponse> {
  return request("admin/api-usage", { schema: schemas.apiUsageResponseSchema });
}

export function fetchAdminAccounts(search?: string): Promise<AdminAccount[]> {
  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  return request(`admin/accounts${query}`, { schema: z.array(schemas.adminAccountSchema) });
}

export function disableAccount(accountId: string): Promise<{ id: string; is_active: boolean }> {
  return request(`admin/accounts/${accountId}/disable`, { method: "POST" });
}

export function reactivateAccount(accountId: string): Promise<{ id: string; is_active: boolean }> {
  return request(`admin/accounts/${accountId}/reactivate`, { method: "POST" });
}

export function deleteAccountAsAdmin(accountId: string): Promise<{ message: string }> {
  return request(`admin/accounts/${accountId}/deletion`, { method: "POST" });
}

export function fetchAdminScreenReports(statusFilter = "pending"): Promise<ScreenReport[]> {
  return request(`admin/screen-reports?status_filter=${encodeURIComponent(statusFilter)}`, {
    schema: z.array(schemas.screenReportSchema),
  });
}

export function takedownScreen(
  reportId: number,
): Promise<{ message: string; share_slug: string | null }> {
  return request(`admin/screen-reports/${reportId}/takedown`, { method: "POST" });
}

export function dismissScreenReport(reportId: number): Promise<{ message: string }> {
  return request(`admin/screen-reports/${reportId}/dismiss`, { method: "POST" });
}

/**
 * Same file-download shape as exportScreen below -- an admin-triggered
 * export is still a file, not JSON to render inline.
 */
export async function exportAccountAsAdmin(accountId: string): Promise<Blob> {
  const token = csrfToken();
  const res = await fetch(`${BASE}/admin/accounts/${accountId}/export`, {
    method: "POST",
    headers: token ? { "X-CSRF-Token": token } : {},
    credentials: "same-origin",
  });
  if (!res.ok) throw new ApiError(res.status, "The export couldn't be generated.");
  return res.blob();
}

/**
 * Export is a file download, not JSON, so it bypasses `request` and
 * reads the response as a blob. The proxy passes the body through as
 * bytes for exactly this case.
 */
export async function exportScreen(
  query: object,
  format: "csv" | "xlsx",
): Promise<Blob> {
  const token = csrfToken();
  const res = await fetch(`${BASE}/screener/export`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { "X-CSRF-Token": token } : {}),
    },
    credentials: "same-origin",
    body: JSON.stringify({ query, format }),
  });
  if (!res.ok) throw new ApiError(res.status, "The export couldn't be generated.");
  return res.blob();
}

// --- key metrics header (Prompt 18c) --------------------------------------

export function fetchKeyMetricsPreference(): Promise<KeyMetricsPreference> {
  return request("account/key-metrics", { schema: schemas.keyMetricsPreferenceSchema });
}

export function updateKeyMetricsPreference(
  metrics: string[],
): Promise<{ selected: string[]; is_default: boolean }> {
  return request("account/key-metrics", { method: "PUT", body: { metrics } });
}

export function resetKeyMetricsPreference(): Promise<{
  selected: string[];
  is_default: boolean;
}> {
  return request("account/key-metrics", { method: "DELETE" });
}

// --- account: community-screen handle ---------------------------------

/**
 * None/empty clears the handle -- the account reads as "Anonymous" on
 * public screens again. Validated server-side regardless of what this
 * form allows (see backend/app/services/handle.py).
 */
export function updateHandle(handle: string | null): Promise<{ handle: string | null }> {
  return request("account/handle", { method: "PUT", body: { handle } });
}

// --- account: self-service DPDP export/deletion ---------------------------

/**
 * Same file-download shape as exportAccountAsAdmin/exportScreen above --
 * bypasses `request` because it returns a Blob, not JSON.
 */
export async function exportSelfAccount(): Promise<Blob> {
  const token = csrfToken();
  const res = await fetch(`${BASE}/account/export`, {
    method: "POST",
    headers: token ? { "X-CSRF-Token": token } : {},
    credentials: "same-origin",
  });
  if (!res.ok) throw new ApiError(res.status, "The export couldn't be generated.");
  return res.blob();
}

export function deleteSelfAccount(): Promise<{ message: string }> {
  return request("account/deletion", { method: "POST" });
}

/**
 * Re-fetches company detail *with the browser's own cookies attached*
 * (unlike lib/api.ts's server-side fetchCompanyDetail, which never
 * forwards a visitor's session and is what the cached SSR page uses).
 * Only called client-side, only for a signed-in visitor who has a
 * non-default key-metrics selection -- see components/KeyMetricsHeader.tsx.
 */
export function fetchCompanyDetailClient(symbol: string): Promise<CompanyDetail> {
  return request(`companies/${encodeURIComponent(symbol.toUpperCase())}`, {
    schema: schemas.companyDetailSchema,
  });
}

export function fetchPortfolioAnalytics(): Promise<PortfolioAnalyticsResponse> {
  return request<PortfolioAnalyticsResponse>("portfolio/analytics");
}

// --- admin subscription management (Prompt 21) ------------------------------

export type SignupsTrendPoint = { week_start: string; count: number };

export type SubscriptionMetrics = {
  // account mix (snapshot)
  total_accounts: number;
  free: number;
  trial_active: number;
  pro: number;
  pro_recurring: number;
  pro_lifetime: number;
  pro_comp: number;
  // revenue
  monthly_price_inr: number;
  mrr_inr: number;
  arr_inr: number;
  lifetime_price_inr: number;
  lifetime_revenue_inr: number;
  mrr_basis: string;
  // trial conversion
  trials_started: number;
  trials_converted: number;
  trial_conversion_rate: number;
  // churn (trailing window)
  churn_window_days: number;
  cancellations_recent: number;
  churn_base: number;
  churn_rate: number;
  // growth
  new_signups_7d: number;
  new_signups_30d: number;
  signups_trend: SignupsTrendPoint[];
  // ops
  kill_switch: boolean;
};

export function fetchSubscriptionMetrics(): Promise<SubscriptionMetrics> {
  return request("admin/subscription-metrics");
}

export function setAccountTier(
  accountId: string,
  tier: string,
  expiresAt?: string,
): Promise<{ id: string; subscription_tier: string; effective_tier: string }> {
  return request(`admin/accounts/${accountId}/set-tier`, {
    method: "POST",
    body: { tier, expires_at: expiresAt ?? null },
  });
}

export function grantAccountTrial(
  accountId: string,
): Promise<{ id: string; trial_used_at: string; effective_tier: string }> {
  return request(`admin/accounts/${accountId}/grant-trial`, { method: "POST" });
}

export function toggleKillSwitch(
  enabled: boolean,
): Promise<{ kill_switch: boolean }> {
  return request("admin/kill-switch", { method: "POST", body: { enabled } });
}

export function fetchUniverseHealth(): Promise<import("./types").UniverseHealthResponse> {
  return request("admin/universe-health");
}

// --- subscription (Prompt 21) ----------------------------------------------

export function fetchSubscriptionStatus(): Promise<{
  subscription_tier: string;
  effective_tier: string;
  is_trial: boolean;
  trial_days_remaining: number | null;
  subscription_expires_at: string | null;
  razorpay_subscription_id: string | null;
  limits: Record<string, unknown>;
}> {
  return request("subscription/status");
}

export interface CheckoutResult {
  mode: "subscription" | "order";
  razorpay_key_id: string;
  subscription_id?: string | null;
  order_id?: string | null;
  amount?: number | null;
  currency?: string | null;
}

export function createCheckout(cycle: string = "monthly"): Promise<CheckoutResult> {
  return request("subscription/checkout", { method: "POST", body: { cycle } });
}

export function verifyLifetime(payload: {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}): Promise<{ message: string }> {
  return request("subscription/verify-lifetime", { method: "POST", body: payload });
}

export function cancelSubscription(): Promise<{ message: string }> {
  return request("subscription/cancel", { method: "POST" });
}

export function reactivateSubscription(): Promise<{
  subscription_id: string;
  razorpay_key_id: string;
}> {
  return request("subscription/reactivate", { method: "POST" });
}

