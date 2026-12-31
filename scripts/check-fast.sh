#!/bin/sh
# The whole check during work, fast: prettier writes, then eslint (with its cache), tsc and the
# unit tests run side by side. Every file is checked; eslint only re-reads files that changed.
# Run inside the web container:  docker compose exec -T web sh scripts/check-fast.sh
# Before a merge use the full `npm run check` (eslint without the cache; every baked dinosaur
# body checked whole — the quick run only checks that each file is fresh).
set -u
out=$(mktemp -d)
npx prettier --write src tests e2e >/dev/null
npx eslint --cache --cache-location node_modules/.cache/eslint src tests e2e >"$out/eslint" 2>&1 &
e=$!
npx tsc --noEmit -p . >"$out/tsc" 2>&1 &
t=$!
CHECK_FAST=1 npx vitest run >"$out/vitest" 2>&1 &
v=$!
fail=0
wait $e || fail=1
wait $t || fail=1
wait $v || fail=1
cat "$out/eslint" "$out/tsc"
grep -E 'Test Files|Tests |FAIL|Error' "$out/vitest" || tail -20 "$out/vitest"
rm -rf "$out"
if [ $fail -ne 0 ]; then echo "CHECKS FAILED"; exit 1; fi
echo "checks ok"
