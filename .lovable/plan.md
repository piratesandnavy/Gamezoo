

## Consolidate Genres into ~9 Broader Categories

### Current State
The project has ~20 fine-grained genres. Many have only 1-2 games, making the TOP 10 CHARTS rotation sparse. The rotation currently pulls the first 8 raw genres from the data.

### Proposed Genre Mapping

| Display Category | Merges These Genres |
|---|---|
| **Arcade** | Arcade, Shooter |
| **Puzzle** | Puzzle |
| **Platformer** | Platformer |
| **Racing** | Racing |
| **Strategy** | Strategy, Tower Defense |
| **Adventure** | Roguelike, RPG |
| **Action** | Action, Physics, Challenge |
| **Casual** | Casual, Idle, Sandbox, Simulation |
| **Card & Board** | Card, Multiplayer |
| **Trivia** | Trivia, Risk |

### Implementation

**1. Add a genre mapping in `src/lib/games-data.ts`**
- Export a `GENRE_CATEGORY` map: `Record<string, string>` mapping each raw genre to its broad category
- Export a helper `getCategory(game)` that returns the broad category
- Keep original `genre` field untouched on each game object

**2. Update `src/pages/Index.tsx`**
- Import `GENRE_CATEGORY` / `getCategory`
- In `topChartOptions`: derive unique broad categories instead of raw genres (still capped at 8, preceded by "plays" and "rating")
- In `popularGames`: filter by `getCategory(g) === key` instead of `g.genre === key`

**3. Update any other genre display points**
- `GameCard.tsx` and `GamePage.tsx` — if they show genre labels, use `getCategory()` for the displayed category so it's consistent with the charts

### Files Modified
- `src/lib/games-data.ts` — add mapping + helper
- `src/pages/Index.tsx` — use broad categories in TOP 10 CHARTS
- `src/components/GameCard.tsx` — display broad category (if genre shown)
- `src/pages/GamePage.tsx` — display broad category (if genre shown)

