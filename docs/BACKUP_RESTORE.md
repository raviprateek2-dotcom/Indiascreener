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

No cron infrastructure exists in this repo yet — this is host crontab,
not a Docker service, because it needs to survive and run even if the
whole compose stack is being restarted.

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
