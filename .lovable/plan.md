

# Session Persistence Strategy — Stop Forcing Re-Login

## The Problem

Users (especially Google OAuth) are repeatedly forced to log in. Root causes:

1. **Service worker cache eviction**: The PWA service worker may serve stale pages or evict `localStorage` tokens during cache updates, killing the session.
2. **No `devOptions: { enabled: false }`**: The service worker registers even in dev/preview, potentially interfering with OAuth redirects.
3. **Token refresh failures are silent**: If `autoRefreshToken` fails (e.g. network blip, SW interference), the user is silently logged out with no recovery attempt.
4. **No guest/anonymous play**: Every game page currently works without auth, but profile, challenges, admin all hard-redirect to `/login`. Users who just want to *play* get funneled into auth flows unnecessarily.
5. **`getSession()` race with `onAuthStateChange`**: The current code calls both, and if `getSession()` resolves first with no session (before the token refresh completes), `loading` goes false and the user sees logged-out state momentarily.

## Proposed Strategies (Ranked by Impact)

### Strategy 1: Fix the Auth Listener Race Condition
**File**: `src/lib/auth-context.tsx`

- Remove the separate `getSession()` call. Let `onAuthStateChange` be the single source of truth — it fires `INITIAL_SESSION` on mount, which already covers the initial load.
- This prevents the race where `getSession()` returns null before a token refresh completes.

### Strategy 2: Add Session Recovery on Failure
**File**: `src/lib/auth-context.tsx`

- When `onAuthStateChange` fires with no session, don't immediately clear the user. Instead, attempt one `getSession()` retry after a short delay (e.g. 1s) to recover from transient network failures.
- Only clear user state if the retry also returns no session.

### Strategy 3: Harden PWA Service Worker Config
**File**: `vite.config.ts`

- Add `devOptions: { enabled: false }` to prevent SW in dev/preview.
- Add `runtimeCaching` rule to **never cache** Supabase auth endpoints (`*/auth/v1/*`), so token refresh calls always hit the network.
- This prevents the SW from serving stale/cached auth responses.

### Strategy 4: Cache User Profile Locally for Instant Load
**File**: `src/lib/auth-context.tsx`

- On successful profile fetch, save the profile to `localStorage` (`gamezoo_cached_profile`).
- On mount, immediately hydrate from the cache so the user sees their logged-in state instantly, while the real session check runs in the background.
- If the background check fails (expired session), then clear cache and redirect.
- This eliminates the "flash of logged-out state" that makes users think they're not logged in.

### Strategy 5: Reduce Auth Gates — Let Users Play Without Login
**Files**: `src/pages/GamePage.tsx`, `src/components/games/GameOverScreen.tsx`

- Games already work without auth. But the game-over screen's score-saving and challenge features silently fail.
- Instead of blocking: show a subtle "Sign in to save your score" prompt on the game-over screen for unauthenticated users, rather than requiring login upfront.
- This means users who installed the PWA can just play — auth is optional and additive.

### Strategy 6: Extend Token Lifetime via Auth Settings
**Backend config**

- Use the `cloud--configure_auth` tool to increase the JWT expiry and refresh token lifetime. Default Supabase JWT expiry is 1 hour. Extending to 7 days (or longer) means fewer refresh cycles and fewer chances for silent logout.
- Refresh token reuse interval can also be extended.

## Implementation Summary

| # | What | Effort | Impact |
|---|------|--------|--------|
| 1 | Fix auth listener race | Small | High — eliminates false logouts |
| 2 | Retry session on failure | Small | High — recovers from network blips |
| 3 | Harden SW caching | Small | High — stops SW from killing auth |
| 4 | Cache profile in localStorage | Medium | Medium — instant perceived login |
| 5 | Remove auth gates for games | Medium | High — reduces login friction |
| 6 | Extend token lifetime | Small | Medium — fewer refresh failures |

## Recommended Order
Implement 1 → 3 → 2 → 4 → 6 → 5. The first three alone should eliminate the majority of complaints.

