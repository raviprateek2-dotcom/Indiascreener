/**
 * Guest Sandbox — localStorage persistence engine.
 *
 * Allows unauthenticated visitors to build screener queries, adjust DCF
 * overrides, and add watchlist symbols without hitting an immediate login
 * wall. All state is stored in the browser only — zero data sent to the
 * server until the user explicitly chooses to sign in or create an account.
 *
 * On signup/login, call `drainGuestSandbox()` to read and clear all guest
 * state, then hydrate it into the user's backend account.
 *
 * Design Invariants (CLAUDE.md):
 *  - No JSX, no CSS, no hex colors — pure TypeScript utility module.
 *  - All localStorage access is wrapped in try/catch; private browsing or
 *    storage-quota errors must never propagate to the UI.
 *  - Keys are prefixed `_ind_guest_` to avoid collisions with other keys.
 */

// ─── Storage Key Registry ─────────────────────────────────────────────────

const KEYS = {
  screenerRules: '_ind_guest_screener_rules',
  screenerLogic: '_ind_guest_screener_logic',
  dcfOverrides: '_ind_guest_dcf_overrides',
  watchlistSymbols: '_ind_guest_watchlist',
  savedAt: '_ind_guest_saved_at',
} as const;

// ─── Screener Rules ───────────────────────────────────────────────────────

export interface GuestScreenerRule {
  metric: string;
  operator: string;
  value: string;
  value2: string;
}

export interface GuestScreenerState {
  rules: GuestScreenerRule[];
  logic: 'AND' | 'OR';
}

/**
 * Persist the current screener rule set for a guest user.
 * Call this on every rule change in the screener page.
 */
export function saveGuestScreenerRules(rules: GuestScreenerRule[], logic: 'AND' | 'OR'): void {
  try {
    localStorage.setItem(KEYS.screenerRules, JSON.stringify(rules));
    localStorage.setItem(KEYS.screenerLogic, logic);
    localStorage.setItem(KEYS.savedAt, new Date().toISOString());
  } catch {
    // Storage quota or private browsing — silently ignore.
  }
}

/** Read saved screener rules, or null if nothing was saved. */
export function loadGuestScreenerRules(): GuestScreenerState | null {
  try {
    const rulesJson = localStorage.getItem(KEYS.screenerRules);
    const logic = localStorage.getItem(KEYS.screenerLogic);
    if (!rulesJson) return null;
    const rules = JSON.parse(rulesJson) as GuestScreenerRule[];
    if (!Array.isArray(rules) || rules.length === 0) return null;
    return { rules, logic: logic === 'OR' ? 'OR' : 'AND' };
  } catch {
    return null;
  }
}

/** Clear persisted screener rules after hydration. */
export function clearGuestScreenerRules(): void {
  try {
    localStorage.removeItem(KEYS.screenerRules);
    localStorage.removeItem(KEYS.screenerLogic);
  } catch {}
}

// ─── DCF Overrides ────────────────────────────────────────────────────────

export interface GuestDcfOverride {
  symbol: string;
  wacc?: number;
  growthRate?: number;
  terminalGrowthRate?: number;
  marginOfSafety?: number;
}

/** Save a DCF slider override for a specific stock symbol. */
export function saveGuestDcfOverride(override: GuestDcfOverride): void {
  try {
    const existing = loadAllGuestDcfOverrides();
    existing[override.symbol] = override;
    localStorage.setItem(KEYS.dcfOverrides, JSON.stringify(existing));
    localStorage.setItem(KEYS.savedAt, new Date().toISOString());
  } catch {}
}

/** Load all saved DCF overrides (symbol → overrides map). */
export function loadAllGuestDcfOverrides(): Record<string, GuestDcfOverride> {
  try {
    const json = localStorage.getItem(KEYS.dcfOverrides);
    if (!json) return {};
    const parsed = JSON.parse(json) as Record<string, GuestDcfOverride>;
    return typeof parsed === 'object' && parsed !== null ? parsed : {};
  } catch {
    return {};
  }
}

/** Load DCF override for a specific symbol. */
export function loadGuestDcfOverride(symbol: string): GuestDcfOverride | null {
  const all = loadAllGuestDcfOverrides();
  return all[symbol] ?? null;
}

/** Clear all DCF overrides after hydration. */
export function clearGuestDcfOverrides(): void {
  try {
    localStorage.removeItem(KEYS.dcfOverrides);
  } catch {}
}

// ─── Watchlist ─────────────────────────────────────────────────────────────

/** Add a symbol to the guest watchlist. */
export function addToGuestWatchlist(symbol: string): void {
  try {
    const list = loadGuestWatchlist();
    if (!list.includes(symbol)) {
      list.push(symbol);
    }
    localStorage.setItem(KEYS.watchlistSymbols, JSON.stringify(list));
    localStorage.setItem(KEYS.savedAt, new Date().toISOString());
  } catch {}
}

/** Remove a symbol from the guest watchlist. */
export function removeFromGuestWatchlist(symbol: string): void {
  try {
    const list = loadGuestWatchlist().filter((s) => s !== symbol);
    localStorage.setItem(KEYS.watchlistSymbols, JSON.stringify(list));
  } catch {}
}

/** Load all guest watchlist symbols. */
export function loadGuestWatchlist(): string[] {
  try {
    const json = localStorage.getItem(KEYS.watchlistSymbols);
    if (!json) return [];
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as string[]).filter((s) => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/** Clear guest watchlist after hydration. */
export function clearGuestWatchlist(): void {
  try {
    localStorage.removeItem(KEYS.watchlistSymbols);
  } catch {}
}

// ─── Drain (full hydration read + clear) ─────────────────────────────────

export interface GuestSandboxSnapshot {
  screener: GuestScreenerState | null;
  dcfOverrides: Record<string, GuestDcfOverride>;
  watchlistSymbols: string[];
}

/**
 * Read the entire guest sandbox state, then wipe it from localStorage.
 * Call this immediately after a successful login or signup to get the state
 * to hydrate into the user's backend account.
 *
 * Returns an empty snapshot (all nulls/empty) if nothing was saved.
 */
export function drainGuestSandbox(): GuestSandboxSnapshot {
  const screener = loadGuestScreenerRules();
  const dcfOverrides = loadAllGuestDcfOverrides();
  const watchlistSymbols = loadGuestWatchlist();

  // Wipe
  clearGuestScreenerRules();
  clearGuestDcfOverrides();
  clearGuestWatchlist();
  try {
    localStorage.removeItem(KEYS.savedAt);
  } catch {}

  return { screener, dcfOverrides, watchlistSymbols };
}

/** Whether the guest has any unsaved state worth prompting about. */
export function hasGuestSandboxState(): boolean {
  try {
    const hasRules = !!localStorage.getItem(KEYS.screenerRules);
    const hasDcf = !!localStorage.getItem(KEYS.dcfOverrides);
    const hasWatchlist = !!localStorage.getItem(KEYS.watchlistSymbols);
    return hasRules || hasDcf || hasWatchlist;
  } catch {
    return false;
  }
}

/** ISO timestamp of the last guest save, or null. */
export function guestSandboxLastSavedAt(): string | null {
  try {
    return localStorage.getItem(KEYS.savedAt);
  } catch {
    return null;
  }
}
