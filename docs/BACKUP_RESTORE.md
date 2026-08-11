# Backup & Restore — IndiScreener

Solves the 14A kill criterion: *"if restore-from-backup fails, stop
everything else until it works."* Two scripts, one throwaway compose
file, and a weekly cron entry.

## Why a manifest, not just a dump

A `pg_dump` that completes without error proves pg_dump ran. It proves
nothing about whether the file it produced can actually be restored —
corruption, a mid-migration dump, a truncated copy to the backup
destination, or a schema mismatch can all produce a file that "exists"
but doesn't restore cleanly. The only way to know is to actually restore
it and check.

The naive check — compare restored row counts to the *current* live
database — is wrong, because ingestion runs daily and the live DB has
moved on since the backup was taken. Every drill would report a false
failure. Instead, `ops/backup.sh` writes a `.manifest.json` alongside
every dump, recording row counts for a fixed set of critical tables **at
the moment of the dump**. `ops/restore_drill.sh` restores into a
throwaway database and compares against that manifest, not against the
live one. That comparison is always correct regardless of how much time
has passed between backup and drill.

## The scripts

**`ops/backup.sh`**
- `pg_dump -Fc` (custom format: compressed, supports parallel restore,
  and can target a single table with `pg_restore` if ever needed).
- Writes `indiscreener_<UTC-timestamp>.dump` and a matching
  `.manifest.json` to `BACKUP_DIR`.
- Warns if `BACKUP_DIR` resolves to the same physical disk as Docker's
  data root — a same-disk backup is not a backup, it just doubles the
  blast radius of one drive failure.
- Prunes dumps older than `BACKUP_RETENTION_DAYS` (default 14).

**`ops/restore_drill.sh`**
- Finds the newest dump + manifest pair.
- Brings up a tmpfs-backed, throwaway Postgres via
  `docker-compose.restore-drill.yml` — a separate compose project
  (`-p indiscreener-restore-drill`) that never touches the real
  `postgres_data` volume.
