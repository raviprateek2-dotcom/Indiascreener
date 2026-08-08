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

# --- Same-disk check --------------------------------------------------
# "Off-machine" is the real goal (see docs/BACKUP_RESTORE.md); until
# BACKUP_DIR is a mounted cloud path, the floor is "different physical
# disk than the Docker volume". A backup that dies with the same drive
# as the data it's backing up isn't a backup, it's a second copy of the
# same single point of failure. This won't catch every case (cloud
# mounts, symlinks) but it catches the common local mistake of leaving
# BACKUP_DIR defaulted onto the same disk as the repo/Docker root.
DOCKER_ROOT="$(docker info --format '{{.DockerRootDir}}' 2>/dev/null || echo "")"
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

python3 - "$MANIFEST_FILE" "$TIMESTAMP" "$DUMP_FILE" < /tmp/indiscreener_backup_counts.csv <<'PYEOF'
import json
import os
import sys

manifest_path, timestamp, dump_file = sys.argv[1:4]
counts = {}
for line in sys.stdin:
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

echo "[backup] Done: $DUMP_FILE ($(du -h "$DUMP_FILE" | cut -f1))"
