---
name: verify-before-done
description: Use before declaring any task, feature, fix, or test "complete," "working," "verified," or "done." Enforces evidence-based verification instead of self-reported completion.
---

Before reporting that something is done, for each claim:

1. State the specific claim precisely (e.g. "the migration runs cleanly
   against a fresh database").
2. Attach real evidence — actual command output, a specific file path and
   line number, or a concrete before/after value. A claim with no
   attached evidence does not count as verified.
3. If something can't currently be verified (an external dependency is
   unavailable, an environment constraint blocks it), say so explicitly
   as **UNVERIFIED** — never present an unverified claim as a pass.
4. Don't substitute an easier, adjacent check for the one actually
   requested (e.g. testing a graceful shutdown when a hard-killed process
   was specifically asked for, or testing 100 read requests when two
   concurrent write operations were the actual question). If the exact
   test isn't feasible, say so and explain why — don't quietly run
   something else and report it as equivalent.
5. Give no credit for code that exists but isn't wired into the real
   execution path. A function that's defined but never called by
   anything is not implemented, regardless of how complete it looks in
   isolation — trace the actual call path.

This exists because this project has specifically been affected by vague,
substituted, or self-reported "done" claims that turned out not to hold up
under real scrutiny. Treat every completion claim, including your own, as
something to prove, not something to assert.