- Restores the dump with `pg_restore`.
- Re-counts the same tables and diffs against the manifest.
- Tears the scratch instance down unconditionally (a bash `trap`, so a
  failed drill doesn't leave an orphaned container).
- Exits non-zero on any failure — the signal a cron wrapper or
  monitoring hook keys off.

Tables tracked (deliberately an explicit list, not `SELECT * FROM
information_schema.tables`, so adding a new critical table — `payments.*`
in Prompt 21, for instance — is a conscious edit here, not a silent gap):
`users.accounts`, `users.watchlist_items`, `users.alerts`,
`users.screens`, `portfolio.transactions`, `core.companies`,
`market_data.price_history`, `fundamentals.annual`,
`fundamentals.quarterly`.

## Running manually

```bash
# Take a backup right now
./ops/backup.sh

# Prove the most recent backup actually restores
./ops/restore_drill.sh
```

Both expect to run from the repo root with the production stack up
(`docker compose up -d`) and a `.env` present.

## Scheduling

This needs to survive and run even if the whole compose stack is being
restarted, so it's host-level scheduling, not a Docker service.

### Linux (the eventual 14B VPS target)

```cron
# IndiScreener backups — /etc/cron.d/indiscreener-backup or `crontab -e`

# Nightly backup, 02:00 local time
0 2 * * * cd /path/to/FP && ./ops/backup.sh >> /var/log/indiscreener-backup.log 2>&1

# Weekly restore drill, Sunday 03:00 — after the night's backup exists
0 3 * * 0 cd /path/to/FP && ./ops/restore_drill.sh >> /var/log/indiscreener-restore-drill.log 2>&1
```

**Make failure loud.** Cron emails on any output by default if `MAILTO`
is set, or wrap the drill command with your alerting of choice (a
webhook curl, a Sentry cron check-in, whatever you already run). A
restore drill that fails silently into a log file nobody reads provides
none of the safety it exists for.

### Windows (this machine, for 14A local-first hosting)

There is no cron on Windows — confirmed for real (`crontab -l` →
`command not found`). The equivalent is Task Scheduler, wired up via
`ops/windows/run_backup.ps1` and `ops/windows/run_restore_drill.ps1`
(thin wrappers; `ops/backup.sh`/`ops/restore_drill.sh` themselves are
untouched and stay portable to the Linux target above):

```powershell
schtasks /create /TN "IndiScreener-NightlyBackup" `
  /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"C:\FP\ops\windows\run_backup.ps1`"" `
  /SC DAILY /ST 02:00 /F

schtasks /create /TN "IndiScreener-WeeklyRestoreDrill" `
  /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"C:\FP\ops\windows\run_restore_drill.ps1`"" `
  /SC WEEKLY /D SUN /ST 03:00 /F
```

Logs land in `logs\backup.log` / `logs\restore_drill.log` (gitignored).
**Make failure loud** without needing admin rights: `eventcreate`
(Windows Event Log) needs elevation on this machine (confirmed —
"Access is denied" unmodified), so instead a failed run leaves a marker
file (`logs\BACKUP_FAILED.txt` / `logs\RESTORE_DRILL_FAILED.txt`) that a
successful run clears; its mere existence is the alert. Task Scheduler's
own `Last Run Result` (`schtasks /query /v /TN IndiScreener-NightlyBackup`,
`0` = success) is the second, already-built-in signal.

**Real problems hit getting this working, worth knowing if it breaks
again:**
1. Both scripts hard-coded `python3`; on this machine that resolves to
   the Windows Store's execution-alias shim, which errors instead of
   running anything. Fixed in both scripts to resolve `python3` then
   fall back to `python`.
2. The scripts originally piped a CSV file into `python3 -` via
   `< file <<'PYEOF'` — both target stdin, and the heredoc (parsed
   later) silently wins, so the script's own `sys.stdin` read got
   nothing. The first real backup run produced `"row_counts": {}`.
   Fixed by passing the CSV path as an argument instead of piping it.
3. `docker info` (the same-disk check in `ops/backup.sh`) can hang
   indefinitely when invoked from a Task Scheduler process, even with
   the task's "run interactively" (`/IT`) option — Docker Desktop's CLI
   reaches its backend over a named pipe tied to the interactive logon
   session, and a scheduled task's process doesn't reliably get that
   same session access. Fixed by wrapping that one diagnostic call in
   `timeout 5` so a hang there can never block the actual backup — real
   `docker compose exec` calls later in the script were confirmed *not*
   to have this problem.
4. The PowerShell wrappers originally tried to pass a compound bash
   command containing embedded double quotes (to print a "Run started"
   banner inline) as a single argument to `bash.exe`. PowerShell 5.1's
   native-executable argument re-quoting mangled it — bash saw a
   truncated, invalid string and exited 2 on a parse error, which looked
   identical to a silent hang because nothing reached the log either
   way. Fixed by never passing bash a command with embedded quotes: the
   banner is written by a plain PowerShell `Add-Content` call instead,
   and bash's own argument is the simplest possible
   `cd /c/FP && ./ops/backup.sh >> logs/backup.log 2>&1`.
5. Piping bash's output through a PowerShell `Tee-Object`/`Add-Content`
   pipe (rather than letting bash redirect its own output with `>>`)
   proved unreliable — one run produced a UTF-16-garbled log
   (`Tee-Object -FilePath` defaults to `Out-File`'s UTF-16LE encoding on
   Windows PowerShell 5.1), another lost all output past the first two
   lines with no clear single cause. Bash writing directly to the file
   via native `>>` redirection has none of that layered fragility and
   is what both wrappers do now.

Verified for real, twice in a row, through the actual registered
scheduled tasks (not just the underlying scripts run interactively):
both `IndiScreener-NightlyBackup` and `IndiScreener-WeeklyRestoreDrill`
completed with `Last Result: 0` and a full, clean, readable log.

## `BACKUP_DIR` — the off-machine requirement

Local-first hosting (Prompt 14A) makes this the part most likely to be
done wrong: it is easy to default `BACKUP_DIR` to a folder on the same
machine and call it done. `ops/backup.sh` checks whether `BACKUP_DIR` is
on the same physical disk as Docker's data root and warns if so, but a
warning is not enforcement — a disk failure that takes out the database
and a same-disk backup together is exactly the failure this whole
mechanism exists to prevent.

Acceptable for local-first:
- An external USB drive, mounted, with `BACKUP_DIR` pointed at it.
- A cloud-synced folder (rclone mount to S3/B2/Drive, or a sync client)
  so the dump leaves the building even though the disk it's briefly
  written to is local.

Not acceptable, ever: `BACKUP_DIR` unset (defaults under the repo,
same disk as everything else) in anything beyond a first test run.

## Prompt 14B: rclone off-machine sync

`BACKUP_DIR` alone only gets a dump onto *a* disk — it says nothing
about whether that disk is actually off-machine. `RCLONE_REMOTE` closes
that gap for real, on the VPS:

1. `rclone config` (interactive, run once on the VPS) — point it at any
   backend rclone supports (Backblaze B2, S3, Google Drive, anything).
   This writes `~/.config/rclone/rclone.conf`, which holds real
   credentials — treat it exactly like `.env`: never committed, outside
   the repo tree by default, `chmod 600`. Note the remote name you gave it.
2. Set `RCLONE_REMOTE=<remote-name>:<bucket-or-path>` in `.env.prod`
   (see `.env.prod.example`).
3. `ops/backup.sh` then syncs both the dump and its manifest to that
   remote after every local backup completes, and — unlike the
   same-disk check above — **fails the whole run** if the sync fails.
   A dump that stayed local when it was supposed to leave isn't a
   partial success; it's exactly the failure mode this exists to catch.
4. To prove the round trip, not just the local file: `BACKUP_SOURCE=remote
   ./ops/restore_drill.sh` pulls the latest dump down from
   `RCLONE_REMOTE` before restoring, rather than trusting whatever's
   already sitting in `BACKUP_DIR`. Run this on a different machine (or
   after deleting the local copy) for the strongest proof.

Remote-side pruning is deliberately **not** scripted here — configure
the bucket's own lifecycle/retention policy instead (most S3-compatible
backends support this natively); a script racing `rclone delete
--min-age` against a half-finished sync is a worse failure mode than
letting old backups accumulate for a while.

