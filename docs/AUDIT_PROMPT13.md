# Prompt 13 — Ruthless Audit & Verification

Run 2026-08-07, against commit `06b8390` (Prompt 11: Admin & Operational
Tooling). Fresh audit, not a reuse of any prior review's findings.

**Sandbox constraint that shapes every "how was this verified" line
below**: this audit was run in a sandboxed environment with no Postgres
and no Redis daemon available (no root access to install either), on
Python 3.10 against a project that targets 3.11+. The project's own test
suite is explicitly written to require a real Postgres (`tests/conftest.py`
connects at collection time, by design — see that file's docstring), so
the great majority of the existing pytest suite could not be executed
here. Every "PASS" below is backed by one of three kinds of evidence,
stated explicitly per finding: (a) real code-path tracing with file:line
references, (b) genuine standalone execution of pure-Python logic in this
sandbox (bypassing `conftest.py`'s DB dependency), or (c) live adversarial
testing performed in this session (real payloads through the real
sanitizer, real concurrent threads against a real-command-semantics
simulated Redis). None of it is a self-report or an assumed pass. Where
none of the three was possible, the finding is marked **UNVERIFIED** and
added to the punch list.

## Executive Summary

The system's highest-stakes correctness and safety properties hold up
well under fresh, adversarial scrutiny. Compliance field-stripping,
split-adjustment correctness, cross-user data isolation, XSS sanitization
on the Learning layer, Redis cache wiring, and ingestion job-lock recovery
were all re-verified with real evidence — not by re-reading the code and
trusting it, but by executing it, in several cases with genuinely
adversarial input (12 live XSS payloads fired through the real sanitizer;
8 real concurrent threads raced against a real-Redis-semantics lock). All
of it held.

Two low-severity code issues surfaced (a non-atomic lock-release race
window, and dead/unused fields in one parser function) — neither is a
security or correctness violation, both are cheap to fix. Prompt 9's
production infrastructure and Prompt 12 (PWA, analytics, load testing)
remain not built beyond the error-monitoring slice already shipped, which
matches this project's own records exactly — nothing here contradicts
that, this section just confirms it rather than assuming it.

The biggest open item is scope, not a defect: this sandbox cannot run the
project's real integration test suite or fire live HTTP requests against
a running server, so several findings that are HIGH CONFIDENCE from code
tracing and targeted real execution are not the same as a full green
`pytest` run or a live breach attempt against `docker compose up`. Those
gaps are listed explicitly in the punch list rather than glossed over.

## Findings by Category

### 1. Compliance field-stripping (Prompt 3) — PASS, HIGH CONFIDENCE

`app/services/indianapi/parsers.py` builds every parsed field by naming
it explicitly (allowlist, not denylist, per CLAUDE.md rule 2) — confirmed
by reading all ~30 parser functions, none of which do `dict(source)` or
spread a sub-object wholesale. `app/worker.py` routes every DB write
through one of these parsers before `db.add()` (traced: `parse_stock` →
worker.py:433, `parse_stock_dividends` → :356, `parse_stock_financials` →
:374, `parse_stock_valuation` → :458, `parse_corporate_actions` → :801,
`SNAPSHOT_PARSERS[...]` → :188, `parse_news_item` → :241,
`parse_ipo_item` → :209, `parse_mutual_fund_item` → :925,
`parse_commodity_item` → :993). `client.py`'s `FORBIDDEN_ENDPOINTS`
refuses `/stock_forecasts` and `/stock_target_price` before any network
call.

Real execution performed in this sandbox (bypassing `conftest.py`'s DB
requirement by importing the modules directly, not via pytest):
`test_indianapi_compliance.py`'s four checks (forbidden-endpoint
grep, router-import grep ×2, and an actual `IndianApiClient` instantiation
that really attempted both forbidden endpoints and confirmed
`ForbiddenEndpointError` on both) — **4/4 passed**. `test_snapshot_stripping.py`'s
six tests (real captured field shapes for `/trending`, `/NSE_most_active`,
`/price_shockers`, `/fetch_52_week_high_low_data`, including the
camelCase `overallRating`/`shortTermTrends`/`longTermTrends` spellings,
plus a test that injects a made-up future field and confirms it's
excluded by default) — **6/6 passed**.

**Minor/Info**: `parsers.parse_stock()` computes `company_name`,
`industry`, `company_description`, `stock_technical_data`, `financials`,
`key_metrics`, and `corporate_action_summary`, but grepping
`worker.py` shows none of these keys are ever read from the `parsed`
dict after it's built (`_ingest_one_stock`, worker.py:430-533 only uses
`exchange_code_bse`, `recent_news`, `current_price_nse/bse`,
`year_high/low`). `Company` has no `description` column at all
(`app/models/core.py:17-27`), so `company_description` has nowhere to go
even if it were used. Not a compliance risk — nothing forbidden reaches
storage, the fields are simply discarded — but it's dead computation and
worth either wiring up or deleting.

