"use client";

/**
 * The in-app notification centre bell -- BUILD_PLAN_V2 Prompt 20.
 *
 * Unconditional for every signed-in user (no opt-in setting exists, or
 * needs to: this channel is free and requires no setup, unlike email/
 * push -- see backend/app/services/alerts.py's module docstring). Built
 * on the existing Popover primitive (Prompt 8 Slice C) for its
 * portal/positioning/Escape/outside-click mechanics rather than a new
 * floating-panel implementation; the notification list itself is plain
 * buttons inside Popover's "one block of content" slot, not a second
 * ARIA menu widget.
 *
 * The unread badge is fetched once on mount (a cheap `unread_only=true`
 * count) so it's accurate before the panel is ever opened, then kept in
 * sync locally on every mark-read action rather than re-fetched -- one
 * network round trip per real state change, not a poll loop.
 */

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";

import { CompanyLogo } from "./CompanyLogo";
import { Popover } from "./Popover";
import { useSession } from "./SessionProvider";
import { formatRelativeAge } from "@/lib/format";
import {
  fetchNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/session";
import type { Notification } from "@/lib/types";

export function NotificationBell() {
  const { status } = useSession();
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<Notification[] | null>(null);
  const [loading, setLoading] = useState(false);

  // Returns the count rather than setting state itself -- the effect
  // below sets it from a `.then()` callback, same pattern as
  // SessionProvider's own mount-time fetch, so the state update happens
  // as an explicit async continuation rather than inside the effect's
  // own synchronous scope.
  const fetchUnreadCount = useCallback(async (): Promise<number | null> => {
    try {
      const res = await fetchNotifications(true);
      return res.unread_count;
    } catch {
      // Silent -- a failed badge refresh shouldn't surface as an error
      // banner over the whole header; the bell just shows the last
      // known count until the next successful check.
      return null;
    }
  }, []);

  useEffect(() => {
    if (status !== "signed-in") return;
    let cancelled = false;
    void fetchUnreadCount().then((count) => {
      if (!cancelled && count !== null) setUnreadCount(count);
    });
    return () => {
      cancelled = true;
    };
  }, [status, fetchUnreadCount]);

  async function handleOpenChange(open: boolean) {
    if (!open || notifications !== null) return;
    setLoading(true);
    try {
      const res = await fetchNotifications();
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } catch {
      setNotifications([]);
    } finally {
      setLoading(false);
    }
  }

  async function handleMarkRead(id: string) {
    const target = notifications?.find((n) => n.id === id);
    if (!target || target.read_at) return;

    setNotifications((prev) =>
      prev
        ? prev.map((n) => (n.id === id ? { ...n, read_at: new Date().toISOString() } : n))
        : prev,
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await markNotificationRead(id);
    } catch {
      // Optimistic update stands even on a failed request -- retrying a
      // background mark-read call is not worth surfacing as an error.
    }
  }

  async function handleMarkAllRead() {
    const now = new Date().toISOString();
    setNotifications((prev) => (prev ? prev.map((n) => ({ ...n, read_at: n.read_at ?? now })) : prev));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead();
    } catch {
      // Same optimistic-update posture as handleMarkRead.
    }
  }

  if (status !== "signed-in") return null;

  return (
    <Popover
      trigger={
        <span className="relative inline-flex h-6 w-6 items-center justify-center">
          <Bell className="h-4 w-4 text-text-primary" />
          {unreadCount > 0 ? (
            <span
              role="text"
              aria-label={`${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}`}
              className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-loss px-1 text-[10px] font-medium leading-none text-base"
            >
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          ) : null}
        </span>
      }
      triggerLabel={`Notifications${unreadCount > 0 ? ` (${unreadCount} unread)` : ""}`}
      onOpenChange={handleOpenChange}
      className="w-72"
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="text-label uppercase text-text-secondary">Notifications</span>
        {unreadCount > 0 ? (
          <button
            type="button"
            onClick={handleMarkAllRead}
            className="text-label text-accent transition-colors hover:underline"
          >
            Mark all read
          </button>
        ) : null}
      </div>

      {loading ? (
        <p className="text-body text-text-secondary">Loading…</p>
      ) : !notifications || notifications.length === 0 ? (
        <p className="text-body text-text-secondary">Nothing yet.</p>
      ) : (
        <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto">
          {notifications.map((n) => {
            const unread = !n.read_at;
            const symbolFromLink = n.link && n.link.startsWith("/stocks/")
              ? n.link.split("/")[2]?.split("-")[0]?.toUpperCase()
              : null;
            const rowClassName = [
              "block w-full rounded-md px-2 py-1.5 text-left transition-colors hover:bg-elevated",
              unread ? "bg-elevated/60" : "",
            ].join(" ");
            const content = (
              <div className="flex items-start gap-2.5">
                {symbolFromLink && (
                  <CompanyLogo symbol={symbolFromLink} size={20} className="mt-0.5" />
                )}
                <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                  <span className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-body font-medium text-text-primary">{n.title}</span>
                    <span className="rounded border border-border px-1 py-0.5 text-[0.6rem] uppercase text-text-secondary">
                      {n.kind}
                    </span>
                  </span>
                  <span className="text-label text-text-secondary">{n.body}</span>
                  <span className="text-label text-text-secondary">
                    {formatRelativeAge(n.created_at)}
                  </span>
                </div>
              </div>
            );
            return (
              <li key={n.id}>
                {n.link ? (
                  // A link, not a button wrapping a link -- interactive
                  // elements cannot nest. Marking read is a plain click
                  // handler alongside the real navigation, not a second
                  // control.
                  <Link href={n.link} onClick={() => handleMarkRead(n.id)} className={rowClassName}>
                    {content}
                  </Link>
                ) : (
                  <button type="button" onClick={() => handleMarkRead(n.id)} className={rowClassName}>
                    {content}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Popover>
  );
}
