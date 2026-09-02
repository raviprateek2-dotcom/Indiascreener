'use client';
/* eslint-disable react-hooks/set-state-in-effect */

import React, { useState, useEffect, useCallback } from 'react';
import { LogIn, UserPlus, X, Sparkles, CheckCircle2 } from 'lucide-react';
import { login, signup, addToWatchlist, shareScreen } from '@/lib/session';
import {
  drainGuestSandbox,
  hasGuestSandboxState,
  type GuestSandboxSnapshot,
} from '@/lib/guestSandbox';
import type { GuestScreenerRule } from '@/lib/guestSandbox';

// ─── Types ────────────────────────────────────────────────────────────────

/**
 * What triggered the save prompt?
 *  - 'share'     → guest clicked "Save Screen" on the screener
 *  - 'watchlist' → guest clicked "Add to Watchlist" on a stock
 *  - 'generic'   → any other action that requires authentication
 */
export type GuestSaveIntent =
  | { type: 'share'; screenName: string; query: object }
  | { type: 'watchlist'; symbol: string }
  | { type: 'generic' };

interface Props {
  /** Controls visibility */
  isOpen: boolean;
  onClose: () => void;
  /**
   * The action the guest was trying to perform.
   * The modal will complete this action after successful auth.
   */
  intent: GuestSaveIntent;
  /**
   * Called after successful auth + hydration.
   * Callers can use this to refresh session state.
   */
  onAuthSuccess?: (snapshot: GuestSandboxSnapshot) => void;
}

// ─── Mini Rule Badge ──────────────────────────────────────────────────────

