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
echo "[restore-drill] Starting scratch Postgres"
$COMPOSE up -d --wait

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
python3 - "$LATEST_MANIFEST" < /tmp/indiscreener_restored_counts.csv <<'PYEOF'
import json
import sys

manifest_path = sys.argv[1]
with open(manifest_path) as f:
    manifest = json.load(f)
expected = manifest["row_counts"]

restored = {}
for line in sys.stdin:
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
