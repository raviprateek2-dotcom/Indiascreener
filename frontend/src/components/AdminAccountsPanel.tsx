"use client";

/**
 * Account management -- BUILD_PLAN.md Prompt 11: view accounts,
 * disable/reactivate, and admin-triggered export/deletion for a support
 * scenario where a user asks for their data or account deletion through
 * a channel other than the self-service buttons on their own account
 * page. The backend refuses to let an admin target their own account
 * through any of these (SelfTargetError, app/services/admin.py) -- this
 * component doesn't duplicate that check, it just surfaces whatever
 * error message comes back.
 *
 * Deletion asks for a typed confirmation rather than a plain confirm()
 * dialog -- the action is effectively irreversible (accounts are
 * anonymized, not restorable), and a modal a person can reflexively
 * click through is the wrong amount of friction for that.
 */

import { useState, type FormEvent } from "react";

import { SkeletonLines } from "./Skeleton";
import { formatDate } from "@/lib/format";
import type { AdminAccount } from "@/lib/types";

export function AdminAccountsPanel({
  accounts,
  loading,
  error,
  search,
  onSearchChange,
  busyId,
  actionError,
  onDisable,
  onReactivate,
  onExport,
  onDelete,
  onSetTier,
  onGrantTrial,
}: {
  accounts: AdminAccount[] | null;
  loading: boolean;
  error: string | null;
  search: string;
  onSearchChange: (value: string) => void;
  busyId: string | null;
  actionError: string | null;
  onDisable: (id: string) => void;
  onReactivate: (id: string) => void;
  onExport: (id: string) => void;
  onDelete: (id: string) => void;
  onSetTier: (id: string, tier: string) => void;
  onGrantTrial: (id: string) => void;
}) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmText, setConfirmText] = useState("");

  function handleConfirmSubmit(event: FormEvent<HTMLFormElement>, id: string, email: string) {
    event.preventDefault();
    if (confirmText.trim().toLowerCase() !== email.toLowerCase()) return;
    onDelete(id);
    setConfirmingId(null);
    setConfirmText("");
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="account-search" className="text-label uppercase text-text-secondary">
          Search by email
        </label>
        <input
          id="account-search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="name@example.com"
          className="w-72 rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
        />
      </div>

      {actionError ? (
        <p role="alert" className="text-label text-loss">
          {actionError}
        </p>
      ) : null}

      {loading ? (
        <SkeletonLines count={4} className="h-9 w-full" />
      ) : error ? (
        <p
          role="alert"
          className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
        >
          {error}
        </p>
      ) : accounts ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-table-cell">
            <caption className="sr-only">Accounts, most recently created first.</caption>
            <thead>
              <tr className="border-b border-border text-left">
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Email
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Created
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Tier
                </th>
                <th scope="col" className="py-2 pr-4 text-label uppercase text-text-secondary">
                  Status
                </th>
                <th scope="col" className="py-2 text-right text-label uppercase text-text-secondary">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => (
                <tr key={account.id} className="border-b border-border/40 last:border-b-0">
                  <td className="py-3 pr-4 text-text-primary">
                    {account.email}
                    {account.is_admin ? (
                      <span className="ml-2 text-label uppercase text-text-secondary">admin</span>
                    ) : null}
                  </td>
                  <td className="py-3 pr-4 tabular-nums text-text-secondary">
                    {formatDate(account.created_at)}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={[
                        "inline-block rounded px-1.5 py-0.5 text-label uppercase font-semibold",
                        account.effective_tier === "pro"
                          ? "bg-accent/15 text-accent"
                          : "bg-elevated text-text-secondary",
                      ].join(" ")}
                    >
                      {account.effective_tier}
                    </span>
                    {account.is_trial ? (
                      <span className="ml-1.5 text-label text-text-secondary">trial</span>
                    ) : null}
                  </td>
                  <td
                    className={[
                      "py-3 pr-4",
                      account.is_active ? "text-gain" : "text-loss",
                    ].join(" ")}
                  >
                    {account.is_active ? "Active" : "Disabled"}
                  </td>
                  <td className="py-3 text-right">
                    <div className="flex flex-wrap justify-end gap-3">
                      {account.is_active ? (
                        <button
                          type="button"
                          onClick={() => onDisable(account.id)}
                          disabled={busyId === account.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                        >
                          Disable
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onReactivate(account.id)}
                          disabled={busyId === account.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-gain disabled:opacity-60"
                        >
                          Reactivate
                        </button>
                      )}
                      {account.effective_tier === "pro" ? (
                        <button
                          type="button"
                          onClick={() => onSetTier(account.id, "free")}
                          disabled={busyId === account.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                        >
                          Set free
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onSetTier(account.id, "pro")}
                          disabled={busyId === account.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-accent disabled:opacity-60"
                        >
                          Set pro
                        </button>
                      )}
                      {!account.is_trial ? (
                        <button
                          type="button"
                          onClick={() => onGrantTrial(account.id)}
                          disabled={busyId === account.id}
                          className="text-label uppercase text-text-secondary transition-colors hover:text-accent disabled:opacity-60"
                        >
                          Grant trial
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => onExport(account.id)}
                        disabled={busyId === account.id}
                        className="text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
                      >
                        Export data
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingId(account.id);
                          setConfirmText("");
                        }}
                        disabled={busyId === account.id}
                        className="text-label uppercase text-text-secondary transition-colors hover:text-loss disabled:opacity-60"
                      >
                        Delete
                      </button>
                    </div>
                    {confirmingId === account.id ? (
                      <form
                        onSubmit={(e) => handleConfirmSubmit(e, account.id, account.email)}
                        className="mt-2 flex flex-col items-end gap-2"
                      >
                        <label
                          htmlFor={`confirm-${account.id}`}
                          className="text-label text-text-secondary"
                        >
                          Type {account.email} to confirm deletion
                        </label>
                        <div className="flex gap-2">
                          <input
                            id={`confirm-${account.id}`}
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value)}
                            className="rounded-md border border-border bg-surface px-2 py-1 text-body text-text-primary focus:border-accent focus:outline-none"
                          />
                          <button
                            type="submit"
                            disabled={confirmText.trim().toLowerCase() !== account.email.toLowerCase()}
                            className="rounded-md bg-loss px-3 py-1 text-label uppercase text-[color:theme(colors.base)] disabled:opacity-40"
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            className="rounded-md border border-border px-3 py-1 text-label uppercase text-text-secondary"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
              {accounts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-3 text-body text-text-secondary">
                    No accounts match.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
