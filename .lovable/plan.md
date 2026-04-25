# Big Polish Pass — 8 Connected Fixes

A grouped pass of UX, math, and onboarding fixes. They share state and components so I'm batching them. The trickiest ones (welcome-gift double pet, score math drift) need real care — flagged below.

---

## 1. "Your Path" quest items become a real round-trip

**Today:** `QuestLog` rungs are `<Link>`s to `/`, `/login`, `/profile` — clicking just navigates. The user is dropped on the homepage with no breadcrumb back, no celebration when they finish, and no autopilot to the next rung. The streak rung copy *"Come back tomorrow (day 2 streak)"* reads like a wall — users assume the app is closed for the day.

**Fix:**

- Each rung becomes a **smart action** with a quest-aware return path. The QuestLog stamps `?quest=<rungId>&from=quest` on the destination URL. When the destination page sees that param, it:
  1. Renders a slim sticky "🎯 Quest Active — {rung.title}" bar at the top with a **back-to-quest** chevron.
  2. Watches for the rung's completion event (already derivable client-side: e.g. `hasFirstWin` toggling true after `saveSession`, `petNamed` after `namePet`, `socialSpark` after a daily-challenge attempt).
  3. On completion, fires confetti, shows a short "✅ {rung.title} complete · +{reward}" toast, then **auto-navigates back to `/` with `#quest**` anchor that re-opens the QuestLog scrolled to the *next* rung with a green flash.
- Implementation lives in a new `src/hooks/use-quest-tracker.ts` (a tiny event bus that emits `quest:complete` with the rung id). The QuestLog subscribes; pages that perform quest actions emit.
- For rungs whose action *is* "play any game" (rung0, rung2, rung5), the smart click opens the **GamePicker modal** (a new lightweight wrapper around the existing search UI) inside `/` rather than dropping the user into the catalog cold. They pick → play → win → quest auto-marks → back to QuestLog.
- For `rung1_signup`, the post-signup flow already redirects to `/` — we just append `?quest=rung1_signup` to the redirect so the celebration fires.

**Streak copy rewrite:**

- The current Day-2 rung is reframed as a **future quest**, not a today-blocker. Title becomes **"Set a return reminder for tomorrow"**, whisper becomes **"Tomorrow's gem bonus is bigger if you come back. Want a nudge?"**. The CTA goes to `/profile` and **scrolls to & flashes the NotificationToggle**. Once push is enabled OR the user comes back tomorrow, the rung completes.
- Adds a new `<RungCompletionMonitor />` mounted in `App.tsx` that watches `streak >= 2` and fires the `quest:complete` event on the next visit.

**Files**

- `src/components/onboarding/QuestLog.tsx` — append quest params, subscribe to `quest:complete` events, render flash on next rung.
- `src/lib/onboarding-quests.ts` — rewrite rung3 copy + add `kind: "play"|"profile"|"signup"|"action"` to drive the smart-click router.
- `src/hooks/use-quest-tracker.ts` — new event bus + helper.
- `src/pages/Profile.tsx`, `src/pages/Index.tsx`, `src/pages/Login.tsx` — emit `quest:complete` when actions land.
- `src/components/onboarding/QuestActiveBar.tsx` — new sticky breadcrumb bar.

---

## 2. Fullscreen X button + end-screen action set

**Today:** In fullscreen (Tesla Mode), the only exit is the navbar Maximize/Minimize toggle. The end-screen inside the game canvas only shows **PLAY AGAIN + ChallengeButton**. No rating, no leaderboard, no share, no exit.

**Fix:**

- Add a floating **X (Exit Fullscreen)** button to the top-right of the fullscreen game canvas itself (not in the navbar). It dispatches the existing `navbar-fullscreen-toggle` event so the rest of the system stays in sync. Hidden in normal mode.
- Extend `GameOverScreen` to render a **richer action row when `isFullscreen === true**`:
  ```text
  ┌─────────────────────────────────┐
  │  [PLAY AGAIN]                   │
  │  [⚔️ CHALLENGE FRIEND]          │
  │  [🏆 LEADERBOARD] [⭐ RATE]     │  ← new in fullscreen
  │  [📣 SHARE]       [🚪 EXIT]     │  ← new in fullscreen
  └─────────────────────────────────┘
  ```
- LEADERBOARD opens the same `<LeaderboardPopup />` already used by `GamePage`. To avoid dragging GamePage state down into GameOverScreen, expose two new window events: `open-game-leaderboard` and `open-game-rating-popover`. GamePage listens; GameOverScreen dispatches. Tiny, no prop drilling, no re-architecting.
- RATE opens a compact 5-star popover overlaid on the result card; tapping a star calls the same `rateMutation` GamePage already owns (also via window event with `{rating}`).
- SHARE reuses `ResultCard.handleShare` (already present in `ResultCard`, which `GameOverScreen` doesn't currently mount — we'll wire it as the SHARE button via the same window-event pattern, or expose a `onShareScore` prop chain from `GamePage` → `GameOverScreen`).
- EXIT dispatches `navbar-fullscreen-toggle`.

