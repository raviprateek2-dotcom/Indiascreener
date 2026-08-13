"use client";

/**
 * Site navigation and session state.
 *
 * The app had no navigation at all before this: five routes existed and
 * the only way between them was the address bar. That's a bigger gap
 * than it sounds, because it also meant nothing on screen ever told a
 * visitor the product had a screener, a compare view, or funds.
 *
 * Private links (Watchlist, Alerts) are shown only when signed in.
 * That's presentation, not protection — the endpoints behind them
 * enforce ownership at the query level (CLAUDE.md rule 7), and hiding a
 * link has never secured anything. It's here so the nav describes what
 * this person can actually do.
 *
 * Nothing renders in place of the auth links while the session is still
 * being checked. Showing "Sign in" and then swapping it for an email
 * address a moment later is the flash that a discriminated `status`
 * exists to prevent.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";

import { CommandPalette } from "./CommandPalette";
import { NotificationBell } from "./NotificationBell";
import { useSession } from "./SessionProvider";
import { ThemeToggle } from "./ThemeToggle";
import { logout as logoutRequest } from "@/lib/session";

const PUBLIC_LINKS = [
  { href: "/markets", label: "Markets" },
  { href: "/screener", label: "Screener" },
  { href: "/discover", label: "Discover" },
  { href: "/compare", label: "Compare" },
  { href: "/funds", label: "Funds" },
  { href: "/commodities", label: "Commodities" },
  { href: "/learn", label: "Learn" },
  { href: "/calculator", label: "Calculator" },
];

const PRIVATE_LINKS = [
  { href: "/watchlist", label: "Watchlist" },
  { href: "/alerts", label: "Alerts" },
  { href: "/portfolio", label: "Portfolio" },
  { href: "/my-screens", label: "My Screens" },
  { href: "/account", label: "Account" },
];

export function SiteHeader() {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logoutRequest();
    } catch {
      // Even a failed logout call should drop the local session rather
      // than leave someone apparently signed in on a shared machine.
    }
    await session.refresh();
    setSigningOut(false);
    router.push("/");
  }

  // Admin is a third tier, not just another private link -- shown only
  // for user.is_admin, same "presentation, not protection" reasoning as
  // PRIVATE_LINKS above (app/api/deps.py::get_current_admin is the real
  // gate, see app/admin/page.tsx's own comment on this).
  const links =
    session.status === "signed-in"
      ? [
          ...PUBLIC_LINKS,
          ...PRIVATE_LINKS,
          ...(session.user.is_admin ? [{ href: "/admin", label: "Admin" }] : []),
        ]
      : PUBLIC_LINKS;

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-6 py-4 lg:px-8">
        <Link
          href="/"
          className="font-display text-card-heading text-text-primary"
        >
          IndiScreener
        </Link>

        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {links.map((link) => {
            const active =
              link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={[
                  "text-body transition-colors",
                  active
                    ? "text-text-primary underline decoration-accent underline-offset-8"
                    : "text-text-secondary hover:text-text-primary",
                ].join(" ")}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-4">
          <CommandPalette />
          <NotificationBell />
          <ThemeToggle />
          {session.status === "checking" ? null : session.status === "signed-in" ? (
            <>
              <span className="text-label text-text-secondary">{session.user.email}</span>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="rounded-md border border-border px-3 py-1.5 text-label uppercase text-text-secondary transition-colors hover:text-text-primary disabled:opacity-60"
              >
                {signingOut ? "Signing out…" : "Sign out"}
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-body text-text-secondary transition-colors hover:text-text-primary"
              >
                Sign in
              </Link>
              <Link
                href="/signup"
                className="rounded-md bg-elevated px-3 py-1.5 text-body text-text-primary transition-colors hover:bg-border"
              >
                Create account
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
