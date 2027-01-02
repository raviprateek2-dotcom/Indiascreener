"use client";

import { readBrowserToken } from "@/lib/browserSession";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAppSettings } from "./Providers";
import { FreshnessBadge, SearchBox } from "./Primitives";
import { ToolPickerModal, type ToolPickerTarget } from "./ToolPickerModal";

const MEGA_MENUS = [
  {
    label: "Screens",
    links: [
      { label: "Formula Screener", href: "/screens" },
      { label: "High-ROCE Compounders", href: "/screens/1" },
      { label: "Equities Directory", href: "/companies" },
      { label: "My Watchlist", href: "/watchlist" },
    ],
    featured: {
      tag: "Featured Screen",
      title: "High-ROCE Compounders",
      desc: "Filter 4,900+ Indian equities using AST-validated formulas and exact NUMERIC ratios.",
      href: "/screens",
      cta: "Run a screen →",
    },
  },
  {
    label: "Companies",
    links: [
      { label: "All Listed Equities (4,900+)", href: "/companies" },
      { label: "Peer Compare Basket", href: "/compare" },
      { label: "TCS Company Teardown", href: "/company/TCS" },
      { label: "ABB India Analysis", href: "/company/ABB" },
    ],
    featured: {
      tag: "Featured Teardown",
      title: "Tata Consultancy Services (TCS)",
      desc: "XBRL quarterly & annual filings, TradingView EOD chart, and Reverse DCF.",
      href: "/company/TCS",
      cta: "Inspect TCS →",
    },
  },
  {
    label: "Forensics",
    links: [
      {
        label: "Beneish M-Score Scorecard",
        toolHash: "score",
        desc: "Beneish 8-component M-Score, Altman Z, and Piotroski F-Score.",
      },
      {
        label: "Reverse DCF Sensitivity",
        toolHash: "forensics",
        desc: "See what 10-year growth rate the current share price implies.",
      },
      { label: "Case Files", href: "/#case-files" },
    ],
    featured: {
      tag: "Case File",
      title: "Cash Flow vs. Reported Profit",
      desc: "Documented public filing divergence studies before restatements.",
      href: "/#case-files",
      cta: "Read Case Files →",
    },
  },
  {
    label: "Markets",
    links: [
      { label: "Sectoral Heatmaps & Study", href: "/sectors" },
      { label: "Market & Company News", href: "/news" },
      { label: "Market dashboard", href: "/markets" },
      { label: "Data Freshness (/status)", href: "/status" },
    ],
    featured: {
      tag: "Sector Intelligence",
      title: "13 Canonical Sector Heatmaps",
      desc: "True outlier-filtered medians, market-cap share tiles, and deep sector constituent studies.",
      href: "/sectors",
      cta: "Open heatmaps →",
    },
  },
  {
    label: "Learn",
    links: [
      { label: "Research Blog & Daily Mood", href: "/blog" },
      { label: "Community Forum", href: "/community" },
      { label: "How We Calculate", href: "/methodology" },
      { label: "Reading the Filings", href: "/learn" },
    ],
    featured: {
      tag: "Research & Mood",
      title: "50+ Pictorial Playbooks & Daily Mood",
      desc: "Daily market breadth pulse plus sector, forensic, and valuation breakdowns.",
      href: "/blog",
      cta: "Read articles →",
    },
  },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const { theme, toggleTheme, grouping, toggleGrouping } = useAppSettings();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toolPicker, setToolPicker] = useState<ToolPickerTarget | null>(null);
  const cmdTriggerRef = useRef<HTMLElement | null>(null);
  const wasCmdOpenRef = useRef(false);

  useEffect(() => {
    if (cmdOpen && !wasCmdOpenRef.current) {
      cmdTriggerRef.current = document.activeElement as HTMLElement | null;
    } else if (!cmdOpen && wasCmdOpenRef.current) {
      const target = cmdTriggerRef.current;
      cmdTriggerRef.current = null;
      if (target && typeof target.focus === "function") {
        requestAnimationFrame(() => target.focus());
      }
    }
    wasCmdOpenRef.current = cmdOpen;
  }, [cmdOpen]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setConsentOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const { data: statusData } = useQuery({
    queryKey: ["global-status"],
    queryFn: api.getStatus,
  });

  const [authToken, setAuthToken] = useState<string | null>(null);
  useEffect(() => {
    const syncAuth = () => {
      try {
        setAuthToken(readBrowserToken());
      } catch {}
    };
    syncAuth();
    window.addEventListener("indiscreener-auth-changed", syncAuth);
    window.addEventListener("storage", syncAuth);
    return () => {
      window.removeEventListener("indiscreener-auth-changed", syncAuth);
      window.removeEventListener("storage", syncAuth);
    };
  }, []);

  const unreadQ = useQuery({
    queryKey: ["header-unread-notifications", authToken],
    enabled: Boolean(authToken),
    queryFn: async () => {
      const r = await fetch("/api/v1/user/notifications", {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!r.ok) return 0;
      const j = (await r.json()) as {
        notifications?: Array<{ is_read?: boolean }>;
      };
      return (j.notifications || []).filter((n) => !n.is_read).length;
    },
  });
  const unreadCount = unreadQ.data ?? 0;

  const asOf =
    statusData?.data_as_of ??
    statusData?.datasets?.price_history?.as_of ??
    statusData?.datasets?.prices?.as_of ??
    "Unavailable";
  const overall = statusData?.overall_status ?? "UNKNOWN";

  return (
    <>
      <a href="#mainContent" className="skip-link">
        Skip to main content
      </a>

      <header className="site-header">
        <div className="header-inner">
          <Link href="/" className="brand">
            <svg
              className="brand-logo-svg"
              width="28"
              height="28"
              viewBox="0 0 32 32"
              fill="none"
              aria-hidden="true"
            >
              <rect
                x="2"
                y="2"
                width="28"
                height="28"
                rx="7"
                fill="rgba(45, 212, 191, 0.14)"
                stroke="#2DD4BF"
                strokeWidth="1.5"
              />
              <rect
                className="brand-bar brand-bar-1"
                x="7"
                y="16"
                width="4"
                height="9"
                rx="1.5"
                fill="#99F6E4"
              />
              <rect
                className="brand-bar brand-bar-2"
                x="14"
                y="11"
                width="4"
                height="14"
                rx="1.5"
                fill="#2DD4BF"
              />
              <rect
                className="brand-bar brand-bar-3"
                x="21"
                y="7"
                width="4"
                height="18"
                rx="1.5"
                fill="#FFFFFF"
              />
              <circle
                className="brand-pulse-dot"
                cx="23"
                cy="6.5"
                r="2.2"
                fill="#2DD4BF"
              />
            </svg>
            INDI<span>SCREENER</span>
            <span className="tag">NSE/BSE</span>
            <span
              className="mono"
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "2px 7px",
                borderRadius: 999,
                background: "rgba(148, 163, 184, 0.16)",
                color: "#F1F5F9",
                border: "1px solid rgba(148, 163, 184, 0.28)",
              }}
            >
              EOD
            </span>
          </Link>

          <nav aria-label="Primary navigation">
            <ul className={`nav-list ${mobileOpen ? "mobile-open" : ""}`}>
              {MEGA_MENUS.map((menu) => (
                <li key={menu.label} className="nav-item">
                  <button type="button" className="nav-trigger">
                    {menu.label} ▾
                  </button>
                  <div className="mega-panel">
                    <div className="mega-links">
                      {menu.links.map((lnk) =>
                        "toolHash" in lnk && lnk.toolHash ? (
                          <button
                            key={lnk.label}
                            type="button"
                            onClick={() => {
                              setMobileOpen(false);
                              setToolPicker({
                                title: lnk.label,
                                desc: lnk.desc,
                                hash: lnk.toolHash,
                              });
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              padding: "6px 0",
                              textAlign: "left",
                              cursor: "pointer",
                              color: "inherit",
                              font: "inherit",
                              width: "100%",
                            }}
                          >
                            {lnk.label}
                          </button>
                        ) : (
                          <Link
                            key={lnk.label}
                            href={lnk.href!}
                            onClick={() => setMobileOpen(false)}
                          >
                            {lnk.label}
                          </Link>
                        ),
                      )}
                    </div>
                    <div className="mega-featured">
                      <span className="tag">{menu.featured.tag}</span>
                      <h4>{menu.featured.title}</h4>
                      <p>{menu.featured.desc}</p>
                      <Link
                        href={menu.featured.href}
                        onClick={() => setMobileOpen(false)}
                      >
                        {menu.featured.cta}
                      </Link>
                    </div>
                  </div>
                </li>
              ))}
              <li className="mobile-drawer-actions">
                <Link
                  href="/watchlist"
                  className="btn btn-sm"
                  onClick={() => setMobileOpen(false)}
                >
                  Watchlist
                </Link>
                <Link
                  href="/account"
                  className="btn btn-sm"
                  onClick={() => setMobileOpen(false)}
                >
                  Account
                </Link>
                <Link
                  href="/login"
                  className="btn btn-primary btn-sm"
                  onClick={() => setMobileOpen(false)}
                >
                  Sign In
                </Link>
              </li>
            </ul>
          </nav>

          <div className="header-actions">
            <Link
              href="/watchlist"
              className="btn btn-sm header-action-desktop"
              style={{
                background: "rgba(11,18,32,0.45)",
                color: "#E2E8F0",
                borderColor: "rgba(255,255,255,0.22)",
                textDecoration: "none",
              }}
            >
              Watchlist
            </Link>
            <Link
              href="/account"
              className="btn btn-sm header-action-desktop"
              style={{
                background: "rgba(11,18,32,0.45)",
                color: "#E2E8F0",
                borderColor: "rgba(255,255,255,0.22)",
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              Account
              {unreadCount > 0 && (
                <span
                  className="mono"
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    padding: "1px 5px",
                    borderRadius: 999,
                    background: "#2DD4BF",
                    color: "#0B1220",
                  }}
                >
                  {unreadCount}
                </span>
              )}
            </Link>
            <Link
              href="/login"
              className="btn btn-sm header-action-desktop"
              style={{
                background: "#FFFFFF",
                color: "#0F766E",
                borderColor: "#FFFFFF",
                textDecoration: "none",
                fontWeight: 700,
              }}
            >
              Sign In
            </Link>
            <button
              type="button"
              className="btn btn-sm"
              style={{
                background: "rgba(11,18,32,0.5)",
                color: "#E2E8F0",
                borderColor: "rgba(255,255,255,0.28)",
              }}
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick search (Ctrl+K)"
              title="Quick search (Ctrl+K)"
            >
              ⌘K
            </button>
            <button
              type="button"
              className="btn btn-sm mobile-nav-btn"
              style={{
                background: "rgba(11,18,32,0.5)",
                color: "#FFFFFF",
                borderColor: "rgba(255,255,255,0.3)",
              }}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              onClick={() => setMobileOpen((v) => !v)}
            >
              ☰
            </button>
          </div>
        </div>
      </header>

      {cmdOpen && (
        <div
          className="cmd-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Quick company search"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
        >
          <div className="cmd-modal card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 12,
              }}
            >
              <strong className="serif-title" style={{ fontSize: 18 }}>
                Quick Jump (Ctrl+K)
              </strong>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setCmdOpen(false)}
                aria-label="Close quick search"
              >
                Esc
              </button>
            </div>
            <SearchBox autoFocus onNavigate={() => setCmdOpen(false)} />
            <div
              style={{
                display: "flex",
                gap: 6,
                flexWrap: "wrap",
                marginTop: 12,
                paddingTop: 10,
                borderTop: "1px solid var(--border)",
              }}
            >
              {[
                { label: "Formula Screener", href: "/screens" },
                { label: "All Companies", href: "/companies" },
                { label: "Sector Heatmaps", href: "/sectors" },
                { label: "Peer Compare", href: "/compare" },
                { label: "Market dashboard", href: "/markets" },
                { label: "Watchlist", href: "/watchlist" },
                { label: "Data Status", href: "/status" },
              ].map((q) => (
                <Link
                  key={q.href}
                  href={q.href}
                  className="btn-chip"
                  onClick={() => setCmdOpen(false)}
                >
                  {q.label}
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      <main id="mainContent" tabIndex={-1}>
        {children}
      </main>

      <div className="utility-bar utility-bar-bottom">
        <div className="utility-inner">
          <div className="utility-group">
            <span>Indiscreener · End-of-day NSE &amp; BSE equity research</span>
            <FreshnessBadge status={overall} asOf={asOf} />
          </div>
          <div className="utility-group">
            <button
              type="button"
              className="utility-link"
              onClick={toggleGrouping}
            >
              Grouping: {grouping === "en-IN" ? "IN" : "INTL"}
            </button>
            <Link className="utility-link" href="/design">
              Design system
            </Link>
            <Link className="utility-link" href="/methodology">
              How we calculate
            </Link>
            <button
              type="button"
              className="utility-link"
              onClick={() => setConsentOpen((v) => !v)}
            >
              Cookie &amp; DPDP preferences
            </button>
            <button
              type="button"
              className="btn btn-sm utility-theme-btn"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === "dark" ? "☀️ Light" : "🌙 Dark"}
            </button>
          </div>
        </div>
        {consentOpen && (
          <div
            className="cmd-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Cookie and DPDP Preferences"
            onClick={(e) => {
              if (e.target === e.currentTarget) setConsentOpen(false);
            }}
          >
            <div className="cmd-modal card" style={{ maxWidth: 540 }}>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <strong className="serif-title" style={{ fontSize: 18 }}>
                  Cookie &amp; DPDP Act (2023) Preferences
                </strong>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setConsentOpen(false)}
                  aria-label="Close privacy preferences"
                >
                  Esc
                </button>
              </div>
              <p
                style={{
                  margin: "0 0 14px",
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  lineHeight: 1.55,
                }}
              >
                Browser storage retains the theme, number grouping, research and
                audience preferences, recent companies, and the signed-in
                session token. Guest watchlist symbols, research drafts and page
                restore details use tab storage. Account profile and broker
                quantities or costs are not written to browser storage. Private
                browser caches are cleared at session changes.
              </p>
              <div
                style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}
              >
                <Link
                  href="/legal"
                  className="btn btn-sm"
                  onClick={() => setConsentOpen(false)}
                >
                  Read DPDP Policy
                </Link>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setConsentOpen(false)}
                >
                  Save &amp; Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <ToolPickerModal
        target={toolPicker}
        onClose={() => setToolPicker(null)}
      />

      <div className="sebi-banner-bottom">
        <div className="container">
          <strong>SEBI Non-Advisory Disclosure:</strong> Algorithmic research
          terminal for informational purposes only; not investment advice under
          SEBI (Research Analysts) Regulations, 2014.
        </div>
      </div>

      <footer className="site-footer" style={{ marginTop: 0 }}>
        <div className="footer-grid">
          <div className="footer-col">
            <h4>Product</h4>
            <Link href="/screens">Formula Screener</Link>
            <Link href="/companies">Equities Directory</Link>
            <Link href="/sectors">Sectoral Heatmaps</Link>
            <Link href="/compare">Peer Compare</Link>
            <Link href="/watchlist">My Watchlist</Link>
          </div>
          <div className="footer-col">
            <h4>Research &amp; Community</h4>
            <Link href="/news">News &amp; Updates</Link>
            <Link href="/blog">Research Blog &amp; Daily Mood</Link>
            <Link href="/community">Community Forum</Link>
            <Link href="/markets">Market dashboard</Link>
          </div>
          <div className="footer-col">
            <h4>Methodology &amp; Data</h4>
            <Link href="/methodology">How We Calculate</Link>
            <Link href="/glossary">Metric Glossary</Link>
            <Link href="/learn">Reading the Filings</Link>
            <Link href="/status">Data Sources &amp; System Status</Link>
          </div>
          <div className="footer-col">
            <h4>Compliance &amp; Plans</h4>
            <Link href="/pricing">Plans &amp; Entitlements</Link>
            <Link href="/legal">Legal, DPDP &amp; SEBI Disclosure</Link>
            <a href="mailto:grievance@indiscreener.in">Grievance Contact</a>
            <div
              style={{
                display: "flex",
                gap: 10,
                flexWrap: "wrap",
                marginTop: 8,
              }}
            >
              <a
                href="https://x.com/indiscreener"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Indiscreener on X (Twitter)"
              >
                X / Twitter
              </a>
              <a
                href="https://youtube.com/@indiscreener"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Indiscreener on YouTube"
              >
                YouTube
              </a>
              <a
                href="https://linkedin.com/company/indiscreener"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Indiscreener on LinkedIn"
              >
                LinkedIn
              </a>
              <a
                href="https://t.me/indiscreener"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Indiscreener on Telegram"
              >
                Telegram
              </a>
            </div>
          </div>
        </div>
        <div className="footer-meta">
          © 2026 Indiscreener. Educational analysis of public NSE and BSE
          end-of-day filings; not investment advice under SEBI (Research
          Analysts) Regulations, 2014.
        </div>
      </footer>
    </>
  );
}
