#!/usr/bin/env bash
# Consistent pre-deploy backup: SQLite online backup of the live database
# (safe while PocketBase is running) into backend/pb_data/backups/predeploy-<time>.db
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p pb_data/backups
ts=$(date -u +%Y%m%dT%H%M%SZ)
docker compose exec -T pocketbase sh -c \
  "sqlite3 /pb/pb_data/data.db \".backup '/pb/pb_data/backups/predeploy-$ts.db'\""
gzip -f "pb_data/backups/predeploy-$ts.db"
# keep the last 10 pre-deploy backups
ls -1t pb_data/backups/predeploy-*.db.gz | tail -n +11 | xargs -r rm -f
echo "backup: pb_data/backups/predeploy-$ts.db.gz"
