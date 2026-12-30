#!/usr/bin/env bash
# What the interface costs the frame (e2e/uiCost.spec.ts) on a site build, on the host:
#   scripts/ui-cost.sh <tag>
# Builds the site (port 4178, its own folder), runs the spec, report notes/graphics/ui-cost-<tag>.md.
# Like the bench: not while e2e or the robot run.
set -uo pipefail
REPO="$(cd "$(dirname "$0")/.." && pwd)"
cd "$REPO" || exit 1
TAG="${1:?a tag for the report, e.g. before}"
busy="$(docker ps --format '{{.Names}}' | grep -E 'e2e' || true)"
if [ -n "$busy" ]; then
  echo "e2e are running ($busy): the measurement would be wrong, not started"
  exit 1
fi
docker compose exec -T web sh -c 'VITE_DEBUG_API=1 npx vite build --emptyOutDir --outDir /tmp/prod-ui >/dev/null 2>&1' ||
  { echo "build failed"; exit 1; }
docker compose exec -T web sh -c "pkill -f 'por[t] 4178' || true"
docker compose exec -d web sh -c 'npx vite preview --outDir /tmp/prod-ui --host --port 4178 --strictPort --bypass-lock'
for _ in $(seq 1 30); do
  docker compose exec -T web node -e "fetch('http://localhost:4178/').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))" && break
  sleep 1
done
docker compose run --rm -e UI_COST=1 -e UI_COST_TAG="$TAG" -e E2E_BASE_URL=http://web:4178 \
  ${UI_COST_ROUNDS:+-e UI_COST_ROUNDS="$UI_COST_ROUNDS"} e2e npx playwright test uiCost 2>&1 | grep -vE '^\s*$' | tail -60
docker compose exec -T web sh -c "pkill -f 'por[t] 4178' || true"
