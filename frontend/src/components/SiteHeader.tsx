"use client";

/**
 * Site navigation and session state.
 *
 * Desktop (>= 768px): clean horizontal navigation with active link indicators.
 * Mobile (< 768px): hamburger trigger with a slide-out drawer, accessible dialog semantics,
 * escape key handling, route change auto-close, and locked body scroll.
 *
 * Private links (Watchlist, Alerts, Portfolio, My Screens, Account) are shown only when signed in.
 * Admin link is shown only for user.is_admin.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { CommandPalette } from "./CommandPalette";
import { NotificationBell } from "./NotificationBell";
import { useSession } from "./SessionProvider";
import { ThemeToggle } from "./ThemeToggle";
import { logout as logoutRequest } from "@/lib/session";

const PUBLIC_LINKS = [
  { href: "/", label: "Markets" },
  { href: "/market", label: "Sector Matrix" },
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

function HamburgerIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M3 5h14M3 10h14M3 15h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

function NavLink({
  href,
  label,
  active,
  onClick,
}: {
  href: string;
  label: string;
  active: boolean;
  onClick?: () => void;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      onClick={onClick}
      className={[
        "text-body transition-colors py-1",
        active
          ? "text-text-primary font-medium underline decoration-accent underline-offset-8"
          : "text-text-secondary hover:text-text-primary",
      ].join(" ")}
    >
      {label}
    </Link>
  );
}

export function SiteHeader() {
  const session = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  // Close drawer on route change during render
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setDrawerOpen(false);
  }

  // Close on Escape key
  useEffect(() => {
    if (!drawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setDrawerOpen(false);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  // Lock body scroll when drawer is open
  useEffect(() => {
    if (drawerOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [drawerOpen]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await logoutRequest();
    } catch {
      // Drop session even if network logout request fails
    }
    await session.refresh();
    setSigningOut(false);
    router.push("/");
  }

  const links =
    session.status === "signed-in"
      ? [
          ...PUBLIC_LINKS,
          ...PRIVATE_LINKS,
          ...(session.user.is_admin ? [{ href: "/admin", label: "Admin" }] : []),
        ]
      : PUBLIC_LINKS;

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  return (
    <header className="border-b border-border bg-surface sticky top-0 z-30">
      <div className="mx-auto flex max-w-6xl items-center gap-x-6 px-6 py-4 lg:px-8">
        <Link
          href="/"
          className="font-display text-card-heading text-text-primary tracking-tight"
        >
          IndiScreener
        </Link>

        {/* Desktop navigation — hidden on mobile */}
        <nav
          aria-label="Main"
          className="hidden md:flex md:flex-wrap md:items-center md:gap-x-5 md:gap-y-2"
        >
          {links.map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              label={link.label}
              active={isActive(link.href)}
            />
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-3 sm:gap-4">
          <CommandPalette />
          <NotificationBell />
          <ThemeToggle />

          {/* Desktop auth controls */}
          <span className="hidden md:contents">
            {session.status === "checking" ? null : session.status === "signed-in" ? (
              <>
                <span className="text-label text-text-secondary truncate max-w-[160px]">
                  {session.user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="rounded-md border border-border px-3 py-1.5 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:border-text-secondary active:scale-[0.98] disabled:opacity-60"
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
                  className="rounded-md bg-elevated px-3 py-1.5 text-body text-text-primary transition-colors hover:bg-border active:scale-[0.98]"
                >
                  Create account
                </Link>
              </>
            )}
          </span>

          {/* Mobile hamburger button */}
          <button
            type="button"
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            onClick={() => setDrawerOpen((o) => !o)}
            className="flex items-center justify-center rounded-md p-2 text-text-secondary transition-colors hover:text-text-primary hover:bg-elevated md:hidden active:scale-[0.96]"
          >
            {drawerOpen ? <CloseIcon /> : <HamburgerIcon />}
          </button>
        </div>
      </div>

      {/* ── Mobile drawer ── */}
      {drawerOpen ? (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 bg-base/80 backdrop-blur-sm md:hidden animate-fade-in"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          {/* Drawer panel */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-label="Navigation menu"
            className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-l border-border bg-surface px-6 py-6 shadow-2xl md:hidden flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between pb-6 border-b border-border">
                <span className="font-display text-card-heading text-text-primary">
                  Menu
                </span>
                <button
                  type="button"
                  aria-label="Close menu"
                  onClick={closeDrawer}
                  className="rounded-md p-1.5 text-text-secondary hover:text-text-primary hover:bg-elevated"
                >
                  <CloseIcon />
                </button>
              </div>

              <nav aria-label="Mobile" className="flex flex-col gap-2 pt-6">
                {links.map((link) => (
                  <NavLink
                    key={link.href}
                    href={link.href}
                    label={link.label}
                    active={isActive(link.href)}
                    onClick={closeDrawer}
                  />
                ))}
              </nav>
            </div>

            <div className="mt-8 border-t border-border pt-6">
              {session.status === "checking" ? null : session.status === "signed-in" ? (
                <div className="flex flex-col gap-3">
                  <span className="text-label text-text-secondary truncate">
                    {session.user.email}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      closeDrawer();
                      void handleSignOut();
                    }}
                    disabled={signingOut}
                    className="rounded-md border border-border px-3 py-2 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:border-text-secondary text-center disabled:opacity-60"
                  >
                    {signingOut ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <Link
                    href="/login"
                    onClick={closeDrawer}
                    className="text-body text-text-secondary transition-colors hover:text-text-primary py-1"
                  >
                    Sign in
                  </Link>
                  <Link
                    href="/signup"
                    onClick={closeDrawer}
                    className="rounded-md bg-accent text-[color:theme(colors.base)] px-3 py-2 text-center text-body font-medium transition-opacity hover:opacity-90 active:scale-[0.98]"
                  >
                    Create account
                  </Link>
                </div>
              )}
            </div>
          </div>
        </>
      ) : null}
    </header>
  );
}
