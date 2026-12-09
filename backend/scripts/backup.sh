#!/usr/bin/env bash
# Off-server copy of PocketBase backups. PocketBase itself creates the SQLite-consistent
# backup zips nightly (see pb_migrations/1765310001_settings.js); this script copies the
# newest ones somewhere else so losing the VM does not lose the data.
#
# Cron (on the server, as the deploy user):
#   30 10 * * * bash /opt/gamezoo/backend/scripts/backup.sh >> /var/log/gamezoo-backup.log 2>&1
#
# BACKUP_REMOTE examples (set in backend/.env):
#   rclone remote:   gdrive:gamezoo-backups      (rclone configured once, free Google Drive)
#   another host:    backup@host:/srv/gamezoo     (scp over SSH)
set -euo pipefail
cd "$(dirname "$0")/.."
source ./.env

SRC=./pb_data/backups
KEEP_LOCAL=14

latest=$(ls -1t "$SRC"/*.zip 2>/dev/null | head -1 || true)
if [[ -z "$latest" ]]; then
  echo "$(date -u +%FT%TZ) no backup zip found in $SRC" >&2
  exit 1
fi

# integrity check before shipping
unzip -tq "$latest" >/dev/null

if [[ -n "${BACKUP_REMOTE:-}" ]]; then
  if command -v rclone >/dev/null && [[ "$BACKUP_REMOTE" == *:* && "$BACKUP_REMOTE" != *@* ]]; then
    rclone copy "$latest" "$BACKUP_REMOTE" --immutable
  else
    scp -q "$latest" "$BACKUP_REMOTE/"
  fi
  echo "$(date -u +%FT%TZ) shipped $(basename "$latest") to $BACKUP_REMOTE"
else
  echo "$(date -u +%FT%TZ) BACKUP_REMOTE not set; local copy only: $(basename "$latest")"
fi

# local retention (PocketBase also prunes to cronMaxKeep)
ls -1t "$SRC"/*.zip | tail -n +$((KEEP_LOCAL + 1)) | xargs -r rm -f
