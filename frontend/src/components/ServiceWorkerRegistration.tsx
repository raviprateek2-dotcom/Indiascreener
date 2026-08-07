"use client";

/**
 * Registers the service worker for PWA functionality (Prompt 12).
 *
 * Only registers in production — during development, a stale service
 * worker caching old bundles is the number-one PWA footgun, and the
 * offline/installability features it provides aren't needed locally.
 *
 * Renders nothing; exists solely for the useEffect side-effect.
 */

import { useEffect } from "react";

export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    navigator.serviceWorker.register("/sw.js").catch((err) => {
      // Log but don't throw — a failed SW registration should never
      // break the app. The user just doesn't get offline support.
      console.warn("Service worker registration failed:", err);
    });
  }, []);

  return null;
}
