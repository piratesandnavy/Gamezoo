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
| 2. Source to GitHub | ✅ Done | Lovable GitHub sync → `main`; migration work on `migration/lovable-to-github` |
| 3. Preserve design | ✅ No UI changes | Only 3 frontend files changed (client wiring); visual check at staging |
| 4. PocketBase backend | ✅ Built and tested | Schema, rules, triggers, 46 server functions, 8 edge functions, push, storage, auth |
| 5. Hosting / infra | ✅ Config ready · 🔒 server not provisioned | Needs the Oracle Cloud VM (owner) |
| 6. Remove Lovable/Supabase | 🟡 Runtime done | App no longer calls Supabase/Lovable; unused npm packages removed after first CI run (lockfile) |
| 7. Repo config | ✅ | `backend/`, `docs/`, `.github/workflows/`, `.gitignore` |
| 8. Frontend deploy | ✅ Workflow ready · ⏸ off | GitHub Pages; enable with `DEPLOY_PAGES=true` at cutover |
| 9. DNS | 🔒 Owner | Exact records in DEPLOYMENT.md §4 |
| 10. CI/CD | ✅ | CI on every push; backend deploy with pre-deploy backup (off until server exists) |
| 11. Security | ✅ Reviewed | SECURITY.md; 3 pre-existing weaknesses documented |
| 12. Backup / DR | ✅ Configured · ⏳ restore test | Daily snapshots + off-server copy + pre-deploy copies |
| 13. QA | 🟡 Backend 183/183 · frontend build via CI · browser QA at staging | |
| 14. Production cutover | ⏳ | Checklist in DEPLOYMENT.md §5 |
| 15. Final report | ⏳ After cutover | |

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
| 1 | Push access for automated work | Siddharth | Optional now (files pushed via browser); simplifies future changes |
| 2 | Package installs disabled in Claude's workspace | Siddharth | Frontend build now runs in GitHub Actions CI instead |
| 3 | Live database export | — | Confirmed live data; export via Lovable SQL editor / CSV at cutover |
| 4 | Backend host | Siddharth/owner | Oracle Cloud Always Free account (or other VM); approval before provisioning |
| 5 | OAuth credentials | Owner | Google OAuth client ID/secret; Apple Services ID, Team ID, Key ID, .p8 key |
| 6 | SMTP | Owner | Free SMTP provider for verification/reset emails (e.g. Brevo free tier) |
| 7 | AI replacement | Owner | Deferred — decide later (Gemini API free tier or disable) |
| 8 | DNS | Owner | Registrar/DNS access for `gamezoo.app`; production cutover approval |

## 7a. What was built (2026-12-09)

Everything was derived from the **live** database (read-only catalog queries; all 61 live function bodies verified identical to the repo by md5).

**Backend (`backend/`)**
- 33 collections + `storage_objects`, 15 relations, 29 indexes, CHECK constraints: generated by `schema/generate_pb_migration.py`
- 74 RLS policies → API rules; 7 guard triggers + 3 side-effect triggers → `pb_hooks/`
- 46 RPC functions (45 used by the app, plus one admin helper) → `POST /api/gz/rpc/<name>`, same arguments, results and error texts (`lib/rpc.js`)
- 8 edge functions → `/api/gz/fn/<name>`: Stripe checkout and webhook, AI idea/quiz/game builder (any OpenAI-compatible provider), challenge share page and image, daily push reminder (`lib/fn.js`, `push/server.mjs`)
- Auth: email confirmation required (as before), Google/Apple OAuth redirect flow, password reset and verification emails linking to gamezoo.app
- Storage buckets `avatars` and `bug-screenshots` with the same public-URL behaviour and own-folder upload rule
- Docker Compose (PocketBase + Caddy HTTPS + push service), backups, rate limits, deploy scripts
- `scripts/export_supabase.sql` + `scripts/import_supabase.py`: one-shot data move keeping all ids

**Frontend (`src/`)**: `src/integrations/pocketbase/compat.ts` is a Supabase-compatible client backed by PocketBase, so the ~400 existing `supabase.*` call sites are unchanged. Changed files: `integrations/supabase/client.ts`, `integrations/lovable/index.ts`, and one fetch URL in `pages/Index.tsx`. No design or UI changes.

**Tests (`backend/tests/run_all.sh`, each suite on a fresh database, PocketBase v0.40.6):**

| Suite | Result |
|---|---|
| Access rules, storage, sign-in, OAuth callback | 48/48 |
| Server (RPC) functions | 64/64 |
| Edge-function replacements (Stripe signature, AI gating, share page, push) | 20/20 |
| Supabase-compatible client (queries, joins, counts, upsert, realtime, storage, auth) | 39/39 |
| Data import (synthetic dump in Postgres JSON format) | 6/6 |
| Web-push encryption (RFC 8291) and VAPID (RFC 8292) | 6/6 |

**Not yet verified:** frontend production build (runs in CI on GitHub; package installs are blocked in Claude's workspace), real browser QA of all games (needs the staging server), and real Stripe, Google, Apple, SMTP and push deliveries (need the owner's credentials).

**Decisions still open:** AI provider (AI features return "not configured" until `AI_API_KEY` is set); daily-reminder time (`REMINDER_CRON`, default 16:00 UTC: match Lovable's current schedule).

**Behaviour differences (deliberate, minimal):** password users must reset their password once after cutover; daily limits are in UTC (as Lovable already changed today); challenge share image is the plain scorecard until an AI image provider is chosen; the social-preview image (`index.html` og:image) is hosted in Supabase storage and must be copied into `public/` before Supabase is switched off.

## 8. Rollback

Until cutover, production stays on Lovable unchanged. The Lovable project, its Supabase backend and the Lovable subscription must remain active until the migrated site has been verified in production.
