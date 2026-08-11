#!/usr/bin/env bash
#
# Rolls an environment back to a previously-deployed image tag.
#
# Deliberately just a named wrapper around deploy_remote.sh, not
# separate undo logic -- a rollback IS a deploy of an older tag, and
# treating it as anything more special than that is where rollback
# mechanisms tend to accumulate their own separate bugs. Kept as its
# own script purely so "this was a rollback" is visible in shell
# history and matches its own line in deployed_versions.log, rather
# than being indistinguishable from an ordinary forward deploy.
#
# Usage:
#   ./ops/rollback.sh <staging|prod> <previous_image_tag>
#
# Find <previous_image_tag> in ops/deployed_versions.log (the second
# most recent line for that environment, assuming the most recent one
# is the broken deploy being rolled back) or in GitHub's commit history.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "[rollback] Rolling back $1 to $2"
exec "$SCRIPT_DIR/deploy_remote.sh" "$1" "$2"
