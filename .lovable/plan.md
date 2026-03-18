# Tesla Mode Badge, Top Charts Category, and Scroll-Wheel Game

## Part 1 — `teslaOptimized` flag + badge

### Game config (`src/lib/games-data.ts`)

- Add `teslaOptimized?: boolean` to the `Game` interface
- Set `teslaOptimized: true` on the 12 games that already use `useTeslaInput`: Snake, Tetris, Backgammon, Checkers, Chess, Sudoku, Pong, Space Invaders, Breakout, Frogger, Minesweeper, Solitaire

### GameCard badge (`src/components/GameCard.tsx`)

- When `game.teslaOptimized` is true AND the browser is detected as Tesla (`isTeslaBrowser()`), show a small steering wheel badge (🎡 or a custom icon) next to the tier badge with text "TESLA OPTIMIZED"
- On non-Tesla browsers, the badge is hidden (no visual clutter for regular users)

## Part 2 — "Tesla Picks" Top Charts category

### Index page (`src/pages/Index.tsx`)

- Add `"tesla"` as a new entry in `topChartOptions` — conditionally included only when `isTeslaBrowser()` returns true
- When on Tesla, insert `"tesla"` at index 0 so it becomes the **default** Top Charts view (set `popularSortIndex` initial value to 0 pointing at "tesla")
- The `popularGames` memo handles the `"tesla"` key by filtering `visibleGames` to only `teslaOptimized === true` games, sorted by rating
- Label displays as "TESLA PICKS" 

## Part 3 — New scroll-wheel-native game suggestions

Here are three game concepts designed specifically for the Tesla steering wheel, where scroll speed directly maps to gameplay:

### Option A: **Pick Lock** — Safe-cracking puzzle

- a combo lock or TSA lock on screen. Scroll the wheel to rotate it clockwise/counterclockwise. You must hit specific number combinations (like a real safe). Scroll speed = rotation speed. Press to confirm each number. Levels get harder with more digits and tighter timing windows and various shapes and types of  locks. The analog scroll feel makes this uniquely satisfying on a steering wheel. if successfully opened , user gets a collectible or points or etc. (like a spin the wheel contest)  . build it as a new game with full `useTeslaInput` integration.

## Files to modify

- `src/lib/games-data.ts` — add `teslaOptimized` field to interface + flag on 12 games
- `src/components/GameCard.tsx` — render Tesla badge when detected
- `src/pages/Index.tsx` — add "tesla" top chart category, default on Tesla browsers
- New game component file (after you choose A/B/C)