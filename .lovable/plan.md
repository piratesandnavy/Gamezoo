

## Mapping Addiction Hooks to GameZoo — What Exists vs. What to Build

### Current State Audit

| Hook | Status | Evidence |
|---|---|---|
| #1 "One More Try" Loop | **Strong** | Death streak escalation, near-PB taunts ("3 points from your best. Devastating."), SPACE-to-restart |
| #2 Daily Ritual | **Partial** | Daily spin wheel + daily gifts exist, but only for VIP. No daily challenge for all players |
| #3 Social Pressure | **Strong** | Leaderboards, challenges with gem wagers, shareable result cards (just added) |
| #4 Identity/Personality | **Partial** | Game voices exist for 4 games (snake, tetris, asteroids, pacman). 80+ games use generic fallback |
| #5 Collector/Completionist | **Partial** | Legendary rewards shop + level system exist. No per-game achievement/badge system |
| #8 Low Shame/High Frequency | **Strong** | Browser-native, no install, 30-90s sessions, auto-start |
| #9 Emotional Catharsis | **Inherent** | Slice games, destruction games naturally provide this |

### Gaps Worth Addressing (Highest Leverage)

**#2 Daily Challenge (free tier)** — The daily ritual hook is the single highest-retention mechanic in casual gaming, and it's currently locked behind VIP. A free "Daily Game" that picks one game + target score, once per day, with a shareable result, would be Wordle-level sticky.

**#4 Personality Expansion** — Only 4 of 80+ games have personality voices. Expanding to all games turns every game-over into a memorable moment rather than generic text.

**#5 Achievement Badges** — A lightweight badge system ("First Win", "5-Game Streak", "Score 500+") per game gives completionists a reason to play every game, not just their favorite.

---

## Plan: Three Features

### A. Daily Challenge System

**New component: `src/components/DailyChallenge.tsx`**
- Displays on the Index page: today's featured game + target score
- Uses a deterministic seed (today's date) to pick a game from the catalog — no database needed for selection
- Shows "Complete" / "Not Yet" status stored in localStorage (`daily_YYYY-MM-DD`)
- After completing, shows the ResultCard with a "Daily Challenge" badge
- One attempt per day constraint (soft — localStorage based, honor system for free tier)

**Changes to `src/pages/Index.tsx`:**
- Add DailyChallenge card prominently at the top, above the game grid

**Changes to `src/pages/GamePage.tsx`:**
- Detect `?daily=true` query param
- After game over, if score >= target, mark daily as complete and show confetti

### B. Expand Game Voices to All Games

**Changes to `src/components/games/GameOverScreen.tsx`:**
- Replace the 4-game `GAME_VOICES` object with a comprehensive map covering all 80+ games
- Each entry needs 3-4 lose lines, 2-3 win lines, and the emoji (already in `games-data.ts`)
- Auto-generate voice entries using the game's existing emoji from `GAMES` data as fallback icon
- Group games by genre for thematic voice lines (arcade games get retro quips, puzzle games get cerebral ones)

### C. Achievement Badge System

**New database table: `game_achievements`**
- Columns: `id`, `user_id`, `game_id`, `achievement_key`, `unlocked_at`
- RLS: users can read/insert their own rows

**New file: `src/lib/achievements.ts`**
- Define achievement definitions: `{ key, label, emoji, check: (score, stats) => boolean }`
- Universal achievements: "First Win", "Score 100+", "Score 500+", "3-Game Streak", "Perfect Round"
- Check function called from GameOverScreen after each game

**New component: `src/components/games/AchievementPopup.tsx`**
- Toast-style popup when a new badge is unlocked during gameplay
- Animated entry with sound effect

**Changes to `src/pages/Profile.tsx`:**
- Add "Badges" section showing earned achievements with locked/unlocked states

### Summary of Changes

| File | Change |
|---|---|
| `src/components/DailyChallenge.tsx` | New — daily challenge card with game selection + target score |
| `src/pages/Index.tsx` | Add DailyChallenge at top of page |
| `src/pages/GamePage.tsx` | Handle `?daily=true` param, check target on game over |
| `src/components/games/GameOverScreen.tsx` | Expand GAME_VOICES to all 80+ games |
| `src/lib/achievements.ts` | New — achievement definitions + check logic |
| `src/components/games/AchievementPopup.tsx` | New — unlock notification component |
| `src/pages/Profile.tsx` | Add badges/achievements display section |
| Database migration | New `game_achievements` table with RLS |

