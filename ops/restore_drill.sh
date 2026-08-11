#!/usr/bin/env bash
#
# Automated restore drill for IndiScreener.
#
# This is the script that answers the only question that matters for the
# 14A kill criterion: "if we had to restore from backup right now, would
# it actually work?" Taking a backup proves pg_dump ran without erroring.
# It proves nothing about whether the file it produced can be restored —
# corruption, a schema mismatch, a truncated upload, or a dump taken
# mid-migration can all produce a file that "exists" but doesn't restore.
# The only way to know is to actually restore it, on a schedule, and fail
# loudly the moment it stops working.
#
# What this does:
#   1. Finds the most recent dump + manifest pair in BACKUP_DIR.
#   2. Brings up a throwaway, tmpfs-backed Postgres via
#      docker-compose.restore-drill.yml — never touches the real
#      postgres_data volume.
#   3. Restores the dump into it with pg_restore.
#   4. Re-queries the same critical tables the manifest recorded and
#      diffs row counts against the manifest (NOT against the live DB —
#      see ops/backup.sh's header for why that comparison would be wrong).
#   5. Tears the scratch instance down unconditionally, in a trap, so a
#      failed drill doesn't leave an orphaned container running.
#   6. Exits non-zero on any failure — this is what a cron wrapper or
#      monitoring hook keys off of.
#
# Usage:
#   ./ops/restore_drill.sh
#
# Exit codes:
#   0  — restore succeeded and every manifest table's row count matched.
#   1  — no backup found, restore failed, or a row count mismatched.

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
DRILL_PROJECT="indiscreener-restore-drill"
COMPOSE="docker compose -f docker-compose.restore-drill.yml -p $DRILL_PROJECT"

# --- Optional: pull from the off-machine remote first (Prompt 14B) ------
# Default drill mode restores whatever's already in BACKUP_DIR, which
# only proves the local dump file is intact. BACKUP_SOURCE=remote proves
# the actual round trip this mechanism exists for -- that a dump synced
# off this machine can be pulled back down and restored -- not just that
# a local file can. Run this mode on a machine other than the one that
# took the backup, or after deleting the local copy, to prove it for real.
if [[ "${BACKUP_SOURCE:-local}" == "remote" ]]; then
  : "${RCLONE_REMOTE:?RCLONE_REMOTE must be set when BACKUP_SOURCE=remote}"
  if ! command -v rclone >/dev/null 2>&1; then
    echo "[restore-drill] FAILED: BACKUP_SOURCE=remote but rclone is not installed." >&2
    exit 1
  fi
  echo "[restore-drill] Pulling latest backup from $RCLONE_REMOTE"
  mkdir -p "$BACKUP_DIR"
  if ! rclone copy "$RCLONE_REMOTE/" "$BACKUP_DIR/" --include "indiscreener_*"; then
    echo "[restore-drill] FAILED: could not pull backup from $RCLONE_REMOTE" >&2
    exit 1
  fi
fi

# Resolve a real Python 3 interpreter -- see ops/backup.sh for why this
# can't just be a hard-coded `python3` call (Windows Store alias shim).
PYTHON_BIN=""
for candidate in python3 python; do
  if command -v "$candidate" >/dev/null 2>&1 && "$candidate" -c "" >/dev/null 2>&1; then
    PYTHON_BIN="$candidate"
    break
  fi
done
: "${PYTHON_BIN:?No usable python3/python interpreter found on PATH}"

# --- Locate the most recent backup --------------------------------------
LATEST_DUMP="$(ls -t "$BACKUP_DIR"/indiscreener_*.dump 2>/dev/null | head -1 || true)"
if [[ -z "$LATEST_DUMP" ]]; then
  echo "[restore-drill] FAILED: no backup found in $BACKUP_DIR" >&2
  echo "[restore-drill] Run ops/backup.sh at least once before drilling." >&2
  exit 1
fi
LATEST_MANIFEST="${LATEST_DUMP%.dump}.manifest.json"
if [[ ! -f "$LATEST_MANIFEST" ]]; then
  echo "[restore-drill] FAILED: found $LATEST_DUMP but no matching manifest" >&2
  echo "[restore-drill] ($LATEST_MANIFEST). A dump without a manifest can't" >&2
  echo "[restore-drill] be verified — treat this backup as unproven." >&2
  exit 1
