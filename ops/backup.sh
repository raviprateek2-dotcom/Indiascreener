#!/usr/bin/env bash
#
# Nightly Postgres backup for IndiScreener.
#
# Writes two files per run to BACKUP_DIR:
#   indiscreener_<timestamp>.dump           — pg_dump custom format (-Fc):
#                                              compressed, supports parallel
#                                              restore, and pg_restore can
#                                              target a single table if ever
#                                              needed (plain SQL dumps can't).
#   indiscreener_<timestamp>.manifest.json  — row counts for a fixed set of
#                                              critical tables, captured AT
#                                              BACKUP TIME.
#
# The manifest exists because of one specific failure mode: a restore drill
# that compares "rows in the restored DB" against "rows in the CURRENT live
# DB" will report a false failure any time the live DB has changed since the
# backup was taken (which is always, since ingestion runs daily). Comparing
# against a manifest captured in the same transaction as the dump is the
# only comparison that means anything.
#
# Usage:
#   ./ops/backup.sh
#
# Required env (from .env, sourced below):
#   POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB
# Optional env:
#   BACKUP_DIR       — where dumps land. MUST be a different physical disk
#                       or a mounted cloud location than the Docker volume
#                       (see the same-device check below). Default: ./backups
#   BACKUP_RETENTION_DAYS — dumps older than this are pruned. Default: 14.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

: "${POSTGRES_USER:?POSTGRES_USER must be set (check .env)}"
: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD must be set (check .env)}"
: "${POSTGRES_DB:?POSTGRES_DB must be set (check .env)}"

BACKUP_DIR="${BACKUP_DIR:-$REPO_ROOT/backups}"
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="$BACKUP_DIR/indiscreener_${TIMESTAMP}.dump"
MANIFEST_FILE="$BACKUP_DIR/indiscreener_${TIMESTAMP}.manifest.json"

mkdir -p "$BACKUP_DIR"

# Resolve a real Python 3 interpreter. On some Windows/Git Bash setups,
# `python3` on PATH is the Microsoft Store's execution-alias shim, which
# exits with an error instead of running anything -- `python` is the real
# interpreter there. Prefer `python3` (the correct name on any real Linux
# host, including the eventual VPS) and only fall back if it's not usable.
PYTHON_BIN=""
for candidate in python3 python; do
  if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c "" >/dev/null 2>&1; then
    PYTHON_BIN="$candidate"
    break
  fi
done
: "${PYTHON_BIN:?No usable python3/python interpreter found on PATH}"

# --- Same-disk check --------------------------------------------------
# "Off-machine" is the real goal (see docs/BACKUP_RESTORE.md); until
# BACKUP_DIR is a mounted cloud path, the floor is "different physical
# disk than the Docker volume". A backup that dies with the same drive
# as the data it's backing up isn't a backup, it's a second copy of the
# same single point of failure. This won't catch every case (cloud
# mounts, symlinks) but it catches the common local mistake of leaving
# BACKUP_DIR defaulted onto the same disk as the repo/Docker root.
# Wrapped in `timeout` deliberately: this is a nice-to-have diagnostic,
# not required for the backup itself, and it must never be able to block
# the actual dump. Confirmed for real that it can hang indefinitely under
# Windows Task Scheduler -- Docker Desktop's CLI reaches its backend over
# a named pipe tied to the interactive logon session, and a scheduled
# task's process (even with the Task Scheduler "run interactively" /IT
# option) doesn't reliably get that same session access, so `docker info`
# can sit forever waiting on a connection that will never complete. A
# hung diagnostic silently blocking the nightly backup would be exactly
# the kind of failure this whole mechanism exists to catch, not cause.
DOCKER_ROOT="$(timeout 5 docker info --format '{{.DockerRootDir}}' 2>/dev/null || echo "")"
if [[ -n "$DOCKER_ROOT" ]]; then
  BACKUP_DEV="$(df --output=source "$BACKUP_DIR" 2>/dev/null | tail -1 || echo "")"
  DOCKER_DEV="$(df --output=source "$DOCKER_ROOT" 2>/dev/null | tail -1 || echo "")"
  if [[ -n "$BACKUP_DEV" && "$BACKUP_DEV" == "$DOCKER_DEV" ]]; then
    echo "WARNING: BACKUP_DIR ($BACKUP_DIR) is on the same physical disk" >&2
    echo "as the Docker data root ($DOCKER_ROOT). A disk failure takes" >&2
    echo "out your data and your backup together. Set BACKUP_DIR to an" >&2
    echo "external drive or a cloud-mounted path before this matters." >&2
  fi
fi

echo "[backup] Dumping $POSTGRES_DB -> $DUMP_FILE"
docker compose exec -T postgres pg_dump \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  -Fc \
  > "$DUMP_FILE"

