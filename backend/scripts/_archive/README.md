# Archived scripts

These are one-off maintenance / backfill / probe / verification scripts
that were moved out of the **non-canonical** `backend/app/scripts/`
directory. The canonical scripts directory is `backend/scripts/` (the one
the README and the container's `python scripts/...` invocations use, since
`WORKDIR` is `/app` and the code is copied to `/app/scripts`).

`backend/app/scripts/` was an accidental second copy of the scripts tree
(no `__init__.py`, imported nowhere in `app/`). Rather than delete files
whose continued usefulness couldn't be determined from static analysis
alone — several are unique to this side (e.g. `audit_data_gaps.py`,
`backfill_analyst_forecasts.py`, the `probe_forecast_*` variants,
`seed_nifty1000.py`) — they were archived here intact so nothing is lost.

## What to do with these

For each script, a human familiar with the data pipeline should decide:

- **Keep** — if it's still a useful tool, move it up into `backend/scripts/`
  (reconciling with any same-named file already there — 32 filenames
  overlapped between the two trees and may have diverged).
- **Delete** — if it was a genuinely one-time job already run and won't be
  needed again.

Until then these are excluded from ruff (`extend-exclude` in
`backend/pyproject.toml`) since they're reference-only, not maintained.
