# Session Protocol — one prompt, one session

Each prompt in `docs/BUILD_PLAN_V2.md` runs in its own fresh chat session.
This keeps context clean and avoids mid-work compaction, which is where
detail gets lost.

## Starting a session

1. Open a new session in the project folder `C:\FP`.
2. Paste the contents of the matching `PROMPT_<n>_KICKOFF.md` from this
   directory. That file is self-contained — it carries the context anchor,
   the scope, the constraints, and the verification bar.
3. The session plans first and pauses for your review before implementing.
   That is `CLAUDE.md` working style and it still applies.

## Ending a session

Before closing, the session must have:

- Appended a summary to `PROJECT_STATUS.md` — what was built, what was
  verified with what evidence, what is still open.
- Committed with a message explaining *why*, not just *what*.
- Updated `docs/BUILD_PLAN_V2.md` if anything was discovered that makes the
  plan wrong (the escape hatch — see Working Agreements in that file).
- Written the next session's kickoff file, if the next prompt's shape
  changed based on what was learned.

## The gate

Do not start prompt N+1 until prompt N's Verify section passes **with
evidence** — real command output, a file:line reference, or a real
before/after value. "Should work" is not a pass. This is the same rule as
`CLAUDE.md`'s "a claim of done requires evidence", applied per prompt.

If a Verify item cannot be checked in the current environment, it is
marked **UNVERIFIED** in `PROJECT_STATUS.md` — never quietly assumed.

## Why kickoff files instead of just naming the prompt

A fresh session has no memory of the reasoning behind a decision — only
what it reads. The kickoff file carries forward the *why*: which
constraints are non-negotiable, which alternatives were already rejected
and for what reason, and what "done" means. Without it, each new session
re-litigates settled decisions.

## Index

| Prompt | Kickoff file | Status |
|---|---|---|
| 14A — Local production profile | `PROMPT_14A_KICKOFF.md` | Done (2026-08-08) |
| 14B — Public deployment | not yet written | Blocked on VPS + domain |
| 15a — Ingestion soak | `PROMPT_15_KICKOFF.md` | Ready — start here |
| 15b/c/d — Beta, pricing, economics | not yet written | Blocked on 14B or a tunnel |
| 17 Slice A — Metric registry | n/a (same session) | Done (2026-08-09) — 80 metrics |
| 17 Slices B/C/D — DSL, community screens, presets | not yet written | Can run parallel to 15a |

Write each kickoff file at the end of the preceding session, when what was
learned is still fresh — not in a batch up front, which would bake in
assumptions that later prompts disprove.
