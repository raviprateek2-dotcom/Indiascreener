#!/usr/bin/env bash
#
# Runs ON THE VPS (invoked over SSH by .github/workflows/ci.yml's
# deploy-staging job, or deploy-production.yml, or by hand). Pulls the
# named image tag and brings the named environment's stack up.
#
# Deliberately boring: update IMAGE_TAG, pull, up, poll health, log.
# No cleverness, no auto-rollback on failure -- a failed deploy exits
# non-zero and prints logs; a human decides what to do next (matching
# this repo's existing preference for explicit, human-triggered actions
# over automated recovery magic, e.g. ops/backup.sh's same-disk check
# warning rather than silently relocating the backup).
#
# Usage (run from inside /opt/indiscreener/<env>/, which is why this
# script never itself `cd`s anywhere other than its own directory):
#   ./ops/deploy_remote.sh <staging|prod> <image_tag>
#
# Exit codes:
#   0 — deployed and the post-deploy health check passed.
#   1 — bad usage, missing .env, or the health check never passed.

set -euo pipefail

ENVIRONMENT_NAME="${1:?Usage: deploy_remote.sh <staging|prod> <image_tag>}"
IMAGE_TAG_ARG="${2:?Usage: deploy_remote.sh <staging|prod> <image_tag>}"

case "$ENVIRONMENT_NAME" in
  staging) COMPOSE_FILE="docker-compose.staging.yml" ;;
  prod)    COMPOSE_FILE="docker-compose.prod.yml" ;;
  *)
    echo "[deploy] FAILED: unknown environment '$ENVIRONMENT_NAME' (expected staging or prod)" >&2
    exit 1
    ;;
esac

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$REPO_ROOT"

if [[ ! -f .env ]]; then
  echo "[deploy] FAILED: no .env in $REPO_ROOT -- see .env.${ENVIRONMENT_NAME}.example" >&2
  exit 1
fi

PROJECT="indiscreener-${ENVIRONMENT_NAME}"
COMPOSE="docker compose -f $COMPOSE_FILE -p $PROJECT"
LOG_FILE="$REPO_ROOT/ops/deployed_versions.log"

echo "[deploy] $ENVIRONMENT_NAME -> $IMAGE_TAG_ARG"

# Update IMAGE_TAG in .env in place -- the one line ops/deploy_remote.sh
# ever touches in that file. Every other value is set by hand once at
# setup time (see .env.prod.example / .env.staging.example).
if grep -q '^IMAGE_TAG=' .env; then
  sed -i "s|^IMAGE_TAG=.*|IMAGE_TAG=${IMAGE_TAG_ARG}|" .env
else
  echo "IMAGE_TAG=${IMAGE_TAG_ARG}" >> .env
fi

echo "[deploy] Pulling images"
$COMPOSE pull

echo "[deploy] Bringing stack up"
$COMPOSE up -d --remove-orphans

echo "[deploy] Waiting for backend health"
HEALTH_ATTEMPTS=15
for attempt in $(seq 1 "$HEALTH_ATTEMPTS"); do
  if $COMPOSE exec -T backend python -c "
import sys, urllib.request
try:
    with urllib.request.urlopen('http://localhost:8000/health', timeout=3) as r:
        sys.exit(0 if r.status == 200 else 1)
except Exception:
    sys.exit(1)
"; then
    echo "[deploy] Backend healthy after ${attempt} attempt(s)"
    echo "$(date -u +%Y-%m-%dT%H:%M:%SZ),${ENVIRONMENT_NAME},${IMAGE_TAG_ARG}" >> "$LOG_FILE"
    echo "[deploy] Done: $ENVIRONMENT_NAME is running $IMAGE_TAG_ARG"
    exit 0
  fi
  sleep 2
done

echo "[deploy] FAILED: backend never reported healthy after ${HEALTH_ATTEMPTS} attempts" >&2
echo "[deploy] Last backend logs:" >&2
$COMPOSE logs --tail=100 backend >&2 || true
echo "[deploy] Rolling back (bringing stack down)..." >&2
$COMPOSE down >&2 || true
exit 1
