#!/usr/bin/env bash
# The speed bench in the background (runs on the host), next to editing code:
#   builds the site version of the current files into /tmp/prod-bg in the web container, serves
#   it on its own port 4177 (4173 stays free for manual runs) and measures each machine/level one
#   after another. The report goes to notes/bench/ as usual, the log to
#   notes/bench/<date>-<tag>.log.
#
#   scripts/bench-bg.sh <tag> [machine:quality ...]    default: gpu:ultra i3:high i3:low
#   BENCH=quick scripts/bench-bg.sh <tag>               a shorter run (also diag, parts)
#
# It refuses to start while e2e or the robot run: they share the CPU and the GPU and would
# spoil the numbers. Don't start them while it runs either.
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO" || exit 1
TAG="${1:?a tag for the file names, e.g. v13-before}"
shift
SETS=("$@")
[ ${#SETS[@]} -eq 0 ] && SETS=(gpu:ultra i3:high i3:low)

busy="$(docker ps --format '{{.Names}}' | grep -E 'e2e' || true)"
if [ -n "$busy" ]; then
  echo "e2e are running ($busy): the bench would be wrong, not started"
  exit 1
fi
if docker compose exec -T web sh -c 'pgrep -f playthroughSi[m] >/dev/null'; then
  echo "the robot is running: the bench would be wrong, not started"
  exit 1
fi

mkdir -p notes/bench
LOG="notes/bench/$(date +%Y-%m-%d_%H-%M)-$TAG.log"
(
  echo "# bench $TAG on $(git rev-parse --short HEAD) (+ uncommitted changes), ${SETS[*]}"
  start=$(date +%s)
  docker compose exec -T web sh -c 'VITE_DEBUG_API=1 npx vite build --emptyOutDir --outDir /tmp/prod-bg >/dev/null 2>&1' ||
    { echo "build failed"; exit 1; }
  # Its own preview on its own port, started fresh so it serves this build.
  docker compose exec -T web sh -c "pkill -f 'por[t] 4177' || true"
  docker compose exec -d web sh -c 'npx vite preview --outDir /tmp/prod-bg --host --port 4177 --strictPort --bypass-lock'
  for _ in $(seq 1 30); do
    docker compose exec -T web node -e "fetch('http://localhost:4177/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" && break
    sleep 1
  done
  for s in "${SETS[@]}"; do
    m="${s%%:*}"
    q="${s##*:}"
    echo "## $m $q"
    docker compose run --rm -e BENCH="${BENCH:-1}" -e BENCH_MACHINE="$m" -e BENCH_QUALITY="$q" \
      -e BENCH_TAG="$TAG" -e E2E_BASE_URL=http://web:4177 e2e npx playwright test bench 2>&1 |
      grep -vE '^\s*$' | tail -15
  done
  docker compose exec -T web sh -c "pkill -f 'por[t] 4177' || true"
  echo "finished after $(( ($(date +%s) - start) / 60 )) min"
) </dev/null >"$LOG" 2>&1 &
echo "bench started in the background: $LOG"
