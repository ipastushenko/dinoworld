#!/bin/sh
# Installs the packages into ./node_modules (in the project folder, so the editor on the host
# sees their types) when package-lock.json changed since the last install. Runs inside the
# web container when it starts (Dockerfile.dev).
set -e
cd "$(dirname "$0")/.."
want=$(sha1sum package-lock.json | cut -d' ' -f1)
have=$(cat node_modules/.lock-sha 2>/dev/null || true)
if [ "$want" != "$have" ]; then
  echo "Installing packages: package-lock.json changed since the last install..."
  npm ci --no-audit --no-fund
  echo "$want" >node_modules/.lock-sha
fi