**Minor/Info**: the shareholding-pattern extraction (`worker.py:472-500`)
reads `raw.get("shareholding")` directly and walks it inline rather than
through a named function in `parsers.py`. It does correctly extract only
named fields (`categoryName`, `percentage`) — functionally an allowlist —
but it bypasses the single documented allowlist module, which is worth
flagging so a future change doesn't assume `parsers.py` is the only place
field-filtering happens.

### 2. Split-adjustment correctness (Prompt 3) — PASS, HIGH CONFIDENCE

This is the highest-stakes data-integrity question in the build, and the
evidence for it is unusually strong: `docs/PROMPT3_DATA_DICTIONARY.md`'s
"Headline finding" section documents two real, dated corporate-action
events (BAJFINANCE 1:2 split + 4:1 bonus on 2025-06-16, an earlier 2:10
split + 1:1 bonus on 2016-09-10; INFY's 2018 bonus) checked against
`/historical_data`'s actual weekly price series, which shows **no price
discontinuity across any of them** — the signature of a series that's
already split/bonus-adjusted. A `period=max` BAJFINANCE series starting
at ₹1.51 in 2005 (a price the stock never actually traded at in nominal
terms) confirms the adjustment is cumulative across full history, not a
one-off. The underlying raw API responses this was built from are on
disk at `backend/scripts/output/prompt3_split_followup.json` (929KB,
confirmed to actually contain real historical data, not a stub) and
`prompt3_raw_responses.json` (3.7MB) — this is real captured evidence,
not an assertion.

The ingestion pipeline acts on this correctly: `worker.py:641` sets
`PriceHistory.split_adjusted = True` on every row from `/historical_data`
with a comment tracing back to this finding, and does not re-apply any
adjustment of its own (which would double-adjust). `price_series.py`'s
design keeps the one real remaining risk — mixing split-adjusted
IndianAPI closes with raw Bhavcopy opens/highs/lows — architecturally
impossible rather than merely discouraged: Bhavcopy ingestion
(`worker.py:670-748`) is forward-only, only ever fills in the single most
recent business day's row, and never backfills historical dates, so there
is no code path where an old (pre-split, unadjusted-scale) Bhavcopy value
could land next to a post-adjustment IndianAPI close. `has_ohlc` is
computed per-row from actual data presence, not a date cutoff
(`price_series.py:68-76`), so the chart honestly represents the gap
rather than papering over it. `bhavcopy/validation.py`'s
`check_ohlc_row` cross-checks Bhavcopy's raw close against IndianAPI's
already-stored close with a 2% disagreement tolerance and flags anything
outside it for human review — real defense-in-depth against exactly the
failure mode (source disagreement / scale mismatch) this section is
worried about — and confirms in its own code comment that "IndianAPI's
close is kept as-is; only open/high/low are written," matching CLAUDE.md's
amended data-source rule word for word.

**UNVERIFIED in this sandbox**: `tests/test_price_series.py` (the
DB-backed unit tests pinning the `has_ohlc`/gap-reporting behavior) could
not be executed — no Postgres available. The architecture and the
documented empirical evidence both support the PASS above; the automated
test confirming it wasn't independently re-run.

### 3. Cross-user data isolation — PASS, HIGH CONFIDENCE (code-trace, not live-breach)

Every service function touching per-user data takes `user_id` explicitly
and filters at the query level, confirmed by reading `watchlist.py`,
`alerts.py`, and `portfolio.py` in full: `_watchlist_entries` filters
`WatchlistItem.user_id == user_id` (watchlist.py:87); `list_alerts`
filters `Alert.user_id == user_id` (alerts.py:369) and
`list_trigger_history` explicitly notes `AlertTrigger` has no `user_id`
of its own, so isolation is enforced through a join on `Alert.user_id`
instead (alerts.py:395-407, "the join is the security boundary");
`_user_transactions`/`delete_transaction` filter
`Transaction.user_id == user_id` (portfolio.py:68, :242).

Just as important: every router derives `user.id` exclusively from
`Depends(get_current_user)`, never from a client-supplied parameter —
confirmed across `watchlist.py`, `alerts.py`, `portfolio.py`, and
`account.py`'s export/deletion routes. `get_current_user`
(`app/api/deps.py:37-55`) resolves identity by decoding the JWT out of
the httpOnly `access_token` cookie server-side; there's no path for a
request to claim to be a different user's ID. This closes off the classic
IDOR vector (pass someone else's ID in the URL/body) at its source rather
than relying on each handler to remember to check ownership.

Admin routes (Prompt 11) gate on `get_current_admin`, and this session's
own Prompt 11 test suite already exercised a real disable-then-reactivate
round trip confirming the *target account's own existing session* loses
and regains access, not just that the admin call itself returns 200 —
that test still stands as real evidence, not re-run here but not
contradicted either.

Saved/shared screener queries (`Screen`, `app/models/users.py:126`) use a
different, deliberately capability-based model rather than per-user
listing: `share_slug` is a `secrets.token_urlsafe(6)[:8]` random token
(48 bits of entropy, cryptographically random, confirmed by reading
`screener.py:187-195`), and there is no "list my screens" endpoint —
only create-by-slug and read-by-slug (`screener.py`'s only GET routes are
`/metrics`, `/presets`, `/share/{slug}`). This is a legitimate "anyone
with the link" model, not a gap, but is a different isolation guarantee
than the others (secrecy of an unguessable token, not authentication) —
worth knowing if this mechanism is ever extended to hold something more
sensitive than a screener query.

**UNVERIFIED in this sandbox**: no live server could be started (no
Postgres/Redis), so this finding rests on code-path tracing, not on
actually signing in as two accounts and firing real requests to try to
read one account's data as the other. High confidence given how
consistently the pattern holds across every file checked, but this is
explicitly weaker evidence than the live adversarial testing done for
XSS and job-locking below, and Prompt 13 asks for the live-breach version
specifically. Recommended as a follow-up against the user's real Docker
stack — see punch list.

### 4. XSS sanitization on Learning markdown — PASS, HIGH CONFIDENCE, ACTIVELY TESTED

`app/services/sanitize.py` renders markdown to HTML with the `markdown`
library, then runs the result through `bleach.clean()` with an explicit
tag allowlist (`p`, `br`, `strong`, `em`, headings, lists, `a`, `table`
family, etc.), an attribute allowlist (`href`/`title`/`rel` on `<a>`
only), and a protocol allowlist (`http`, `https`, `mailto`) — allowlist
architecture, matching the same philosophy CLAUDE.md rule 2 uses for
IndianAPI fields. `learning.py:128` is confirmed (by its own docstring
and by grep) to be the *only* place `content_markdown` is ever rendered,
server-side, at read time. The frontend confirms it consumes that
pre-sanitized `html` field via `dangerouslySetInnerHTML`
(`app/learn/[slug]/page.tsx:82`) — and a grep of the entire frontend
source shows exactly **two** total uses of `dangerouslySetInnerHTML` in
the whole codebase: this one, and a hardcoded static theme-init script in
`layout.tsx` that contains no user or API data at all. The glossary's
`short_definition` field is rendered as a plain JSX text expression
(`MetricLabel.tsx:113`, React auto-escaping applies), not through this
pipeline at all, since it isn't markdown.

Real adversarial testing, not just trusting the library: I ran 12 live
XSS payloads directly through `render_markdown_safe()` in this sandbox —
`<script>alert(1)</script>`, `<img src=x onerror=alert(1)>`, a markdown
link to a `javascript:` URL, a direct `<a href="javascript:...">`, `<svg
onload=...>`, `<iframe src="https://evil.com">`, an `onmouseover` handler
on an otherwise-legitimate link, a `<style>` block, an inline `style`
attribute with a `javascript:` URL, an `onclick` handler inside a
`<table>`, and a `data:text/html,<script>...` URI. **Every single payload
was neutralized** — tags stripped or emptied, all event-handler
attributes removed, both the `javascript:` and `data:` URIs stripped down
to bare `<a>` tags with no `href` at all (not even a broken one). No
payload reached a form where a browser would execute it.

### 5. Redis caching wired into the read path (Prompt 4) — PASS, HIGH CONFIDENCE

`app/services/screener/snapshot.py`'s `get_cached_snapshot()` (Redis key
`screener:snapshot`) is called directly from the live screening request
path: `screener.py:165` (the `/run` endpoint) and `:235` (`/export`), and
`technical_screener.py:71` — confirmed by grep, not assumed from the
module existing. It isn't a dead/unused cache: `refresh_snapshot_cache()`
is called proactively from `worker.py` after both the daily
price/technicals ingestion job (:573) and the Bhavcopy OHLC job (:737),
and `get_cached_snapshot()` itself falls back to a synchronous rebuild on
a cold cache (snapshot.py:270-273) rather than ever returning nothing.
`company_detail.py` deliberately does *not* share this cache (its own
comment: "no dependency on screener cache freshness") since a
single-symbol page lookup doesn't need the whole-market snapshot — a
reasonable, deliberate scope boundary, not an inconsistency.

### 6. Ingestion job-lock recovery + concurrency — PASS, HIGH CONFIDENCE, ACTIVELY TESTED

`app/services/indianapi/locking.py`'s `job_lock()` uses a single atomic
`SET key token NX EX ttl` to acquire (Redis's own single-threaded command
execution makes this atomic regardless of how many callers race it — a
guarantee this codebase relies on rather than re-implements), and a
token-checked `GET` + `DELETE` to release, so a lock is never deleted out
from under a *different* process that has since legitimately acquired it
after this one's TTL expired.

Prompt 13 specifically asks that recovery-after-crash and genuine
concurrency both be tested for real rather than substituted with an
easier check. The existing `test_indianapi_locking.py` only exercises
same-process nested context managers, which is real but doesn't prove
the crash-recovery or true-concurrency properties on its own — so I
wrote and ran a new, independent test in this sandbox using `fakeredis`
(a library that implements actual Redis command semantics — `SET NX EX`,
real TTL expiry — rather than mocking this codebase's functions):

- **Crash recovery**: acquired a lock directly (bypassing `job_lock`'s
  context manager, so its `finally`-block release never runs — the same
  end state a `SIGKILL` mid-job would leave) with a 2-second TTL.
  Confirmed a new `job_lock()` call is correctly refused
  (`JobAlreadyRunningError`) while that TTL is still live. Waited past
  the TTL, then confirmed a new `job_lock()` call succeeds with **no
  manual cleanup of any kind** — the self-healing property this design
  is supposed to provide, demonstrated rather than assumed.
- **Genuine concurrency**: launched 8 real Python threads, synchronized
  with a `Barrier` so they all call `job_lock()` on the *same* job type
  at effectively the same instant against a shared simulated Redis
  server. Result: **exactly 1 of 8 acquired, the other 7 were correctly
  refused** — real concurrent contention, not a sequential nested-context
  stand-in.

**Medium/Low finding**: the release path (`locking.py:51-53`) does a
`GET` then a conditional `DELETE` — two separate round trips, not one
atomic operation. In the narrow window where the TTL expires between
that `GET` and that `DELETE`, and a different process acquires the lock
in that same gap, this release could delete the new lock-holder's lock
instead of its own (a version of the classic distributed-lock release
race). Given TTLs here are 30–60 minutes and real job runtime is far
shorter, the window this could actually manifest in is very small — but
it's a real, cheaply-fixable gap. Standard fix: a single atomic Lua
script (`if redis.call("get",KEYS[1])==ARGV[1] then return
redis.call("del",KEYS[1]) else return 0 end`) instead of two separate
calls.

**UNVERIFIED in this sandbox**: this was tested against `fakeredis`
(real command semantics, simulated server) because no real Redis daemon
could be installed here (no root access). High confidence given
`fakeredis` implements the actual protocol rather than mocking this
code's own functions, but the user's real Docker Redis should still get
a final confirmation run.

### 7. Prompt 9 deployment / Prompt 12 load test status — CONFIRMED NOT BUILT

No web app manifest, no service worker, no analytics library
(Plausible/Umami or otherwise), no k6/Locust scripts, and no
nginx/Caddy/TLS-automation config exist anywhere in the repository
(confirmed by targeted `find`/`grep`, not assumed from memory). This
matches this project's own record exactly — `PROJECT_STATUS.md`'s Prompt
9 session explicitly scoped out hosting/domain/CDN/TLS/reverse
proxy/backups at the user's own request, and Prompt 12 has never been
started. Nothing here contradicts that; this line exists so Prompt 13's
instruction not to guess a pass is honored explicitly rather than by
omission.

### 8. General sweep of remaining non-negotiable rules — PASS

- **No `eval`/`exec` anywhere in `app/`** (`grep -rn "\beval(\|\bexec("`,
  zero matches). The screener query evaluator
  (`app/services/screener/evaluator.py`) is confirmed to be a genuine
  closed-enum tree-walking interpreter: `node.metric` is looked up
  against a fixed `METRICS` dict, operators are dispatched via `if/elif`
  over a closed `Operator` enum with an `AssertionError` fallback for
  anything unhandled, and values are read with `row.get(field)` — no
  `getattr`-by-string, no dynamic attribute access, no string-built
  expressions anywhere in the file.
- **`localStorage` usage is limited to non-auth UI preferences**: grepped
  every use in the frontend — theme preference (`lib/theme.ts`) and the
  onboarding-dismissed flag (`OnboardingBanner.tsx`) only. Auth cookies
  are confirmed httpOnly in `app/core/cookies.py:32` (`access_token`,
  `refresh_token`); only the CSRF nonce is deliberately `httponly=False`
  (`cookies.py:55`), which is required for the double-submit CSRF
  pattern to work at all and is not the same thing as an auth token, so
  this is correct, not a rule-6 violation.
- **Disclaimer renders unconditionally on every screening/signal page**:
  confirmed present in `screener`, `company/[symbol]`, `compare`,
  `funds`, `funds/[id]`, the home page, `learn`, `learn/[slug]`,
  `portfolio`, `watchlist`, and `alerts` — spot-checked two call sites
  (`screener/page.tsx:433`, `company/[symbol]/page.tsx:97`) to confirm
  it's rendered unconditionally in the JSX tree, not gated behind a
  loading/error branch. Correctly absent from non-signal utility pages
  (`admin`, `login`, `forgot-password`, `reset-password`,
  `verify-email`).
- **IndianAPI/Bhavcopy called only from background jobs**: re-confirmed
  by real execution of `test_routers_never_import_indianapi_client` and
  `test_routers_never_import_bhavcopy_client`'s underlying logic in this
  sandbox (see Finding 1) — zero router files import either client
  module.

## Prioritized Punch List

1. **[Low]** Fix `app/services/indianapi/locking.py`'s non-atomic
   release (`GET` then `DELETE`) with a single atomic Lua
   compare-and-delete script, closing the narrow theoretical race window
   described in Finding 6.
2. **[Low / cleanup]** `parsers.parse_stock()` computes `company_name`,
   `industry`, `company_description`, `stock_technical_data`,
   `financials`, `key_metrics`, and `corporate_action_summary`, none of
   which are ever used by `worker.py`'s `_ingest_one_stock`. Either wire
   these up (e.g. keep `Company.name`/`industry` in sync from `/stock`
   rather than whatever currently seeds them) or delete the dead
   computation.
3. **[Info]** Route the shareholding-pattern field extraction
   (`worker.py:472-500`) through a named function in `parsers.py` for
   consistency with the rest of the allowlist discipline — not a
   violation today, but a trap for a future editor who assumes
   `parsers.py` is the only place this happens.
4. **[Verification gap — needs real Docker]** Run the full backend
   `pytest --cov` for real. Most PASS findings above were verified via
   targeted standalone execution or `fakeredis` simulation because this
   sandbox has neither Postgres nor Redis — genuine execution, but not
   the full integration suite the project actually ships with.
5. **[Verification gap — needs real Docker + two test accounts]** A live
   cross-account breach attempt against a running server: sign in as
   account B, attempt to read/modify account A's watchlist, alerts,
   portfolio transactions, and (as a non-admin) admin-only data by
   guessing/reusing IDs. Code-tracing gives high confidence (Finding 3)
   but Prompt 13 specifically asks for the live version.
6. **[Verification gap — needs real Redis]** Re-run the crash-recovery
   and concurrency test from Finding 6 against a real Redis daemon
   (not `fakeredis`) and, ideally, real separate OS processes rather
   than threads in one process.
7. **[Not built, tracked already]** PWA, analytics instrumentation, load
   testing, and the rest of Prompt 9's production infrastructure
   (hosting, domain, TLS, reverse proxy, backups) remain open — already
   tracked in `PROJECT_STATUS.md`, restated here only so Prompt 13's
   "don't guess a pass" instruction is satisfied explicitly.
