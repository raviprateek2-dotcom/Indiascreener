/* eslint-disable no-restricted-syntax -- the Google "G" uses Google's official
   brand colours, which are fixed by their brand guidelines and must not shift
   with our light/dark theme; the Apple mark and everything else use tokens. */
"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type ProviderMeta = { label: string; icon: React.ReactNode };

const GoogleIcon = (
  <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
    <path fill="#4285F4" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92c1.7-1.57 2.68-3.88 2.68-6.62Z" />
    <path fill="#34A853" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.32-1.58-5.03-3.7H.96v2.33A9 9 0 0 0 9 18Z" />
    <path fill="#FBBC05" d="M3.97 10.72a5.4 5.4 0 0 1 0-3.44V4.95H.96a9 9 0 0 0 0 8.1l3.01-2.33Z" />
    <path fill="#EA4335" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58C13.47.9 11.43 0 9 0A9 9 0 0 0 .96 4.95l3.01 2.33C4.68 5.16 6.66 3.58 9 3.58Z" />
  </svg>
);

const AppleIcon = (
  <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true" className="fill-text-primary">
    <path d="M13.28 9.57c-.02-2.1 1.72-3.11 1.8-3.16-.98-1.44-2.5-1.63-3.04-1.66-1.3-.13-2.53.76-3.19.76-.65 0-1.67-.74-2.74-.72-1.41.02-2.71.82-3.44 2.08-1.46 2.54-.37 6.3 1.05 8.36.69 1.01 1.52 2.15 2.6 2.11 1.04-.04 1.44-.67 2.7-.67 1.26 0 1.62.67 2.72.65 1.12-.02 1.83-1.03 2.52-2.05.79-1.18 1.12-2.32 1.13-2.38-.02-.01-2.17-.83-2.2-3.3ZM11.2 3.38c.58-.7.97-1.68.86-2.65-.83.03-1.84.55-2.44 1.25-.53.62-1 1.61-.87 2.56.93.07 1.87-.47 2.45-1.16Z" />
  </svg>
);

const META: Record<string, ProviderMeta> = {
  google: { label: "Continue with Google", icon: GoogleIcon },
  apple: { label: "Continue with Apple", icon: AppleIcon },
};

/**
 * Social sign-in buttons. Fetches the set of providers the backend actually
 * has credentials for, so a button only appears once its OAuth app is
 * configured — until then this renders nothing and the auth pages are
 * unchanged. Each button is a full-page navigation (the OAuth redirect flow),
 * not a fetch.
 */
export function SocialLoginButtons() {
  const [providers, setProviders] = useState<string[]>([]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/backend/auth/oauth/providers", { credentials: "same-origin" })
      .then((r) => (r.ok ? r.json() : { providers: [] }))
      .then((d) => {
        if (!cancelled && Array.isArray(d?.providers)) setProviders(d.providers);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  if (providers.length === 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-3 text-[11px] uppercase tracking-widest text-text-secondary/60">
        <span className="h-px flex-1 bg-border" />
        or
        <span className="h-px flex-1 bg-border" />
      </div>

      {providers.map((p) => {
        const meta = META[p];
        if (!meta) return null;
        return (
          <a
            key={p}
            href={`/api/backend/auth/oauth/${p}/start`}
            className="flex items-center justify-center gap-2.5 rounded-lg border border-border bg-surface px-4 py-2.5 text-sm font-medium text-text-primary transition-colors hover:border-border-strong hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {meta.icon}
            {meta.label}
          </a>
        );
      })}

      <p className="text-[11px] leading-relaxed text-text-secondary/70">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline decoration-border underline-offset-2 hover:decoration-accent">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline decoration-border underline-offset-2 hover:decoration-accent">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
