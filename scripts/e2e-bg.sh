#!/usr/bin/env bash
# Runs e2e tests on a frozen copy of a commit, next to normal work.
#
#   scripts/e2e-bg.sh [ref] [playwright args...]
#   scripts/e2e-bg.sh HEAD --grep-invert @critical     (what `npm run e2e:extra:bg` runs)
#   E2E_ENV="CALLS=1" scripts/e2e-bg.sh <ref> callsBy   (settings for on-demand specs)
#
# The copy is a git worktree in ../dinoworld-e2e with its own dev server on port 5175
# (compose project "dinoworld-e2e"), so editing src/ here does not reload the pages
# under test. The tests get E2E_CPUS cores (10 of 16 by default). The report goes to notes/e2e/.
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
REF="${1:-HEAD}"
shift || true
ARGS=("$@")
[ ${#ARGS[@]} -eq 0 ] && ARGS=(--grep-invert @critical)

COPY="$(dirname "$REPO")/dinoworld-e2e"
PROJECT=dinoworld-e2e
SHA="$(git -C "$REPO" rev-parse --short "$REF")" || exit 1
STAMP="$(date +%Y-%m-%d_%H-%M)"
OUT="$REPO/notes/e2e"
LOG="$OUT/$STAMP-$SHA.log"
mkdir -p "$OUT"

# The GPU (WSL2), when there is one and the copy knows how to use it.
GPU_FILES=()
gpu_files() {
  if [ -e /dev/dxg ] && [ -f "$COPY/docker-compose.gpu.yml" ]; then
    GPU_FILES=(-f "$COPY/docker-compose.gpu.yml")
  fi
}

compose() {
  docker compose -p "$PROJECT" --project-directory "$COPY" \
    -f "$COPY/docker-compose.yml" "${GPU_FILES[@]}" -f "$REPO/scripts/e2e-bg.compose.yml" "$@"
}

cleanup() {
  compose --profile e2e down -v --remove-orphans >/dev/null 2>&1
  git -C "$REPO" worktree remove --force "$COPY" >/dev/null 2>&1
  git -C "$REPO" worktree prune
}

# A copy left over from a run that was stopped.
if [ -e "$COPY" ]; then cleanup; fi
git -C "$REPO" worktree add --detach "$COPY" "$REF" >/dev/null || exit 1
trap cleanup EXIT
gpu_files

{
  echo "# e2e on $SHA ($(git -C "$REPO" log -1 --format=%s "$REF"))"
  echo "started $(date '+%F %T'), args: ${ARGS[*]}, gpu: ${GPU_FILES[*]:-no}"
} >"$LOG"

export WEB_PORT=5175
# Its own port for a site preview too (the main one keeps 4173).
export PREVIEW_PORT=4176
compose up -d --build web >>"$LOG" 2>&1 || { echo "dev server did not start" >>"$LOG"; exit 1; }
# A fresh copy installs its packages first (scripts/deps.sh): wait for the dev server.
for _ in $(seq 1 120); do
  curl -sf -o /dev/null "http://localhost:$WEB_PORT/" && break
  sleep 5
done
curl -sf -o /dev/null "http://localhost:$WEB_PORT/" || {
  echo "dev server did not answer" >>"$LOG"
  compose logs web >>"$LOG" 2>&1
  exit 1
}
START=$(date +%s)
# Extra settings for the tests: E2E_ENV="CALLS=1 CALLS_QUALITY=high".
ENVS=()
for kv in ${E2E_ENV:-}; do ENVS+=(-e "$kv"); done
compose run --rm "${ENVS[@]}" e2e npx playwright test "${ARGS[@]}" >>"$LOG" 2>&1
CODE=$?
MIN=$(( ($(date +%s) - START) / 60 ))

# Keep what failed (traces, screenshots) before the copy goes away.
if [ $CODE -ne 0 ] && [ -d "$COPY/e2e/.results" ]; then
  cp -r "$COPY/e2e/.results" "$OUT/$STAMP-$SHA-results"
fi
echo "finished $(date '+%F %T') after $MIN min, exit code $CODE" >>"$LOG"
echo "$LOG"
exit $CODE
