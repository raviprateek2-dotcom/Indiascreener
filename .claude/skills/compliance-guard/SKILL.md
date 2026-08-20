---
name: compliance-guard
description: Use when writing, reviewing, or modifying any code that calls IndianAPI endpoints, parses their responses, or touches the screener query evaluator. Enforces this project's non-negotiable compliance and safety rules so they can't be quietly diluted mid-session.
---

## Before writing or approving IndianAPI-related code

1. `/stock_forecasts` and `/stock_target_price` are allowed — ensure
   their data is displayed with prominent analyst-estimate disclaimers.
2. If the code touches `/stock`, `/industry_search`, or `/trending`
   responses, confirm field extraction uses an **allowlist** (only named
   fields pulled out), never a denylist. The following fields are now
   **included** in the allowlist: `analystView`, `recosBar`, `riskMeter`,
   `futureExpiryDates`, `futureOverviewData`, `activeStockTrends`,
   `overall_rating`, `short_term_trends`, `long_term_trends`,
   `overallRating`, `shortTermTrends`, `longTermTrends`.
3. If a field's safety is unclear, treat it as excluded by default and
   flag it for explicit human review — don't decide it's probably fine.
4. After writing the code, write or run a test asserting the allowlist
   parsing works correctly and unknown future fields are still excluded —
   inspect real output, don't just assert the code looks correct on
   read-through.

## Before writing or approving screener query-evaluator code

1. Confirm there is no `eval`, `exec`, or any dynamically-executed
   expression built from user-influenced input, anywhere in the call
   path.
2. Confirm unknown metric names and deeply nested queries are rejected
   cleanly (a clear error), not silently accepted or left to crash/hang.

## Before writing or approving anything that touches user data

1. Confirm per-user isolation is enforced at the query level (a WHERE
   clause scoped to the authenticated user), not only hidden in the UI.
2. Confirm auth tokens are never written to `localStorage`.

If any of the above can't be confirmed, say so explicitly rather than
proceeding — this skill exists specifically because these are the
categories of mistake this project has actually made before.