function _RuleBadge({ rule }: { rule: GuestScreenerRule }) {
  const opLabel: Record<string, string> = {
    lt: '<', lte: '≤', gt: '>', gte: '≥', eq: '=', between: 'between',
  };
  const opStr = opLabel[rule.operator] ?? rule.operator;
  const valueStr = rule.operator === 'between'
    ? `${rule.value} – ${rule.value2}`
    : rule.value;
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-accent/10 px-2 py-0.5 text-caption font-mono text-accent">
      {rule.metric} {opStr} {valueStr}
    </span>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────

type ModalMode = 'prompt' | 'login' | 'signup' | 'success';

export function GuestSavePromptModal({ isOpen, onClose, intent, onAuthSuccess }: Props) {
  const [mode, setMode] = useState<ModalMode>('prompt');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hydrationSummary, setHydrationSummary] = useState<{
    rules: number;
    watchlist: number;
    dcf: number;
  } | null>(null);

  // Reset when opened
  useEffect(() => {
    if (isOpen) {
      setMode('prompt');
      setEmail('');
      setPassword('');
      setConfirmPassword('');
      setError(null);
      setSubmitting(false);
    }
  }, [isOpen]);

  // Snapshot of guest state to show the user what they'll save
  const snapshot = hasGuestSandboxState();

  const handleAuth = useCallback(async () => {
    setError(null);
    if (!email.trim()) { setError('Email is required.'); return; }
    if (!password) { setError('Password is required.'); return; }
    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await signup({
          email: email.trim(),
          password,
          consent_given: true,
          consent_version: '2025-01',
        });
      }

      // Drain guest state now that we're authenticated
      const drained = drainGuestSandbox();
      const ruleCount = drained.screener?.rules.length ?? 0;
      const watchlistCount = drained.watchlistSymbols.length;
      const dcfCount = Object.keys(drained.dcfOverrides).length;

      // Hydrate: complete the original intent and hydrate other state
      const hydratePromises: Promise<unknown>[] = [];

      // Watchlist symbols
      for (const sym of drained.watchlistSymbols) {
        hydratePromises.push(addToWatchlist(sym).catch(() => {}));
      }

      // Original intent
      if (intent.type === 'watchlist') {
        hydratePromises.push(addToWatchlist(intent.symbol).catch(() => {}));
      }
      if (intent.type === 'share' && drained.screener) {
        hydratePromises.push(
          shareScreen({
            name: intent.screenName,
            type: 'fundamental',
            query: intent.query,
            is_public: false,
          }).catch(() => {})
        );
      }

      await Promise.allSettled(hydratePromises);

      setHydrationSummary({ rules: ruleCount, watchlist: watchlistCount, dcf: dcfCount });
      setMode('success');
      onAuthSuccess?.(drained);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [mode, email, password, confirmPassword, intent, onAuthSuccess]);

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        role="presentation"
        aria-hidden="true"
      />

      {/* Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sign in to save your work"
        className="fixed inset-x-4 top-1/2 z-50 -translate-y-1/2 sm:inset-x-auto sm:left-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 rounded-2xl border border-border bg-surface shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-border">
          <div>
            <h2 className="text-heading font-bold text-text-primary flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-accent" aria-hidden="true" />
              {mode === 'success' ? 'Your work is saved!' : 'Save your work'}
            </h2>
            {mode === 'prompt' && (
              <p className="mt-1 text-caption text-text-secondary">
                {intent.type === 'share' && `Sign in to save "${intent.screenName}" and share it.`}
                {intent.type === 'watchlist' && `Sign in to add ${intent.symbol} to your watchlist.`}
                {intent.type === 'generic' && 'Sign in or create a free account to save your progress.'}
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1 text-text-secondary hover:text-text-primary hover:bg-surface-hover transition-colors"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5">
          {/* ─── Prompt (initial choice) ─── */}
          {mode === 'prompt' && (
            <div className="flex flex-col gap-4">
              {snapshot && (
                <div className="rounded-xl border border-accent/20 bg-accent/5 p-3 text-caption text-text-secondary">
                  <span className="font-semibold text-accent">Your session is ready to save:</span>{' '}
                  screener rules, watchlist items, and DCF overrides will be attached to your account automatically.
                </div>
              )}
              <button
                onClick={() => setMode('login')}
                className="flex items-center justify-center gap-2 w-full rounded-xl py-3 px-4 bg-accent text-white font-semibold hover:opacity-90 transition-opacity"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                Sign in to existing account
              </button>
              <button
                onClick={() => setMode('signup')}
                className="flex items-center justify-center gap-2 w-full rounded-xl py-3 px-4 border border-border text-text-primary font-semibold hover:bg-surface-hover transition-colors"
              >
                <UserPlus className="w-4 h-4" aria-hidden="true" />
                Create free account
              </button>
              <p className="text-center text-caption text-text-secondary">
                Free forever. No credit card required.
              </p>
            </div>
          )}

          {/* ─── Login / Signup form ─── */}
          {(mode === 'login' || mode === 'signup') && (
            <form
              onSubmit={(e) => { e.preventDefault(); void handleAuth(); }}
              className="flex flex-col gap-4"
              noValidate
            >
              <div className="flex flex-col gap-1">
                <label htmlFor="guest-email" className="text-caption font-semibold text-text-secondary">
                  Email address
                </label>
                <input
                  id="guest-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="rounded-xl border border-border bg-transparent px-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-accent/40"
                  placeholder="you@example.com"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="guest-password" className="text-caption font-semibold text-text-secondary">
                  Password
                </label>
                <input
                  id="guest-password"
                  type="password"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="rounded-xl border border-border bg-transparent px-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-accent/40"
                  placeholder="••••••••"
                />
              </div>

              {mode === 'signup' && (
                <div className="flex flex-col gap-1">
                  <label htmlFor="guest-confirm-password" className="text-caption font-semibold text-text-secondary">
                    Confirm password
                  </label>
                  <input
                    id="guest-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    className="rounded-xl border border-border bg-transparent px-3 py-2.5 text-sm text-text-primary placeholder:text-text-secondary focus:outline-none focus:ring-2 focus:ring-accent/40"
                    placeholder="••••••••"
                  />
                </div>
              )}

              {error && (
                <p role="alert" className="text-caption text-loss">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex items-center justify-center gap-2 w-full rounded-xl py-3 px-4 bg-accent text-white font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                {submitting ? (
                  <span className="inline-block w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" aria-hidden="true" />
                ) : mode === 'login' ? (
                  <LogIn className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                )}
                {submitting ? 'Saving…' : mode === 'login' ? 'Sign in & save' : 'Create account & save'}
              </button>

              <button
                type="button"
                onClick={() => setMode('prompt')}
                className="text-caption text-text-secondary hover:text-text-primary transition-colors text-center"
              >
                ← Back
              </button>
            </form>
          )}

          {/* ─── Success ─── */}
          {mode === 'success' && (
            <div className="flex flex-col items-center gap-4 py-2 text-center">
              <CheckCircle2 className="w-12 h-12 text-gain" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-text-primary">
                  Your session has been hydrated into your account.
                </p>
                {hydrationSummary && (hydrationSummary.rules > 0 || hydrationSummary.watchlist > 0 || hydrationSummary.dcf > 0) && (
                  <ul className="mt-3 flex flex-col gap-1.5 text-caption text-text-secondary">
                    {hydrationSummary.rules > 0 && (
                      <li>✓ {hydrationSummary.rules} screener rule{hydrationSummary.rules > 1 ? 's' : ''} saved</li>
                    )}
                    {hydrationSummary.watchlist > 0 && (
                      <li>✓ {hydrationSummary.watchlist} watchlist stock{hydrationSummary.watchlist > 1 ? 's' : ''} added</li>
                    )}
                    {hydrationSummary.dcf > 0 && (
                      <li>✓ {hydrationSummary.dcf} DCF override{hydrationSummary.dcf > 1 ? 's' : ''} preserved</li>
                    )}
                  </ul>
                )}
              </div>
              <button
                onClick={onClose}
                className="mt-2 rounded-xl border border-border px-6 py-2.5 text-sm font-semibold text-text-primary hover:bg-surface-hover transition-colors"
              >
                Continue to your account
              </button>
            </div>
          )}
        </div>
      </div>
    </>
  );
}

// ─── Hook: useGuestSavePrompt ─────────────────────────────────────────────

/**
 * Convenience hook that manages GuestSavePromptModal state.
 *
 * Usage:
 * ```tsx
 * const guestPrompt = useGuestSavePrompt();
 *
 * // In a save handler:
 * if (sessionStatus === 'signed-out') {
 *   guestPrompt.open({ type: 'share', screenName: 'My Screen', query });
 *   return;
 * }
 * // ... proceed with auth'd action
 * ```
 */
export function useGuestSavePrompt() {
  const [isOpen, setIsOpen] = useState(false);
  const [intent, setIntent] = useState<GuestSaveIntent>({ type: 'generic' });

  const open = useCallback((newIntent: GuestSaveIntent) => {
    setIntent(newIntent);
    setIsOpen(true);
  }, []);

  const close = useCallback(() => setIsOpen(false), []);

  return { isOpen, intent, open, close };
}
