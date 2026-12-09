# GameZoo security notes (PocketBase backend)

## What is enforced on the server

| Area | Enforcement | Where |
|---|---|---|
| Per-user data | API rules translated from all 74 Supabase RLS policies; owners cannot reassign owner fields | `backend/schema/generate_pb_migration.py` → migration |
| Admin rights | `users.is_admin`, kept in sync from `user_roles`; users can't set it themselves | `triggers.pb.js`, users `updateRule` |
| Economy | Gems can only go down from the client; plan/tier only via server; 50/100/500 gem caps per run/game/24h | `guards.pb.js`, `triggers.pb.js` |
| Duels | Only own score, only while open/accepted; posted scores lock; settlement only by participants | `guards.pb.js`, `lib/rpc.js` |
| Cards & pets | Cards granted only by the server; pet rarity comes from the owned card; rarity can't be edited | `guards.pb.js`, `lib/rpc.js` |
| Cosmetics | Can only equip purchased items | `guards.pb.js` |
| Uploads | Only into `<own user id>/…`; images only; 10 MB limit | `web.pb.js`, `storage_objects` collection |
| Sign-in | Email must be confirmed; OAuth via PKCE; redirects only back to allow-listed origins | `1765310003_auth_settings.js`, `lib/web.js` |
| Payments | Stripe webhook signature (HMAC-SHA256, 5-minute replay window) verified before crediting | `lib/fn.js` |
| Push | Subscriptions only to real browser push services; reminder trigger is superuser/cron only | collection pattern, `functions.pb.js` |
| AI | Signed-in users only; game builder Pro/Ultra and 3/day | `lib/fn.js` |
| Abuse | Rate limits: 10 auth/min, 120 creates/min, 600 API requests/min per IP | `1765310001_settings.js` |

**Evidence:** `backend/tests/run_all.sh` runs 183 checks against a real PocketBase (rules, server functions, edge functions, client, import, push crypto), and CI repeats them on every push.

## Infrastructure

- HTTPS everywhere (Caddy + Let's Encrypt, HSTS). PocketBase is not reachable directly; the admin dashboard returns 404 publicly and is used only over an SSH tunnel.
- CORS limited to `PB_ALLOWED_ORIGINS`.
- Containers run as a non-root user; the PocketBase binary is checksum-verified at build time; versions are pinned.
- Secrets live only in `backend/.env` on the server (`chmod 600`), and in GitHub Actions secrets for deploys. Nothing secret is in Git. The committed VAPID **public** key is public by design.
- Logs rotate (Docker json-file, 10 MB × 5); PocketBase request logs are kept 14 days.

## Known weaknesses (carried over unchanged from the Supabase app)

These existed before migration and were flagged by Lovable's own security scan on 2026-12-09. They were left as they are because fixing them changes game behaviour, which needs owner sign-off:

1. **Bonus points and pet progress are written from the browser.** That covers profile points, duel rating, pet stats and leaving the shelter without the fine. A determined player could inflate leaderboards. The fix is to move those writes into server functions.
2. **Guest practice scores and challenge-link scoreboards are self-reported** (by design for link-based duels).
3. **The Stripe webhook is not idempotent.** A redelivered event credits gems twice (same as before). Low risk: Stripe only retries failed deliveries.

## Operational rules

- Never commit `backend/.env`, `pb_data/`, backups or the Supabase dump (all listed in `.gitignore`).
- Rotate `PUSH_SHARED_SECRET`, SMTP and OAuth secrets if the server is ever compromised. Also rotate Stripe keys in the Stripe dashboard.
- Patch the VM monthly (`sudo apt update && sudo apt upgrade`). Bump `PB_VERSION` only after CI passes on the new version.
