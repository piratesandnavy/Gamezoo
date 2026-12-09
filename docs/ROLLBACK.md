# Rollback

The original Lovable project and its Supabase database stay untouched until the new
stack has run cleanly for at least 14 days. Every step below is reversible.

## Before DNS cutover

Nothing user-facing has changed. To abandon the migration, delete the server and leave everything else as is.

## After DNS cutover: back to Lovable (minutes)

1. DNS: restore the saved records for `www`, `@` and `api` (see DEPLOYMENT.md §4; TTL 300 means about 5 minutes).
2. Lovable → Publish (domain `www.gamezoo.app` is still attached there).
3. Data written on the new stack since cutover is **not** in Supabase. Export the affected collections from PocketBase (dashboard → collection → export) if it needs re-entering.

## Frontend only (bad build)

- GitHub → Actions → "Deploy site" → re-run the last good run. Or revert the commit on `main`; the deploy runs automatically.

## Backend only (bad deploy)

```bash
cd /opt/gamezoo && git log --oneline -5          # find the last good commit
git reset --hard <good-commit> && cd backend && docker compose up -d --build
```

If a migration changed data, restore the pre-deploy copy first (BACKUP.md).

## Lovable ↔ GitHub sync

`main` is two-way synced with Lovable. Merging the migration branch into `main` puts the PocketBase client code into Lovable's editor too. To return Lovable to its previous state, revert that merge commit on `main`.
