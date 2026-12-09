# GameZoo — Lovable → GitHub + PocketBase Migration

Status log and audit for moving GameZoo off Lovable Cloud (Supabase) onto
GitHub-hosted frontend + self-hosted PocketBase.

**Last updated:** 2026-12-09
**Migration branch:** `migration/lovable-to-github`
**Production branch:** `main` (two-way synced with Lovable; do not push migration work here until cutover)

---

## Phase status

| Phase | Status | Notes |
|---|---|---|
| 1. Audit & backup | ✅ Audit done · ⏳ DB export at cutover | Live data confirmed (55 users) |
| 2. Source to GitHub | ✅ Done | Lovable GitHub sync → `piratesandnavy/Gamezoo` `main`, 3,621 commits, 499 files |
| 3. Preserve design | ⏳ Not started | Needs build environment |
| 4. PocketBase backend | 🟡 In progress | Schema, access rules, guards, triggers done and tested (41/41); RPC functions + edge functions next |
| 5. Hosting / infra | 🟡 Config ready · 🔒 server blocked | Docker/Caddy/backup config in `backend/`; needs a VM |
| 6. Remove Lovable/Supabase | ⏳ After Phase 4 | |
| 7. Repo config | 🟡 Partial | Migration branch pushed |
| 8. Frontend deploy | ⏳ | GitHub Pages viable (static Vite SPA) |
| 9. DNS | 🔒 Blocked | Needs registrar access + cutover approval |
| 10–15 | ⏳ | |

---

## 1. Ownership and access

