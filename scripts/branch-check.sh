#!/usr/bin/env bash
# The check of a finished branch, in one command (runs on the host):
#   1. scripts/check-fast.sh in the web container (prettier, eslint, tsc, unit tests); stops if red;
#   2. side by side: the critical e2e on a frozen copy of HEAD with its own dev server
#      (scripts/e2e-bg.sh, port 5175, the GPU) and the robot playthrough in the web container
#      (the CPU), so neither waits for the other and the shared dev server stays free;
#   3. a short summary with the time of each part: notes/checks/<date>-<sha>.md.
#
#   scripts/branch-check.sh             2 robot worlds (7919,42), critical e2e
#   scripts/branch-check.sh --robot10   all 10 worlds (end of a plan, land or rules changed)
#   scripts/branch-check.sh --no-robot  no robot
#   scripts/branch-check.sh --full      the whole e2e suite instead of the critical one
#   PLAYTHROUGH_SEEDS=1,2 scripts/branch-check.sh   other worlds
#
# The e2e test the last commit: commit first. Exit code 0 only when every part is green.
set -uo pipefail

REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO" || exit 1
SEEDS="${PLAYTHROUGH_SEEDS:-7919,42}"
E2E_ARGS=(--grep @critical)
ROBOT=1
for a in "$@"; do
  case "$a" in
    --robot10) SEEDS=7919,101,2024,1,42,333,777,1234,5555,9001 ;;
    --no-robot) ROBOT=0 ;;
    --full) E2E_ARGS=() ;;
    *) echo "unknown flag: $a"; exit 2 ;;
  esac
done

SHA="$(git rev-parse --short HEAD)"
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
OUT="$REPO/notes/checks"
mkdir -p "$OUT"
SUMMARY="$OUT/$(date +%Y-%m-%d_%H-%M)-$SHA.md"
if ! git diff --quiet HEAD -- src tests e2e; then
  echo "note: src/tests/e2e have changes that are not committed; the e2e test $SHA"
fi

secs() { date +%s; }
fmt() { printf '%d:%02d' $(($1 / 60)) $(($1 % 60)); }

# 1. Fast checks.
t0=$(secs)
docker compose exec -T web sh scripts/check-fast.sh
CHECK=$?
t_check=$(($(secs) - t0))
if [ $CHECK -ne 0 ]; then
  {
    echo "# Checks of $BRANCH ($SHA)"
    echo
    echo "- check-fast: ❌ after $(fmt $t_check); nothing else ran"
  } >"$SUMMARY"
  echo "check-fast is red: stopped ($SUMMARY)"
  exit 1
fi

# 2. e2e and robot side by side.
tmp="$(mktemp -d)"
t1=$(secs)
if [ ${#E2E_ARGS[@]} -eq 0 ]; then
  # e2e-bg.sh treats "no args" as "not critical"; an always-true grep means "everything".
  E2E_ARGS=(--grep .)
fi
("$REPO/scripts/e2e-bg.sh" HEAD "${E2E_ARGS[@]}" >"$tmp/e2e.out" 2>&1; echo $? >"$tmp/e2e.code"; echo $(($(secs) - t1)) >"$tmp/e2e.time") &
E2E_PID=$!
ROBOT_CODE=0
t_robot=0
if [ $ROBOT -eq 1 ]; then
  t2=$(secs)
  docker compose exec -T -e PLAYTHROUGH=1 -e PLAYTHROUGH_SEEDS="$SEEDS" web npm run playthrough >"$tmp/robot.out" 2>&1
  ROBOT_CODE=$?
  t_robot=$(($(secs) - t2))
fi
wait $E2E_PID
E2E_CODE=$(cat "$tmp/e2e.code")
t_e2e=$(cat "$tmp/e2e.time")
LOG="$(tail -1 "$tmp/e2e.out")"
E2E_LINE="$(grep -E '^\s+[0-9]+ (passed|failed|skipped|flaky)' "$LOG" 2>/dev/null | sed 's/^ *//' | paste -sd ',' -)"

ok() { [ "$1" -eq 0 ] && echo "✅" || echo "❌"; }
{
  echo "# Checks of $BRANCH ($SHA)"
  echo
  echo "- check-fast: ✅ $(fmt $t_check)"
  echo "- e2e (${E2E_ARGS[*]}): $(ok "$E2E_CODE") $(fmt "$t_e2e") — ${E2E_LINE:-no result} — log $LOG"
  if [ $ROBOT -eq 1 ]; then
    echo "- robot ($SEEDS): $(ok $ROBOT_CODE) $(fmt $t_robot)"
    grep -E '^## World' notes/playthrough/robot.md | sed 's/^## /  - /'
  else
    echo "- robot: not run"
  fi
  echo "- wall time: $(fmt $(($(secs) - t0)))"
} >"$SUMMARY"
rm -rf "$tmp"
cat "$SUMMARY"
[ "$E2E_CODE" -eq 0 ] && [ $ROBOT_CODE -eq 0 ]
