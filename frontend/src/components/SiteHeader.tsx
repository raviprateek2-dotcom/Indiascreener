"use client";

/**
 * Site navigation and session state.
 *
 * Desktop (>= lg/1024px): compact horizontal navigation with a "More" dropdown
 * for secondary links that don't fit in the primary row.
 * Mobile (< lg): hamburger trigger with a slide-out drawer, accessible dialog
 * semantics, escape key handling, route change auto-close, and locked body scroll.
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
import { TheScreenerLogo } from "./TheScreenerLogo";
import { ThemeToggle } from "./ThemeToggle";
import { logout as logoutRequest } from "@/lib/session";
import { useSubscription } from "@/lib/subscription";

const PRIMARY_LINKS = [
  { href: "/", label: "Markets" },
  { href: "/global", label: "Global" },
  { href: "/screener", label: "Screener" },
  { href: "/discover", label: "Community" },
  { href: "/market", label: "Sectors" },
  { href: "/compare", label: "Compare" },
  { href: "/funds", label: "Funds" },
];

const MORE_LINKS = [
  { href: "/commodities", label: "Commodities" },
  { href: "/learn", label: "Academy" },
  { href: "/calculator", label: "Calculator" },
];

const PUBLIC_LINKS = [...PRIMARY_LINKS, ...MORE_LINKS];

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

function ChevronDownIcon() {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 4.5l3 3 3-3" />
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
        "text-sm transition-colors whitespace-nowrap py-1",
        active
          ? "text-text-primary font-medium underline decoration-accent underline-offset-8"
          : "text-text-secondary hover:text-text-primary",
      ].join(" ")}
    >
      {label}
    </Link>
  );
}

function MoreDropdown({
  links,
  isActive,
}: {
  links: { href: string; label: string }[];
  isActive: (href: string) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const anyActive = links.some((l) => isActive(l.href));

  useEffect(() => {
    if (!open) return;
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={[
          "flex items-center gap-1 text-sm transition-colors whitespace-nowrap py-1",
          anyActive
            ? "text-text-primary font-medium"
            : "text-text-secondary hover:text-text-primary",
        ].join(" ")}
      >
        More
        <ChevronDownIcon />
      </button>
      {open && (
        <div className="absolute top-full right-0 mt-2 min-w-[160px] rounded-lg border border-border bg-surface shadow-xl py-1 z-50">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className={[
                "block px-4 py-2 text-sm transition-colors",
                isActive(link.href)
                  ? "text-text-primary font-medium bg-elevated"
                  : "text-text-secondary hover:text-text-primary hover:bg-elevated",
              ].join(" ")}
            >
              {link.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function UpgradeBadge() {
  const { isPro, isTrialActive, trialDaysLeft } = useSubscription();
  if (isPro && !isTrialActive) return null;
  if (isTrialActive) {
    return (
      <Link
        href="/pricing"
        className="rounded-md bg-accent/15 px-2.5 py-1 text-xs font-medium text-accent transition-colors hover:bg-accent/25 whitespace-nowrap"
      >
        Trial: {trialDaysLeft}d left
      </Link>
    );
  }
  return (
    <Link
      href="/pricing"
      className="rounded-md bg-accent px-2.5 py-1 text-xs font-semibold text-accent-contrast transition-colors hover:bg-accent/90 whitespace-nowrap"
    >
      Upgrade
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

  const [headerSearchVisible, setHeaderSearchVisible] = useState(true);

  // Scroll-spy: show header search trigger when hero search scrolls out of view
  useEffect(() => {
    const heroSearchEl = document.getElementById("hero-search-container");
    if (!heroSearchEl) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- initial visibility fallback when hero absent
      setHeaderSearchVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        setHeaderSearchVisible(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );

    observer.observe(heroSearchEl);
    return () => observer.disconnect();
  }, [pathname]);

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

  const allLinks =
    session.status === "signed-in"
      ? [
          ...PUBLIC_LINKS,
          ...PRIVATE_LINKS,
          ...(session.user.is_admin ? [{ href: "/admin", label: "Admin" }] : []),
        ]
      : PUBLIC_LINKS;

  const desktopPrimaryLinks =
    session.status === "signed-in"
      ? [...PRIMARY_LINKS, ...PRIVATE_LINKS]
      : PRIMARY_LINKS;

  const desktopMoreLinks =
    session.status === "signed-in"
      ? [
          ...MORE_LINKS,
          ...(session.user.is_admin ? [{ href: "/admin", label: "Admin" }] : []),
        ]
      : MORE_LINKS;

  function isActive(href: string) {
    return href === "/" ? pathname === "/" : pathname.startsWith(href);
  }

  return (
    <header className="border-b border-border/80 bg-base/85 backdrop-blur-lg sticky top-0 z-30 transition-colors shadow-2xs">
      <div className="mx-auto flex max-w-7xl items-center gap-x-4 px-4 py-2.5 lg:px-6">
        <TheScreenerLogo size="md" />

        {/* Desktop navigation — hidden on mobile/tablet */}
        <nav
          aria-label="Main"
          className="hidden lg:flex lg:items-center lg:gap-x-4"
        >
          {desktopPrimaryLinks.map((link) => (
            <NavLink
              key={link.href}
              href={link.href}
              label={link.label}
              active={isActive(link.href)}
            />
          ))}
          {desktopMoreLinks.length > 0 && (
            <MoreDropdown links={desktopMoreLinks} isActive={isActive} />
          )}
        </nav>

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          <div
            className={[
              "transition-all duration-200",
              headerSearchVisible
                ? "opacity-100 scale-100 pointer-events-auto"
                : "opacity-0 scale-95 pointer-events-none w-0 overflow-hidden sm:w-auto sm:overflow-visible",
            ].join(" ")}
          >
            <CommandPalette />
          </div>
          <NotificationBell />
          <span className="hidden sm:contents">
            <ThemeToggle />
          </span>

          {/* Desktop auth controls */}
          <span className="hidden lg:contents">
            {session.status === "checking" ? null : session.status === "signed-in" ? (
              <>
                <UpgradeBadge />
                <span className="text-label text-text-secondary truncate max-w-[140px]">
                  {session.user.email}
                </span>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="rounded-md border border-border px-2.5 py-1 text-label uppercase text-text-secondary transition-colors hover:text-text-primary hover:border-text-secondary active:scale-[0.98] disabled:opacity-60"
                >
                  {signingOut ? "Signing out…" : "Sign out"}
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="text-sm text-text-secondary transition-colors hover:text-text-primary whitespace-nowrap"
                >
                  Sign in
                </Link>
                <Link
                  href="/signup"
                  className="rounded-md bg-elevated px-3 py-1.5 text-sm text-text-primary transition-colors hover:bg-border active:scale-[0.98] whitespace-nowrap"
                >
                  Create account
                </Link>
              </>
            )}
          </span>

          {/* Mobile/tablet hamburger button */}
          <button
            type="button"
            aria-expanded={drawerOpen}
            aria-label={drawerOpen ? "Close menu" : "Open menu"}
            onClick={() => setDrawerOpen((o) => !o)}
            className="flex items-center justify-center rounded-md p-2 text-text-secondary transition-colors hover:text-text-primary hover:bg-elevated lg:hidden active:scale-[0.96]"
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
            className="fixed inset-0 z-40 bg-base/80 backdrop-blur-sm lg:hidden animate-fade-in"
            onClick={closeDrawer}
            aria-hidden="true"
          />
          {/* Drawer panel */}
          <div
            ref={drawerRef}
            role="dialog"
            aria-label="Navigation menu"
            className="fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] overflow-y-auto border-l border-border bg-surface px-6 py-6 shadow-2xl lg:hidden flex flex-col justify-between"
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
                {allLinks.map((link) => (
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

            <div className="mt-6 border-t border-border pt-4 sm:hidden">
              <ThemeToggle />
            </div>

            <div className="mt-4 border-t border-border pt-6 sm:mt-8">
              {session.status === "checking" ? null : session.status === "signed-in" ? (
                <div className="flex flex-col gap-3">
                  <UpgradeBadge />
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
