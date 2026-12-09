# Backups and recovery

## What is backed up

| Layer | How | When | Kept |
|---|---|---|---|
| Full PocketBase snapshot (database + uploaded files) | PocketBase built-in backup (SQLite-consistent zip) → `backend/pb_data/backups/` | daily 10:00 UTC | 14 |
| Off-server copy | `backend/scripts/backup.sh` copies the newest zip to `BACKUP_REMOTE` (rclone to free Google Drive, or scp to another host) | daily 10:30 UTC (cron) | per remote |
| Pre-deploy database copy | `backend/scripts/predeploy_backup.sh` (SQLite online backup) | before every backend deploy | 10 |

Backups contain personal data. Store them only in private locations, never in Git.

Optional: PocketBase dashboard → Settings → Backups → S3 storage (Cloudflare R2 or Backblaze B2 free tiers) uploads the daily zip directly off-site.

## Restore (full snapshot)

```bash
cd /opt/gamezoo/backend
docker compose stop pocketbase
mv pb_data pb_data.broken.$(date +%s)
mkdir pb_data && unzip /path/to/pb_backup_YYYYMMDD.zip -d pb_data
docker compose up -d pocketbase && curl -s http://127.0.0.1:8090/api/health
```

Or use dashboard → Settings → Backups → **Restore** (it restarts the app).

## Restore (pre-deploy copy)

```bash
docker compose stop pocketbase
gunzip -c pb_data/backups/predeploy-<time>.db.gz > pb_data/data.db
docker compose up -d pocketbase
```

## Restore test

Do this before go-live and then quarterly. Restore the latest zip into a separate folder with a second PocketBase on another port, then compare record counts:

```bash
mkdir /tmp/restore && unzip pb_data/backups/<latest>.zip -d /tmp/restore
docker run --rm -v /tmp/restore:/pb/pb_data -p 127.0.0.1:8091:8090 gamezoo-pocketbase   # or the built image name
curl -s "http://127.0.0.1:8091/api/health"
```

Status: the restore procedure is documented. It hasn't been run yet because no production server exists.
