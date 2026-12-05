#!/usr/bin/env bash
# sync-static.sh — copy the canonical frontend + packs into the Spring Boot
# static resources so the jar serves them. Run before `mvn package` and
# before `docker build`.
#
#   frontend/  → src/main/resources/static/
#   packs/     → src/main/resources/static/packs/
#   frontend/data/cars.json → src/main/resources/data/cars.json
set -euo pipefail
cd "$(dirname "$0")"

mkdir -p src/main/resources/static src/main/resources/data

# Frontend (rsync keeps deletions in sync; fall back to cp if rsync is absent).
if command -v rsync >/dev/null 2>&1; then
  rsync -a --delete frontend/ src/main/resources/static/
  rsync -a --delete packs/ src/main/resources/static/packs/
else
  rm -rf src/main/resources/static
  mkdir -p src/main/resources/static
  cp -r frontend/. src/main/resources/static/
  mkdir -p src/main/resources/static/packs
  cp -r packs/. src/main/resources/static/packs/
fi
cp frontend/data/cars.json src/main/resources/data/cars.json

echo "Synced:"
echo "  frontend/ -> src/main/resources/static/"
echo "  packs/    -> src/main/resources/static/packs/"
echo "  cars.json -> src/main/resources/data/cars.json"
find src/main/resources/static -type f | sort