**Files**

- `src/components/games/GameOverScreen.tsx` — add the four new buttons under `isFullscreen`.
- `src/pages/GamePage.tsx` — listen for `open-game-leaderboard`, `open-game-rating-popover`, `share-game-score`; render the floating X when `isFullscreen`.
- `src/components/games/InlineRatingPopover.tsx` — new minimal star popover.

---

## 3. Unified score-feedback panel for ALL games (incl. community)

**Today:** Pixel Snake's GameOverScreen has personality lines, score context, PB compare, rank letter — but the *feedback fields* differ per-game (some show stat lines like "23 lines"). There's no unified "compared to category" or "global percentile" line. Community games get the same screen but without `GAME_VOICES`, just the default voice.

**Fix — one component, three new comparison lines, derived once:**

Add a single `<ScoreComparison />` block that renders inside the existing `GameOverScreen` (right under the score, above the Try Again button) and shows up to **three lines**, all computed from one new RPC:

```text
🏅 You vs You          : 1,420  (PB 1,650 — 230 to beat)
👥 You vs World        : Top 18%  (better than 4,318 of 5,289 players)
🎯 You vs This Genre   : #4 in Arcade today
```

- New SQL function `get_score_context(_user_id uuid, _game_id text, _score int)` returns a single jsonb with `personal_best`, `world_percentile`, `world_rank`, `world_total`, `category_rank_today`, `category`. SECURITY DEFINER, stable. Reads `game_sessions` and `GENRE_CATEGORY` (we'll embed the mapping as a small lookup table written by a one-time data insert: `score_genre_lookup(game_id text PK, category text)`).
- `GameOverScreen` calls it once on `phase === "reveal"`, renders the three lines with skeleton placeholders while loading. Cached 60s in React Query like personal-best already is.
- For **community games** (id starts with `community-`), the same RPC works — community sessions are in the same `game_sessions` table. Category for community = "Community" (default fallback). Pixel-Snake-quality feedback for free.
- For very new games with <10 sessions, the world-rank line is replaced by **"🌱 You're one of the first 9 players — set the bar."**

**Per-game stat-line normalization (the small craft):**

Each game's existing `statLine` (e.g. "23 lines", "8 ghosts eaten") stays as-is. We don't touch the games — only the *comparison* layer is new and unified.

**Files**

- `src/components/games/ScoreComparison.tsx` — new.
- `src/components/games/GameOverScreen.tsx` — mount `<ScoreComparison />`.
- New migration: function `get_score_context` + tiny `score_genre_lookup` table seeded from the `GENRE_CATEGORY` map in `src/lib/games-data.ts`.

---

## 4. Daily Challenge claim moves to the top-row banner inside the game

**Today:** When a daily-challenge target is hit, the green **🎁 CLAIM** button only appears on the existing daily-challenge banner inside the game page **after** `markDailyComplete` flips it to `dailyInfo.completed`. It's there, but small and in the second row.

**Fix:**

- Convert the daily banner inside `GamePage` (the row that says "📅 DAILY CHALLENGE — Score min X to WIN!") into a **state-driven 3-state banner**:
  1. `pending` — "🎯 Daily Challenge active · score {target} to claim 10💎"
  2. `claimable` — bright neon-green pulse, large **CLAIM 10💎** button right-aligned, takes the whole row attention.
  3. `claimed` — dim, "✅ Claimed today" — collapsible.
- It's already at the top of the game card; we just amp the claimable state's visibility (border-glow, slight pulse, larger button) so it can't be missed.
- The claim handler stays the same (localStorage flag + +10 gems server-side via existing economy rules), but we **also** route through `award_user_gems` so the gem balance refreshes server-side, not just optimistic.

**Files**

- `src/pages/GamePage.tsx` — restyle the daily banner block (lines 796-826).
- `src/components/DailyChallenge.tsx` — expose a small helper `getDailyClaimState()` so the banner reads canonical state.

---

## 5. Math sync — points / gems / level / achievements

**Today** (this is the actual bug):

`useGameSession.saveSession` computes `normalizedScore = allowedGems * 100` and writes that to `game_sessions.score`. The DB trigger `update_profile_on_session` then does:

```sql
new_points  := points + score          -- score is the NORMALIZED one
new_level   := max(1, points/1000 + 1)
gems_earned := max(1, score / 100)     -- yields exactly allowedGems ✅
```

So **gems** are correct, but **points** = sum of `gems × 100` instead of real score, and **level** is computed from those distorted points. A user who scores 50,000 in Tetris but is gem-capped at 50 sees their *Points* go up by 5,000, not 50,000. Their level lags wildly behind their actual play. Achievements that look at score still fire (those run client-side off raw score) so the systems disagree.

**Fix:**

- Write the **raw score** to `game_sessions.score`, store the **awarded gems** in `metadata.gems_awarded` (already is), and rewrite the trigger to read gems from metadata instead of dividing the score:
  ```sql
  -- new trigger logic
  raw_score := NEW.score;
  gems_earned := COALESCE((NEW.metadata->>'gems_awarded')::int, GREATEST(1, NEW.score/100));
  new_points := points + raw_score;
  new_level  := GREATEST(1, new_points/1000 + 1);
  ```
- This restores honest points, makes level reflect true play, keeps gem caps working, and makes the leaderboard (which orders by `score DESC`) finally accurate.
- Drop the client-side `normalizedScore` trick from `saveSession` — pass real `score` straight through.
- StatsBar already shows the level milestones list; nothing changes visually except the numbers will now match what users feel.
- Backfill is **not** in scope — historic distorted points stay. We add a one-line note to the level milestone modal: *"Level math improved on April 25 — older sessions may have under-counted points."*

**Files**

- New migration: rewrite `update_profile_on_session()` function.
- `src/hooks/use-game-session.ts` — drop `normalizedScore`, write raw `score`.

---

## 6. Awaken flow rewrite + welcome-gift double-pet bug (HIGH PRIORITY)

**Investigation of "Royz got two":**

Looked up `royaharvard` in the DB. Sequence of events for that account:


| Time     | Event                                                                                                |
| -------- | ---------------------------------------------------------------------------------------------------- |
| 19:18:27 | Profile created                                                                                      |
| 19:19:48 | `home_pets` row inserted (species=penguin, name=Royz, naming_complete=true, **collectible_id=NULL**) |
| 19:29:53 | `collectibles` row inserted (welcome-gift bird "Roro")                                               |
| 19:31:40 | **Second** `home_pets` row inserted (species=bird, collectible_id=de20…)                             |


Root cause is a race between `useHomePet.loadPet` and `auth-context.grantWelcomeGift`. `loadPet` runs as soon as the user lands on `/profile`; if no pet exists yet, it calls `ensurePetExists`, which queries collectibles, **finds zero** (welcome gift hasn't landed yet — `grantWelcomeGift` is wrapped in a `setTimeout(…, 0)`), and falls back to `randomCommonSpecies()` → creates a penguin pet pointing at no card. A few seconds later the welcome card lands, the user sees an awakenable card, taps awaken → second pet. Both are valid `home_pets` rows.

**Fix — a clean, single-onboarding-path design:**

- **Step A: prevent the race.** `ensurePetExists` no longer creates a fallback random pet. If there are zero collectibles AND zero pets, it returns `null` and the UI shows a *"Hatching your first companion…"* loader. Then `useHomePet.loadPet` polls `collectibles` once (with a 5s timeout fallback) until the welcome gift arrives, *then* creates the pet — always linked to that collectible. No more orphan penguin.
- **Step B: kill the Awaken button as a separate action for the first card.** The user shouldn't be confused by a card *and* a button to do something with it. The first welcome card is **claimed automatically** as part of onboarding: when the user lands on `/profile` post-signup, we run a one-shot `WelcomeFlow` that:
  1. Reveals the card (existing `CollectibleReveal` cinematic).
  2. doesn't immediately open `NamingCeremony` for the linked pet. because it isnt yet a pet.
  3. only Fires `PetHomecoming` once the pet is awakened. Tapping the card itself in the Profile collectibles grid opens the awaken flow inline — no separate dialog launcher. The Awaken Dialog & button on the HabitatCarousel are removed; the `+` slot in the carousel becomes a passive "tap a collectible above to add a friend" hint.
  4. Marks `quest:complete` for `rung1_signup`.
- **Step C: subsequent collectibles** (won from games, eggs, referrals, etc.) **stay clickable**. Tapping the card itself in the Profile collectibles grid opens the awaken flow inline — no separate dialog launcher. The Awaken Dialog & button on the HabitatCarousel are removed; the `+` slot in the carousel becomes a passive "tap a collectible above to add a friend" hint.
- **Step D: cards offer a gem trade-in.** When the user taps a non-onboarding collectible, the inline panel offers two paths:
  - **🐣 Awaken into a pet** (existing, gates by slot/gems, then forces NamingCeremony, then PetHomecoming).
  - **💎 Trade in for gems** (new — uncommon=15, rare=50, epic=150, legendary=400). Spends the card forever (sets `awakened_at`-equivalent so `awakenedIds` includes it).
- **Step E: server-side guard.** Add a check in `awakenCollectible` (and a SQL trigger as belt-and-suspenders) that no user can have more than ONE `home_pets` row with `collectible_id IS NULL`. Anything else throws "Onboarding pet already exists."

**Welcome-gift idempotency hardening:**

`grantWelcomeGift` already early-returns if any collectible exists. But it's called on every `SIGNED_IN` event, not just the very first. Tighten to:

- Only call when `event === "SIGNED_IN"` AND the profile's `created_at` is within the last 60 minutes AND no collectibles exist. Logs a single audit row to a small new `welcome_gift_log(user_id PK, granted_at)` so we can prove it ran exactly once forever.

**Files**

- `src/components/home-pet/create-pet-helper.ts` — return null instead of random fallback.
- `src/components/home-pet/useHomePet.ts` — poll for first collectible up to 5s before creating; remove `awakenCollectible` button entry from `HabitatCarousel`; add `tradeInForGems(collectibleId)` helper.
- `src/lib/auth-context.tsx` — tighten welcome-gift guard.
- `src/pages/Profile.tsx` — collectible grid items become tappable; new `<CollectibleActionPanel />` inline.
- `src/components/home-pet/HabitatCarousel.tsx` — remove "+ Awaken" button.
- `src/components/home-pet/AwakenDialog.tsx` — keep file but only used by the inline panel for non-welcome cards.
- New migration: SQL function `enforce_single_onboarding_pet()` trigger + `welcome_gift_log` table.
- Data fix for Royz/royaharvard (and anyone else affected): delete the orphan penguin row where `collectible_id IS NULL` and a sibling row with a real `collectible_id` exists. Surface to the user as "we tidied your habitat — your real pet is the bird 🐣." (one-shot insert script via insert tool, identifies affected users by the orphan pattern).

---

## 7. Achievements: mobile prompt sheet, desktop toast

**Today:** `AchievementPopup` renders a stack of cards in the top-right corner — fine on desktop, easily missed on mobile (tucked behind game UI, no dismiss button, auto-disappears).

**Fix:**

- Detect mobile via `useIsMobile()`. On mobile, render a **bottom Sheet** (shadcn `Sheet`) that slides up with the achievement(s), each on its own slide with a big emoji, label, description, and a single **OK, GOT IT** button that advances. If multiple achievements unlock at once, they queue.
- On desktop, keep the current toast-style stack (it's good there).
- Sheet has a 30s auto-dismiss timer with a visible progress ring (so it feels deliberate, not stuck).
- Sound ping reuses the existing win sound at 50% volume.

**Files**

- `src/components/games/AchievementPopup.tsx` — split render path: `useIsMobile()` → `<AchievementSheet />` else current toast stack.
- `src/components/games/AchievementSheet.tsx` — new mobile sheet using shadcn `Sheet`.

---

## 8. Category pill row under "All Games"

**Today:** `ALL N GAMES` heading has a search icon + sort dropdown. No category filter — discovery is search-only or scroll.

**Fix:**

- Add a horizontally scrollable pill row directly below the heading and above the grid:
  ```text
  [ All ] [ Arcade 23 ] [ Puzzle 14 ] [ Action 11 ] [ Adventure 6 ]
  [ Card & Board 5 ] [ Casual 9 ] [ Racing 3 ] [ Trivia 2 ] [ Platformer 4 ]
  [ Strategy 4 ] [ ✨ Community ]
  ```
- Categories derived from `GENRE_CATEGORY` in `games-data.ts` + a hardcoded "Community" pill for `isCommunity` games.
- Active pill = neon-cyan filled. Inactive = outline. Selecting a pill filters `sortedGames` in addition to the existing search & sort. "All" resets.
- Persists in `localStorage` so refreshes keep state. Mobile: `scrollbar-hide` row, pill shrink to `text-[10px]`.

**Files**

- `src/pages/Index.tsx` — add `categoryFilter` state, filter inside `sortedGames`, render `<CategoryPills />` between heading and grid.
- `src/components/CategoryPills.tsx` — new component.

---

## Out of scope

- Backfilling distorted historical points (math fix is forward-looking only).
- Migrating existing duplicate-pet users beyond the targeted Royz cleanup.
- Replaying the welcome ceremony for users who already passed it.
- Server-side gem caps (still client-driven; tightening is a separate pass).

## Why these eight ship together

They share state across `useHomePet`, `useGameSession`, `GameOverScreen`, and `Index/Profile` — splitting them risks regressions where one fix re-breaks another (e.g. fixing the math without fixing the trigger means QuestLog progress would jump twice). Bundling keeps invariants tight.