/**
 * Same-origin proxy for authenticated backend calls.
 *
 * Extends the reasoning already documented in
 * app/api/companies/[symbol]/prices/route.ts: the browser never talks to
 * the backend directly, so there is no second credentialled origin and
 * the backend's published port stays optional for Prompt 9's hardening.
 * For authenticated traffic that matters more, not less.
 *
 * It also puts the auth cookies on the *app's* own origin. The backend
 * sets them with no Domain attribute (settings.cookie_domain is None), so
 * relaying Set-Cookie through here scopes them to the frontend host —
 * which is the only origin the browser ever sees. CLAUDE.md rule 6 holds
 * by construction: access_token and refresh_token stay httpOnly the whole
 * way through and no JavaScript in this app ever reads them.
 *
 * **The allowlist is the point.** A blanket path proxy would republish
 * every backend route through an origin that carries the user's session.
 * So paths are matched against explicit anchored patterns with an
 * explicit method list, and anything unlisted is refused. This is the
 * same allowlist-not-denylist rule as CLAUDE.md rule 2, applied to
 * routing: a backend endpoint added later must be named here
 * deliberately before the browser can reach it.
 */

import { NextResponse } from "next/server";

type Rule = { pattern: RegExp; methods: string[] };

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";

const ALLOWED: Rule[] = [
  { pattern: /^auth\/signup$/, methods: ["POST"] },
  { pattern: /^auth\/login$/, methods: ["POST"] },
  { pattern: /^auth\/logout$/, methods: ["POST"] },
  { pattern: /^auth\/refresh$/, methods: ["POST"] },
  { pattern: /^auth\/me$/, methods: ["GET"] },
  { pattern: /^auth\/verify-email$/, methods: ["GET"] },
  { pattern: /^auth\/resend-verification$/, methods: ["POST"] },
  // Social login — full-page OAuth redirect flow (Google GET callback, Apple
  // form_post POST callback). These return 302s, so the proxy must forward the
  // Location header (see below).
  { pattern: /^auth\/oauth\/providers$/, methods: ["GET"] },
  { pattern: /^auth\/oauth\/(google|apple)\/start$/, methods: ["GET"] },
  { pattern: /^auth\/oauth\/(google|apple)\/callback$/, methods: ["GET", "POST"] },
  { pattern: /^auth\/password-reset\/request$/, methods: ["POST"] },
  { pattern: /^auth\/password-reset\/confirm$/, methods: ["POST"] },
  { pattern: /^watchlist$/, methods: ["GET", "POST"] },
  { pattern: /^watchlist\/enriched$/, methods: ["GET"] },
  { pattern: /^watchlist\/digest$/, methods: ["GET"] },
  { pattern: /^watchlist\/\d+$/, methods: ["DELETE"] },
  // Prompt 18c -- per-user key-metrics preference. GET/PUT/DELETE are
  // each independently gated server-side by get_current_user (401
  // signed-out); this only controls reachability.
  { pattern: /^account\/key-metrics$/, methods: ["GET", "PUT", "DELETE"] },
  // Community-screen public handle (Prompt 17 Slice C's deferred
  // piece) -- get_current_user-gated server-side, this only controls
  // reachability.
  { pattern: /^account\/handle$/, methods: ["PUT"] },
  // Self-service DPDP export/deletion -- get_current_user-gated
  // server-side; this only controls reachability. The binary/
  // content-disposition forwarding below is already generic (screener/
  // export already relies on it for xlsx), so /account/export's file
  // response needs no special-casing here.
  { pattern: /^account\/export$/, methods: ["POST"] },
  { pattern: /^account\/deletion$/, methods: ["POST"] },
  // Prompt 20 remainder -- link/unlink Telegram & WhatsApp for alert
  // delivery. get_current_user-gated + self-scoped server-side; this only
  // controls reachability.
  { pattern: /^account\/messaging-channels$/, methods: ["GET", "PUT"] },
  // Company detail, fetched with cookies from the client specifically so
  // a signed-in visitor's key-metrics customisation (18c) can be applied
  // without it ever touching the server-rendered, cookie-less, cached
  // HTML (see components/KeyMetricsHeader.tsx) -- personalising the SSR
  // response itself would risk caching User A's selection and serving it
  // to User B, which is exactly what CLAUDE.md rule 7 forbids. Public
  // data either way; the symbol charset matches what the backend itself
  // uppercases requests to.
  { pattern: /^companies\/[A-Z0-9&-]{1,20}$/, methods: ["GET"] },
  { pattern: /^companies\/[A-Z0-9&-]{1,20}\/prices\/export$/, methods: ["GET"] },
  { pattern: /^companies\/[A-Z0-9&-]{1,20}\/analyst$/, methods: ["GET"] },
  { pattern: /^companies\/[A-Z0-9&-]{1,20}\/forecasts$/, methods: ["GET"] },
  { pattern: /^companies\/[A-Z0-9&-]{1,20}\/segments$/, methods: ["GET"] },
  // Prompt 19 -- full company roster, for the command palette's stock
  // search. Public, no auth, same posture as company detail above.
  { pattern: /^companies$/, methods: ["GET"] },
  // Public, but proxied like everything else so the browser has exactly
  // one path to the backend rather than two conventions to keep straight.
  { pattern: /^screener\/metrics$/, methods: ["GET"] },
  { pattern: /^screener\/presets$/, methods: ["GET"] },
  { pattern: /^screener\/run$/, methods: ["POST"] },
  // Historical backtesting (Prompt 22). Presets are public; custom runs are
  // Pro-gated server-side.
  { pattern: /^backtest\/presets$/, methods: ["GET"] },
  { pattern: /^backtest\/run$/, methods: ["POST"] },
  { pattern: /^screener\/export$/, methods: ["POST"] },
  { pattern: /^screener\/share$/, methods: ["POST"] },
  { pattern: /^screener\/share\/[A-Za-z0-9_-]{1,32}$/, methods: ["GET"] },
  // Prompt 17 Slice B (DSL mode) -- public, same reasoning as the rest
  // of screener/* above.
  { pattern: /^screener\/dsl\/parse$/, methods: ["POST"] },
  { pattern: /^screener\/dsl\/render$/, methods: ["POST"] },
  { pattern: /^screener\/dsl\/autocomplete$/, methods: ["GET"] },
  // Prompt 17 Slice C (community screens) -- discover is public;
  // publish/clone/report all require login except report, gated
  // server-side the same way share/dsl endpoints already are.
  { pattern: /^screener\/discover$/, methods: ["GET"] },
  { pattern: /^screener\/screens\/[A-Za-z0-9_-]{1,32}$/, methods: ["PATCH"] },
  { pattern: /^screener\/screens\/[A-Za-z0-9_-]{1,32}\/clone$/, methods: ["POST"] },
  { pattern: /^screener\/screens\/[A-Za-z0-9_-]{1,32}\/report$/, methods: ["POST"] },
  // Prompt 20 -- "my saved screens" list, for the screener_trigger alert
  // picker. Login-required server-side (get_current_user); this only
  // controls reachability. A literal path segment, not a slug, so it
  // needs its own rule alongside the PATCH-by-slug one above even though
  // "mine" also matches that pattern's charset.
  { pattern: /^screener\/screens\/mine$/, methods: ["GET"] },
  // Public, same posture as screener/metrics above. BUILD_PLAN.md
  // Prompt 4's technical scanner registry -- built long before Prompt
  // 20, but never called from the frontend until the technical_signal
  // alert picker needed it (another "backend built, frontend never
  // called it" gap this session kept finding).
  { pattern: /^screener\/technical\/scanners$/, methods: ["GET"] },
  { pattern: /^screener\/technical\/run$/, methods: ["POST"] },
  { pattern: /^alerts$/, methods: ["GET", "POST"] },
  { pattern: new RegExp(`^alerts/${UUID}$`), methods: ["DELETE"] },
  { pattern: new RegExp(`^alerts/${UUID}/triggers$`), methods: ["GET"] },
  // Prompt 20 -- in-app notification centre.
  { pattern: /^notifications$/, methods: ["GET"] },
  { pattern: new RegExp(`^notifications/${UUID}/read$`), methods: ["POST"] },
  { pattern: /^notifications\/read-all$/, methods: ["POST"] },
  // Prompt 20 -- web push. vapid-public-key is public (no auth) so the
  // frontend can decide whether to offer the push toggle at all before
  // a visitor signs in; subscribe/unsubscribe require login server-side.
  { pattern: /^push\/vapid-public-key$/, methods: ["GET"] },
  { pattern: /^push\/subscribe$/, methods: ["POST"] },
  { pattern: /^push\/unsubscribe$/, methods: ["POST"] },
  // Portfolio tracking (BUILD_PLAN.md Prompt 10) -- real finding from
  // the Prompt 18e session: this whole prefix had NO entries here at
  // all, meaning every portfolio/* call the frontend already made
  // (fetchHoldings, fetchXirr, fetchTransactions, fetchCapitalGains,
  // recordTransaction, deleteTransaction, importTransactionsCsv) 404'd
  // at this proxy before ever reaching the backend -- confirmed live,
  // `curl -X GET http://localhost:3000/api/backend/portfolio/holdings`
  // returned 404 even with a valid session. The whole portfolio page
  // has been unusable through the browser since Prompt 10 shipped.
  // Every endpoint here is independently gated server-side by
  // get_current_user, same posture as the rest of this file.
  { pattern: /^portfolio\/transactions$/, methods: ["GET", "POST"] },
  { pattern: /^portfolio\/transactions\/import$/, methods: ["POST"] },
  { pattern: new RegExp(`^portfolio/transactions/${UUID}$`), methods: ["DELETE"] },
  { pattern: /^portfolio\/holdings$/, methods: ["GET"] },
  { pattern: /^portfolio\/xirr$/, methods: ["GET"] },
  { pattern: /^portfolio\/capital-gains$/, methods: ["GET"] },
  { pattern: /^portfolio\/deltas$/, methods: ["GET"] },
  { pattern: /^portfolio\/analytics$/, methods: ["GET"] },
  { pattern: /^portfolio\/doctor$/, methods: ["GET"] },
  // Company Excel export (Prompt 21 -- 10Y financial model download).
  // Public, no auth required; the backend streams an xlsx binary.
  { pattern: /^companies\/[A-Z0-9&-]{1,20}\/export-excel$/, methods: ["GET"] },
  // Mutual funds endpoints
  { pattern: /^funds\/search$/, methods: ["GET"] },
  { pattern: /^funds\/categories$/, methods: ["GET"] },
  { pattern: /^funds\/categories\/[A-Za-z0-9_%-]+$/, methods: ["GET"] },
  { pattern: /^funds\/top$/, methods: ["GET"] },
  { pattern: /^funds\/compare$/, methods: ["GET"] },
  { pattern: /^funds\/\d+$/, methods: ["GET"] },
  // Market intelligence endpoints
  { pattern: /^market\/deals$/, methods: ["GET"] },
  { pattern: /^market\/super-investors$/, methods: ["GET"] },
  { pattern: /^market\/super-investors\/[a-z0-9_-]{1,64}$/, methods: ["GET"] },
  { pattern: /^market\/indices$/, methods: ["GET"] },
  { pattern: /^market\/sectors\/matrix$/, methods: ["GET"] },
  { pattern: /^market\/breadth$/, methods: ["GET"] },
  { pattern: /^market\/heatmap$/, methods: ["GET"] },
  { pattern: /^market\/movers$/, methods: ["GET"] },
  { pattern: /^market\/pulse$/, methods: ["GET"] },
  { pattern: /^market\/ipos$/, methods: ["GET"] },
  { pattern: /^market\/briefing$/, methods: ["GET"] },
  { pattern: /^market\/commodities$/, methods: ["GET"] },
  { pattern: /^market\/corporate-actions$/, methods: ["GET"] },
  // Learning layer (Prompt 8 Slice B/C). Glossary/articles are public,
  // but proxied like screener/metrics above for the same reason -- one
  // path from browser to backend. Slug charset matches what
  // scripts/seed_glossary.py actually writes (lowercase snake_case
  // METRICS keys); there's no server-side format constraint on
  // content.glossary_terms.slug beyond uniqueness, so this is a
  // deliberately-chosen boundary, not a discovered one.
  { pattern: /^learn\/glossary$/, methods: ["GET"] },
  { pattern: /^learn\/glossary\/[a-z0-9_-]{1,64}$/, methods: ["GET"] },
  { pattern: /^learn\/articles$/, methods: ["GET"] },
  { pattern: /^learn\/articles\/[a-z0-9_-]{1,64}$/, methods: ["GET"] },
  { pattern: /^learn\/progress$/, methods: ["GET", "POST"] },
  // Admin dashboard (BUILD_PLAN.md Prompt 11 / backend/app/api/routers/
  // admin.py) -- every one of these is separately gated server-side by
  // get_current_admin (403 non-admin, 401 signed-out), same as the
  // module docstring there describes; the allowlist here only controls
  // which paths the browser can reach at all, not who's authorized.
  { pattern: /^admin\/job-runs$/, methods: ["GET"] },
  { pattern: /^admin\/ingestion\/retrigger$/, methods: ["POST"] },
  { pattern: /^admin\/data-quality-flags$/, methods: ["GET"] },
  { pattern: /^admin\/data-quality-flags\/\d+\/review$/, methods: ["POST"] },
  { pattern: /^admin\/api-usage$/, methods: ["GET"] },
  { pattern: /^admin\/accounts$/, methods: ["GET"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/disable$`), methods: ["POST"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/reactivate$`), methods: ["POST"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/export$`), methods: ["POST"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/deletion$`), methods: ["POST"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/set-tier$`), methods: ["POST"] },
  { pattern: new RegExp(`^admin/accounts/${UUID}/grant-trial$`), methods: ["POST"] },
  { pattern: /^admin\/kill-switch$/, methods: ["POST"] },
  { pattern: /^admin\/subscription-metrics$/, methods: ["GET"] },
  // Prompt 17 Slice C -- community screen reports/takedown.
  { pattern: /^admin\/screen-reports$/, methods: ["GET"] },
  { pattern: /^admin\/screen-reports\/\d+\/takedown$/, methods: ["POST"] },
  { pattern: /^admin\/screen-reports\/\d+\/dismiss$/, methods: ["POST"] },
  // Prompt 21 -- subscription management (Razorpay checkout flow).
  // Webhooks go direct to backend, NOT through this proxy.
  { pattern: /^subscription\/status$/, methods: ["GET"] },
  { pattern: /^subscription\/checkout$/, methods: ["POST"] },
  { pattern: /^subscription\/verify-lifetime$/, methods: ["POST"] },
  { pattern: /^subscription\/cancel$/, methods: ["POST"] },
  { pattern: /^subscription\/reactivate$/, methods: ["POST"] },
  // Company logos -- served from locally cached PNGs (worker downloads
  // from CDN, backend serves from volume). Public, no auth.
  { pattern: /^logos\/[A-Z0-9&_-]{1,32}\.png$/, methods: ["GET"] },
];

// Headers worth passing upstream. Everything else is dropped rather than
// forwarded — a proxy that relays arbitrary client headers is a way to
// smuggle things past the backend's own expectations.
//
// x-forwarded-proto matters more than it looks: this fetch() to
// INTERNAL_API_URL is always plain http (Docker-internal), so without
// forwarding this header the backend can never tell whether the real
// browser request was HTTPS — app/core/cookies.py's request_is_https()
// would see "http" for every single login/signup that goes through
// this proxy, in every deployment (the real VPS behind Caddy included,
// not just this interim beta), and every auth cookie would go out
// without Secure. Found for real, not assumed: a signup through the
// live Cloudflare Tunnel beta came back non-Secure despite the actual
// browser connection being genuine HTTPS. Safe in local dev with no
// proxy in front — nothing sets this header there, so it's simply
// absent and the `if (value)` below skips it, same as today.
const FORWARDED_REQUEST_HEADERS = ["cookie", "content-type", "x-csrf-token", "x-forwarded-proto"];

function isAllowed(path: string, method: string): boolean {
  return ALLOWED.some(
    (rule) => rule.pattern.test(path) && rule.methods.includes(method),
  );
}

function apiBaseUrl(): string {
  const url = process.env.INTERNAL_API_URL;
  if (!url) {
    throw new Error("INTERNAL_API_URL is not set — cannot reach the backend.");
  }
  return url.replace(/\/$/, "");
}

async function proxy(
  request: Request,
  context: { params: Promise<{ path: string[] }> },
): Promise<Response> {
  const { path: segments } = await context.params;
  const path = segments.join("/");

  // Anchored patterns already prevent traversal, but a segment
  // containing ".." would be a bug worth failing loudly on rather than
  // normalising away.
  if (segments.some((s) => s === "." || s === "..")) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  if (!isAllowed(path, request.method)) {
    // 404 rather than 403: an unlisted path should look like it doesn't
    // exist, not like something guarded worth probing.
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const search = new URL(request.url).search;
  const requestHeaders = new Headers();
  for (const name of FORWARDED_REQUEST_HEADERS) {
    const value = request.headers.get(name);
    if (value) requestHeaders.set(name, value);
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${apiBaseUrl()}/${path}${search}`, {
      method: request.method,
      headers: requestHeaders,
      body: request.method === "GET" ? undefined : await request.text(),
      redirect: "manual",
    });
  } catch {
    // The upstream error may carry internal hostnames; don't forward it.
    return NextResponse.json({ error: "Service unavailable" }, { status: 502 });
  }

  // arrayBuffer, not text: /screener/export returns a real xlsx, and
  // decoding a binary body as UTF-8 and re-encoding it silently corrupts
  // the file. Text responses survive this path unchanged.
  const body = await upstream.arrayBuffer();
  const headers = new Headers({
    "content-type": upstream.headers.get("content-type") ?? "application/json",
  });
  // Carried through so a download keeps its filename rather than
  // arriving as "backend".
  const disposition = upstream.headers.get("content-disposition");
  if (disposition) headers.set("content-disposition", disposition);
  // Forwarded so the OAuth full-page redirect flow works: the backend's
  // /auth/oauth/* routes return 302s (to the provider, then back to the app),
  // and fetch(redirect:"manual") captures them without a Location the browser
  // can follow unless we carry it through here.
  const location = upstream.headers.get("location");
  if (location) headers.set("location", location);

  const response = new NextResponse(body.byteLength > 0 ? body : null, {
    status: upstream.status,
    headers,
  });

  // Login, signup, refresh and logout all set or clear cookies, and there
  // are three of them per response — getSetCookie is the only accessor
  // that doesn't fold multiple Set-Cookie headers into one string.
  for (const cookie of upstream.headers.getSetCookie()) {
    response.headers.append("set-cookie", cookie);
  }

  return response;
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