if [[ ! -s "$DUMP_FILE" ]]; then
  echo "[backup] FAILED: dump file is empty. Aborting before writing a manifest for it." >&2
  rm -f "$DUMP_FILE"
  exit 1
fi

# --- Manifest: row counts for the tables that would hurt most to lose ---
# Deliberately explicit rather than "all tables" — this list is the set
# the restore drill checks, and an explicit list forces a decision when a
# new critical table is added (payments.* in Prompt 21, for instance)
# instead of silently trusting a wildcard to catch it.
echo "[backup] Recording row-count manifest"
docker compose exec -T postgres psql \
  -U "$POSTGRES_USER" \
  -d "$POSTGRES_DB" \
  -t -A -F',' \
  -c "
    SELECT 'users.accounts', count(*) FROM users.accounts
    UNION ALL SELECT 'users.watchlist_items', count(*) FROM users.watchlist_items
    UNION ALL SELECT 'users.alerts', count(*) FROM users.alerts
    UNION ALL SELECT 'users.screens', count(*) FROM users.screens
    UNION ALL SELECT 'portfolio.transactions', count(*) FROM portfolio.transactions
    UNION ALL SELECT 'core.companies', count(*) FROM core.companies
    UNION ALL SELECT 'market_data.price_history', count(*) FROM market_data.price_history
    UNION ALL SELECT 'fundamentals.annual', count(*) FROM fundamentals.annual
    UNION ALL SELECT 'fundamentals.quarterly', count(*) FROM fundamentals.quarterly
  " > /tmp/indiscreener_backup_counts.csv

# NOTE: the CSV is passed as a file path argument, not piped via stdin.
# `python3 -` already consumes stdin as the script source (the heredoc
# below) -- a `< file` redirect earlier in the same command line targets
# the same fd 0 and gets silently overridden by the heredoc, so the
# script's own `sys.stdin` reads nothing. Caught only by running this for
# real (docker + psql); the earlier sandbox-only test ran the extracted
# heredoc standalone and never exercised this exact command line.
"$PYTHON_BIN" - "$MANIFEST_FILE" "$TIMESTAMP" "$DUMP_FILE" /tmp/indiscreener_backup_counts.csv <<'PYEOF'
import json
import os
import sys

manifest_path, timestamp, dump_file, csv_path = sys.argv[1:5]
counts = {}
with open(csv_path) as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        table, count = line.split(",")
        counts[table] = int(count)

manifest = {
    "timestamp_utc": timestamp,
    "dump_file": os.path.basename(dump_file),
    "dump_size_bytes": os.path.getsize(dump_file),
    "row_counts": counts,
}
with open(manifest_path, "w") as f:
    json.dump(manifest, f, indent=2)
    f.write("\n")

print(f"[backup] Manifest written: {manifest_path}")
for table, count in counts.items():
    print(f"  {table}: {count}")
PYEOF

rm -f /tmp/indiscreener_backup_counts.csv

# --- Retention ----------------------------------------------------------
echo "[backup] Pruning dumps older than ${BACKUP_RETENTION_DAYS} days"
find "$BACKUP_DIR" -name "indiscreener_*.dump" -mtime "+${BACKUP_RETENTION_DAYS}" -print -delete
find "$BACKUP_DIR" -name "indiscreener_*.manifest.json" -mtime "+${BACKUP_RETENTION_DAYS}" -print -delete

# --- Off-machine sync (Prompt 14B) --------------------------------------
# Optional, backward-compatible: unset RCLONE_REMOTE and everything above
# behaves exactly as it does under 14A (local-only, same-disk check warns
# but never blocks). Set it once a real rclone remote exists (see
# docs/BACKUP_RESTORE.md's "off-machine sync" section) and this becomes
# the difference between a real backup and one that never left the
# building. Unlike the same-disk check above, this is a HARD failure --
# a dump that "succeeded" locally but silently never made it off this
# machine defeats the entire point this mechanism exists for.
if [[ -n "${RCLONE_REMOTE:-}" ]]; then
  echo "[backup] Syncing to off-machine remote: $RCLONE_REMOTE"
  if ! command -v rclone >/dev/null 2>&1; then
    echo "[backup] FAILED: RCLONE_REMOTE is set but rclone is not installed." >&2
    exit 1
  fi
  if ! rclone copy "$DUMP_FILE" "$RCLONE_REMOTE/" || ! rclone copy "$MANIFEST_FILE" "$RCLONE_REMOTE/"; then
    echo "[backup] FAILED: off-machine sync did not complete." >&2
    echo "[backup] The local dump exists but has NOT left this machine." >&2
    exit 1
  fi
  echo "[backup] Off-machine sync complete."
fi

echo "[backup] Done: $DUMP_FILE ($(du -h "$DUMP_FILE" | cut -f1))"