- Lovable project owner: **Mostafa Purmehdi**, workspace **Nex3.Lovable** (created 2026-03-11). Owner approval for code + user-data migration confirmed by Siddharth on 2026-12-09.
- GitHub: `piratesandnavy/Gamezoo` is **public**. Lovable is connected to it on `main` with two-way sync.
- Version decision: migrate the version current as of **2026-12-09** (includes today's security hardening commits).

## 2. Existing stack

| Layer | Current | Notes |
|---|---|---|
| Frontend | Vite + React 18 + TypeScript + Tailwind + shadcn/ui | Static SPA, `react-router-dom` v6, PWA via `vite-plugin-pwa` |
| Backend | Lovable Cloud (Supabase project `fwuwiztsebzejfimeueh`) | Postgres + RLS + RPC functions + Edge Functions |
| Auth | Supabase Auth + `@lovable.dev/cloud-auth-js` | Email/password, Google, Apple |
| Storage | Supabase Storage bucket `avatars` | |
| Realtime | Supabase channels | `DuelChat.tsx`, `PushTheRockGame.tsx` |
| Payments | Stripe (self-managed) | `create-gem-payment`, `stripe-gem-webhook`; $0 revenue, 0 subscriptions to date |
| Push | Web Push (VAPID) | `send-daily-reminder` edge function |
| AI | Lovable AI gateway (`LOVABLE_API_KEY`) | `generate-quiz`, `spark-idea`, `generate-game`, `challenge-og-image` |
| Email | Lovable Emails | Verification + password reset |

## 3. Inventory

- **Routes (14):** `/`, `/login`, `/reset-password`, `/profile`, `/subscribe`, `/vip-club`, `/payment-success`, `/game/:gameId`, `/challenge/:challengeId`, `/challenge/:username/:gameSlug`, `/invite/:username`, `/admin`, `/admin/bugs`, `*`
- **Games:** ~75 game components in `src/components/games/` (Tetris, Pac-Man, Chess, Solitaire, Flap Dash, Zoo Keeper Reborn, etc.)
- **Supabase usage in frontend:** 76 files, ~396 references
- **Tables (33):** avatar_quest_claims, bug_reports, challenge_attempts, challenges, collectibles, community_games, daily_gift_claims, duel_messages, exhibit_tips, featured_games, game_achievements, game_ratings, game_sessions, game_state, game_suggestions, gem_store_items, hatch_trials, hidden_games, home_pets, nsfw_games, profiles, push_log, push_subscriptions, referral_milestone_claims, referrals, score_genre_lookup, tesla_retention_stats (view), user_active_cosmetics, user_purchases, user_roles, welcome_gift_log, zoo_postcards, zoo_residents
- **Server-side RPC functions called by the app (45):** includes the game economy (gems, purchases, hatch trials, collectibles), duels/challenges, leaderboards and admin metrics. These enforce anti-tamper rules and **must be reimplemented server-side** in PocketBase JS hooks — they cannot move to the client.
- **RLS policies:** 80 → to be translated into PocketBase collection API rules
- **Edge functions (8):** challenge-og-image, challenge-share, create-gem-payment, generate-game, generate-quiz, send-daily-reminder, spark-idea, stripe-gem-webhook
- **Lovable build/runtime deps:** `@lovable.dev/cloud-auth-js`, `lovable-tagger`, `@lovable.dev/vite-plugin-dev-server-bridge`, `@lovable.dev/vite-plugin-hmr-gate`

## 4. Security review of the public repo

- Full history (3,621 commits) scanned for Stripe, GitHub, Google, AWS keys, private keys, service-role keys and VAPID private keys: **none found**. Edge functions read secrets from server environment only.
- `.env` is committed and contains only `VITE_SUPABASE_URL`, `VITE_SUPABASE_PROJECT_ID` and the **anon** publishable key (verified JWT role = `anon`). This key is public by design and ships in the browser bundle. It becomes obsolete after cutover.
- Hardcoded addresses: `nex3info@gmail.com` (contact), `purmehdi@gmail.com` (VAPID contact in `send-daily-reminder`). Confirm the owner is fine with the latter being public.
- Lovable secrets present (values not viewed): `VAPID_PRIVATE_KEY`, `VAPID_PUBLIC_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` (Lovable-managed), `LOVABLE_API_KEY` (Lovable-managed). Stripe and VAPID keys must be re-provisioned on the PocketBase server. The Lovable-managed Stripe key may need to be replaced with a key from the Stripe dashboard directly.

## 5. Data

- Live row counts (read-only SQL, 2026-12-09): **55 auth users, 52 profiles, 1,147 game sessions, 35 home pets, 57 collectibles, 40 collectible_catalog rows, 3 stored files**. The Database overview cards showed stale zero counts; the SQL editor is authoritative.
- Export will happen at cutover (final sync) so no data is lost between export and switch-over. Exports contain personal data and must never be committed to this repo.
- Passwords and sessions cannot be transferred to PocketBase. Plan: import users with their original IDs and emails, mark verified, and send a password-reset email to email/password users. Google/Apple users re-link on first OAuth sign-in by email.

## 6. Migration scope assessment

This is not a configuration-only move. Replacing Supabase requires:

1. 33 PocketBase collections + 80 access rules (from RLS)
2. 45 Postgres functions rewritten as PocketBase JS hooks/custom routes (economy, duels, leaderboards, admin)
3. 8 edge functions rewritten as PocketBase routes (Stripe, push, AI, OG images)
4. ~396 frontend call sites ported from `supabase-js` to the PocketBase SDK, including auth and realtime

Expect several working sessions plus full regression testing of all games before cutover.

## 7. Blockers / required manual actions

| # | Blocker | Who | What's needed |
|---|---|---|---|
| 1 | Push access for automated work | Siddharth | Branch pushed via browser; for large code changes, add Claude's GitHub account as collaborator or connect `piratesandnavy` to Claude |
| 2 | Package installs disabled in Claude's workspace | Siddharth | Enable package installs in Claude network settings, then start a new chat (needed to build/test) |
| 3 | Live database export | — | Confirmed live data; export via Lovable SQL editor / CSV at cutover |
| 4 | Backend host | Siddharth/owner | Oracle Cloud Always Free account (or other VM); approval before provisioning |
| 5 | OAuth credentials | Owner | Google OAuth client ID/secret; Apple Services ID, Team ID, Key ID, .p8 key |
| 6 | SMTP | Owner | Free SMTP provider for verification/reset emails (e.g. Brevo free tier) |
| 7 | AI replacement | Owner | Deferred — decide later (Gemini API free tier or disable) |
| 8 | DNS | Owner | Registrar/DNS access for `gamezoo.app`; production cutover approval |

## 7a. Phase 4 progress (2026-12-09)

Built from the **live** database catalog (read-only queries in Lovable's SQL editor), not the repo's older migration files.

| Deliverable | File | Status |
|---|---|---|
| 33 collections, 15 relations, 29 indexes, CHECK constraints | `backend/pb_migrations/1765310000_initial_schema.js` (generated) | ✅ applies cleanly on PocketBase v0.40.6 |
| 74 RLS policies → API rules | generator `rules(...)` | ✅ |
| Column defaults (31 tables) | `backend/pb_hooks/defaults.pb.js` | ✅ |
| Guard triggers (profile economy, duels, cards, pets, community games, cosmetics) | `backend/pb_hooks/guards.pb.js` | ✅ |
| Signup → profile, session → points/streak/capped gems, admin role sync | `backend/pb_hooks/triggers.pb.js` | ✅ |
| Backups, rate limits, proxy, logs | `backend/pb_migrations/1765310001_settings.js` | ✅ |
| Docker + Caddy (HTTPS, dashboard blocked publicly, CORS restricted) | `backend/Dockerfile`, `docker-compose.yml`, `Caddyfile` | ✅ written · not yet deployed |
| Off-server backup copy | `backend/scripts/backup.sh` | ✅ written · not yet deployed |
| 45 RPC functions → custom routes | `backend/pb_hooks/rpc_*.pb.js` | ⏳ next |
| 8 edge functions → routes (Stripe, push, AI, OG image) | | ⏳ |
| Frontend: supabase-js → PocketBase SDK (~396 call sites) | `src/` | ⏳ needs package installs |

**Test evidence:** `backend/tests/e2e_rules.py` was run against a fresh PocketBase v0.40.6 instance: **41/41 checks passed**. Covered: signup defaults; gem/plan tamper blocks; per-user visibility; scoring and the 100-gems-per-game cap; card and pet rarity guards; cosmetics ownership; duel score posting and locking; duel chat access; admin role; UUID preservation; field validation. Data persisted across a server restart.

**Known weakness carried over unchanged:** players can still write bonus points, pet progress and duel rating from the browser (Lovable flagged this on 2026-12-09). Fixing it means moving that logic server-side, which is a functional change and needs owner sign-off.

## 8. Rollback

Until cutover, production stays on Lovable unchanged. The Lovable project, its Supabase backend and the Lovable subscription must remain active until the migrated site has been verified in production.