fi

DUMP_AGE_HOURS=$(( ($(date +%s) - $(date -r "$LATEST_DUMP" +%s)) / 3600 ))
echo "[restore-drill] Drilling: $LATEST_DUMP (${DUMP_AGE_HOURS}h old)"

# --- Teardown is unconditional --------------------------------------
cleanup() {
  echo "[restore-drill] Tearing down scratch instance"
  $COMPOSE down -v --remove-orphans >/dev/null 2>&1 || true
}
trap cleanup EXIT

# --- Bring up scratch Postgres and restore -------------------------
# Retried, not a single attempt: confirmed for real that this specific
# step can fail transiently under Windows Task Scheduler even when
# Docker Desktop is otherwise healthy and an interactive run right
# before/after succeeds immediately -- Task Scheduler's process gets a
# separate session context, and its first Docker Desktop connection can
# be flaky in a way an already-warm interactive shell's never is (same
# underlying class of issue as the `docker info` timeout in
# ops/backup.sh's same-disk check, just surfacing as a real failure here
# instead of a hang, since `--wait` has its own internal timeout).
echo "[restore-drill] Starting scratch Postgres"
COMPOSE_UP_ATTEMPTS=3
for attempt in $(seq 1 "$COMPOSE_UP_ATTEMPTS"); do
  if $COMPOSE up -d --wait; then
    break
  fi
  if [[ "$attempt" -eq "$COMPOSE_UP_ATTEMPTS" ]]; then
    echo "[restore-drill] FAILED: scratch Postgres did not come up healthy after $COMPOSE_UP_ATTEMPTS attempts" >&2
    exit 1
  fi
  echo "[restore-drill] Attempt $attempt/$COMPOSE_UP_ATTEMPTS failed to bring up scratch Postgres, retrying in 5s..." >&2
  $COMPOSE down -v --remove-orphans >/dev/null 2>&1 || true
  sleep 5
done

echo "[restore-drill] Restoring $LATEST_DUMP"
if ! $COMPOSE exec -T postgres pg_restore \
    -U "$POSTGRES_USER" \
    -d "$POSTGRES_DB" \
    --no-owner --no-privileges \
    < "$LATEST_DUMP"; then
  echo "[restore-drill] FAILED: pg_restore reported an error" >&2
  exit 1
fi

# --- Compare row counts against the manifest ------------------------
echo "[restore-drill] Comparing restored row counts against manifest"

$COMPOSE exec -T postgres psql \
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
  " > /tmp/indiscreener_restored_counts.csv

set +e
# See ops/backup.sh for why the CSV is a file-path argument, not stdin:
# `python3 -` reads the script itself from the heredoc via fd 0, which
# silently overrides an earlier `< file` redirect on the same fd.
"$PYTHON_BIN" - "$LATEST_MANIFEST" /tmp/indiscreener_restored_counts.csv <<'PYEOF'
import json
import sys

manifest_path, csv_path = sys.argv[1:3]
with open(manifest_path) as f:
    manifest = json.load(f)
expected = manifest["row_counts"]

restored = {}
with open(csv_path) as f:
    for line in f:
        line = line.strip()
        if not line:
            continue
        table, count = line.split(",")
        restored[table] = int(count)

print(f"[restore-drill] Backup taken: {manifest['timestamp_utc']}")
print(f"[restore-drill] {'table':<32} {'expected':>10} {'restored':>10}  status")
print(f"[restore-drill] {'-'*32} {'-'*10} {'-'*10}  {'-'*6}")

mismatches = []
for table, expected_count in expected.items():
    restored_count = restored.get(table)
    if restored_count is None:
        status = "MISSING"
        mismatches.append(table)
    elif restored_count != expected_count:
        status = "MISMATCH"
        mismatches.append(table)
    else:
        status = "ok"
    print(f"[restore-drill] {table:<32} {expected_count:>10} {str(restored_count):>10}  {status}")

if mismatches:
    print(f"[restore-drill] FAILED: {len(mismatches)} table(s) did not match: {', '.join(mismatches)}")
    sys.exit(1)

print("[restore-drill] PASSED: every manifest table's row count matched after restore.")
sys.exit(0)
PYEOF
RESULT=$?
set -e
rm -f /tmp/indiscreener_restored_counts.csv
exit $RESULT
