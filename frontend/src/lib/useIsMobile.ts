"use client";

/**
 * Whether the viewport is at or below the `sm` breakpoint (640px, this
 * app's own Tailwind default) — the signal the mobile bottom-sheet
 * filter drawer (Prompt 19) uses to decide whether the screener's
 * filter controls render inline or inside a sheet.
 *
 * `useSyncExternalStore`, same reasoning as OfflineBanner and
 * ThemeProvider's system-preference read: this is a value that lives
 * outside React and can change from a browser event (a resize) at any
 * time, which is exactly what that hook exists for. The server
 * snapshot assumes desktop (`false`) — the common case for a first
 * crawl/SSR request, and the safer default since it keeps the
 * server-rendered HTML matching the inline (not sheet-wrapped) layout,
 * corrected after mount if the real viewport is narrower.
 */

import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 640px)";

function subscribe(callback: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const mql = window.matchMedia(QUERY);
  mql.addEventListener("change", callback);
  return () => mql.removeEventListener("change", callback);
}

function getSnapshot(): boolean {
  return window.matchMedia(QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

export function useIsMobile(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}
