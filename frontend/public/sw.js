/**
 * Service worker for IndiScreener PWA — Prompt 12.
 *
 * Strategy:
 * - App shell (HTML, JS, CSS): cache-first after first install, so
 *   returning visits load instantly even offline. Updated on next visit
 *   after a new deployment changes the CACHE_VERSION.
 * - API calls (/api/*): network-first with cache fallback, so stale
 *   data shows when offline rather than a blank page.
 * - Static assets (images, fonts): cache-first, long-lived.
 *
 * Push notification groundwork: the `push` and `notificationclick`
 * listeners are wired up but won't fire until a real push subscription
 * is created (Prompt 7 extension, not yet built). The plumbing is here
 * so enabling push later is a backend-only change.
 */

const CACHE_VERSION = "indiscreener-v1";
const SHELL_CACHE = `shell-${CACHE_VERSION}`;
const API_CACHE = `api-${CACHE_VERSION}`;
const STATIC_CACHE = `static-${CACHE_VERSION}`;

// Pages to pre-cache on install for offline shell.
const SHELL_URLS = ["/", "/screener", "/learn"];

// ── Install ──────────────────────────────────────────────────────────

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

// ── Activate ─────────────────────────────────────────────────────────

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key !== SHELL_CACHE &&
                key !== API_CACHE &&
                key !== STATIC_CACHE
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch ────────────────────────────────────────────────────────────

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  // Only handle same-origin requests.
  if (url.origin !== self.location.origin) return;

  // API: network-first, cache fallback.
  if (url.pathname.startsWith("/api/")) {
    event.respondWith(networkFirstThenCache(event.request, API_CACHE));
    return;
  }

  // Static assets: cache-first.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname.match(/\.(png|jpg|svg|woff2?)$/)
  ) {
    event.respondWith(cacheFirstThenNetwork(event.request, STATIC_CACHE));
    return;
  }

  // Navigation (HTML): cache-first for shell URLs, network-first for others.
  if (event.request.mode === "navigate") {
    event.respondWith(networkFirstThenCache(event.request, SHELL_CACHE));
    return;
  }
});

async function networkFirstThenCache(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached || new Response("Offline", { status: 503 });
  }
}

async function cacheFirstThenNetwork(request, cacheName) {
  const cached = await caches.match(request);
  if (cached) return cached;

  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    return new Response("Offline", { status: 503 });
  }
}

// ── Push notification groundwork ─────────────────────────────────────
// These listeners are inert until a push subscription is created via
// the Notifications API + a backend push service (Prompt 7 extension).

self.addEventListener("push", (event) => {
  if (!event.data) return;

  let payload;
  try {
    payload = event.data.json();
  } catch {
    payload = { title: "IndiScreener", body: event.data.text() };
  }

  event.waitUntil(
    self.registration.showNotification(payload.title || "IndiScreener", {
      body: payload.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/icon-192.png",
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((clients) => {
      // Focus an existing tab if one is open on this URL.
      for (const client of clients) {
        if (client.url === url && "focus" in client) {
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
