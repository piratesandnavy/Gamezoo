# GameZoo database: Supabase → PocketBase mapping

Source of truth: live Supabase catalog read on 2026-12-09 (`backend/schema/supabase_columns_2026-12-09.txt`).
The PocketBase schema is **generated**. Edit `backend/schema/generate_pb_migration.py`, then run it:

```bash
python3 backend/schema/generate_pb_migration.py
```

## What was migrated

| Item | Supabase | PocketBase | Where |
|---|---|---|---|
| Tables | 33 | 33 collections | `pb_migrations/1765310000_initial_schema.js` |
| Foreign keys | 15 | 15 relation fields (same cascade behaviour) | generator `FKS` |
| CHECK constraints | 11 | select values, number min/max, text length/pattern | generator `SELECTS`, `NUM_BOUNDS`, `TEXT_BOUNDS` |
| UNIQUE + secondary indexes | 29 | 29 indexes | generator `INDEXES` |
| RLS policies | 74 | collection API rules | generator `rules(...)` |
| Column defaults | 31 tables | `pb_hooks/defaults.pb.js` + generated `lib/defaults.js` | |
| Guard triggers | 7 | `pb_hooks/guards.pb.js` | |
| Side-effect triggers | 3 | `pb_hooks/triggers.pb.js` | |
| `has_role()` | function | `users.is_admin` flag synced from `user_roles` | `triggers.pb.js` |
| Storage bucket `avatars` | bucket | `profiles.avatar_file` file field | |

## Type mapping

| Postgres | PocketBase |
|---|---|
| uuid (FK) | relation |
| uuid (no FK) | text (max 36), so imports never fail on orphaned ids, matching Supabase |
| text / app_role | text, or select where a CHECK lists values |
| int4 | number (onlyInt) |
| numeric | number |
| bool | bool |
| timestamptz, date | date (UTC, `2006-01-02 15:04:05.000Z`) |
| jsonb, text[], timestamptz[] | json |

## Behaviour differences to know

1. **Record ids.** Every collection (including `users`) accepts the original 36-char UUIDs, so every imported id and every link between rows is preserved. New records get PocketBase's 15-char ids. Code must not assume ids are UUIDs.
2. **NULL vs empty.** PocketBase stores unset text/date as `""`, unset numbers as `0` and unset bools as `false`. Partial indexes were rewritten accordingly (`WHERE completed_at = ''`, `WHERE challenge_slug != ''`). Frontend checks like `x === null` must become falsy checks.
3. **`required`** in PocketBase means *non-empty / non-zero / true*. Postgres NOT NULL was only mapped to `required` for text, date and relation columns without a default.
4. **Natural primary keys.** `avatar_quest_claims.user_id`, `collectible_catalog.species`, `score_genre_lookup.game_id` and `welcome_gift_log.user_id` are kept as unique-indexed fields; each row also gets a normal `id`.
5. **`game_state`** (single shared Push-the-Rock world) had an integer `id = 1`. It is now `state_key = 1` (unique).
6. **Duel score lock.** Supabase locked a score once it was non-NULL. PocketBase cannot distinguish "unset" from 0, so a score locks once it is non-zero.
7. **Dates.** `last_played_at` and `interaction_day_reset` were `date` columns and are stored as midnight UTC. Daily logic stays in UTC, as it is today (Lovable's 2026-12-09 hardening already moved limits to UTC midnight).

## Access rules

- Every collection without a Supabase policy for an action is **superuser-only** (`null` rule). Examples: inserts into `collectibles`, `challenges` and `game_state`, which only server functions perform.
- `@request.auth.is_admin = true` replaces `has_role(auth.uid(), 'admin')`.
- Update rules also stop owners from reassigning the owner field, replacing RLS `WITH CHECK`.
- Column-level protections (gems can't increase, plan can't change, only card name editable, duel scores only, etc.) are enforced in `guards.pb.js`. Superuser and server-side code bypass them, like `SECURITY DEFINER` did.

## Server functions

The 46 Postgres RPC functions (45 called by the app, plus one admin helper) are ported 1:1 to `backend/pb_hooks/lib/rpc.js`, exposed at
`POST /api/gz/rpc/<name>` with the same named arguments, result shapes and error messages. Each call
runs in one database transaction (SQLite serialises writes, giving the same isolation as `FOR UPDATE`).

## Storage

Supabase buckets `avatars` and `bug-screenshots` become the `storage_objects` collection (bucket + path +
file). Public URLs: `https://api.gamezoo.app/api/gz/storage/<bucket>/<path>` (same path layout). Uploads
must go into the uploader's own folder, as before.

## Data import (at cutover)

Run `backend/scripts/export_supabase.sql` (one JSON document) and import it with
`backend/scripts/import_supabase.py` (see DEPLOYMENT.md §2). The script keeps all ids, copies stored
files, rewrites storage URLs, rebuilds admin flags and verifies every row count. Email/password users
reset their password once; Google and Apple users simply sign in again. **Never commit the dump.**