Leaving `RCLONE_REMOTE` unset is fully backward compatible — every
behavior described earlier in this document (local dump, same-disk
warning, local restore drill) is unchanged.

**Staging never uses any of this.** Staging (`docker-compose.staging.
yml`) is disposable, re-seeded test data — it gets no off-machine
backup strategy of its own, and critically, **the reverse must never
happen either: staging's database is never seeded by restoring a
production backup into it.** Real user data belongs in exactly one
place. If you ever do run `ops/backup.sh` against staging for some
other reason, point its `BACKUP_DIR`/`RCLONE_REMOTE` at a path
distinct from production's — never the same remote destination.

## What this does not cover

- **Redis** — `snapshot_cache` and the screener cache are rebuildable
  from Postgres and IndianAPI; AOF persistence (14A) covers the
  restart case, and this backup mechanism deliberately does not also
  back up Redis. Losing it costs a cold-cache period, not data.
- **Uploaded files** — none exist yet in this codebase. If any are added
  later (user avatars, CAS PDF uploads for Prompt 18e), they need their
  own backup coverage; this covers Postgres only.
- **Point-in-time recovery** — this is nightly full dumps, not WAL
  archiving. Acceptable data-loss window is "up to 24 hours," which is
  fine for a pre-revenue local build. Revisit before Prompt 21 goes live
  — losing a day of `payments.subscriptions` write activity is a
  different category of problem than losing a day of screener history.
