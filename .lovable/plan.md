

## Checkup: Game Session Recording & Database Cost

### Current Flow (What's Working)
The `useGameSession` hook correctly inserts one row into `game_sessions` per game-over. The DB trigger `update_profile_on_session` handles points/streak/gems automatically — no extra writes needed. localStorage caches recent games for "Continue Playing" — good.

### Issues Found

**1. Dead Edge Function: `sync-score`**
The `supabase/functions/sync-score/index.ts` edge function duplicates what `useGameSession` + the DB trigger already do (insert session, update profile, insert collectibles). It is never called from the client. It should be deleted to avoid confusion.

**2. `games_played_count` on `home_pets` is never kept in sync**
The `home_pets.games_played_count` column is only written once — during the dormant→awake transition in `checkAwakening()`. After that it becomes stale. This column is essentially unused post-awakening and adds no value. No action needed unless we want accurate counts later.

**3. `checkAwakening()` makes 2 DB reads every time `/home-pet` loads (for dormant pets)**
It queries `game_sessions` count + last 3 sessions. This is acceptable since it only runs while the pet is dormant (a temporary state). Once awake, these reads stop.

**4. `GameOverScreen` fires an extra DB read for personal best**
In `GameOverScreen.tsx` line 299-309, every game-over fetches the user's personal best score with a separate query. This is a read on every single game-over. It could be cached via React Query with a reasonable staleTime, but it's a minor cost.

**5. Leaderboard query in `GamePage` is expensive (up to 4 DB calls)**
Lines 331-399: fetches top 10 scores, then profiles, then if user not in top 10, fetches user's best score + count of users above them + user profile. That's up to 4-5 sequential DB reads per leaderboard load. However, this is wrapped in React Query with default caching, so it only fires once per page visit (and is invalidated after game-over).

### Recommended Changes

| # | Change | Impact |
|---|--------|--------|
| 1 | **Delete `supabase/functions/sync-score/index.ts`** | Remove dead code, prevent accidental double-writes |
| 2 | **Wrap `GameOverScreen` personal-best fetch in React Query** with `staleTime: 60s` | Prevent redundant reads on rapid replays |

These are the only actionable items. The core session-saving flow (1 insert → trigger updates profile) is correct and minimal.

