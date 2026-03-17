

## Batch Update Plan — 13 Items

### 1. Hero Subtitle Typewriter Effect
**File:** `src/pages/Index.tsx`

Replace the static `<motion.p>` subtitle (line ~277-284) with a typewriter component using `useTypewriterPhrases` from `src/hooks/use-typewriter.ts`. Three phrases shuffle and type character-by-character:
- "Your central hub for internet's weirdest games."
- "One account, one subscription, endless fun."
- "Track your progress across every game."

### 2. Lock Icon on Ultra Game Cards → Top Right
**File:** `src/components/GameCard.tsx`

Move the lock icon from the bottom button area (line ~130-133) to an absolute-positioned badge at `top-2 right-2` (similar to the EXTERNAL badge pattern on line 70-73). Show a small pill: `🔒 ULTRA` or `🔒 PRO`.

### 3. Game Page: Share Box Above Bug Report (Mobile/Tesla)
**File:** `src/pages/GamePage.tsx`

In the bottom section (lines 681-689), reverse the order so `ShareButton` comes first, `BugReportForm` second. Keep `flex-col sm:flex-row` so on desktop they remain side-by-side. In the Tesla sidebar (line 675-676), swap order similarly.

### 4. Admin Link on Profile Page
**File:** `src/pages/Profile.tsx`

Add an admin role query (reuse the `is-admin` pattern from Index.tsx). If admin, render a pill button `ADMIN` at the bottom of the profile info card (after the tier/manage plan row, ~line 302), linking to `/admin`.

### 5. Bug Report Cards on Game Pages (Swipeable)
**Files:** `src/pages/GamePage.tsx`

Below the admin controls section (~line 713), fetch bug reports for the current game from `game_suggestions` table where `game_name = game.title`. Render them as horizontally swipeable cards (using `overflow-x-auto snap-x`) showing status badge, description, screenshot thumbnail. Admin-only visibility. Place near the hide/unhide toggle for operational context.

### 6. Featured Games Horizontal Carousel on Homepage
**Files:** `src/pages/Index.tsx`

Replace the static hero with a horizontal scroll strip (manga-style). First card = hero content (current text + CTA). Subsequent cards = featured games fetched from `featured_games` table, rendered as large visual cards with emoji + title + "PLAY" CTA. Use `overflow-x-auto snap-x snap-mandatory` with `scroll-snap-align: start`. Show dot indicators at bottom.

### 7. Sudoku: Fix Screen Jump + Add Controls
**File:** `src/components/games/SudokuGame.tsx`

**Screen jump fix:** The `setGrid` + `setErrors` state updates cause re-render that scrolls. Add `e.preventDefault()` in the keydown handler and ensure the grid container doesn't change height. Wrap the won overlay in `position: absolute` so it doesn't push layout.

**New controls:** Add an undo stack (push previous grid state before each input), an erase button (set selected cell to 0), a notes/pencil mode toggle (store candidate numbers per cell), and a "guess" highlight mode. Render these as a row of icon buttons below the number pad.

### 8. Minesweeper: Total Restructure
**File:** `src/components/games/MinesweeperGame.tsx`

The board uses `height: 100%` with `aspectRatio: 10/10` which breaks when the container doesn't constrain height. Fix by:
- Use `width: 100%; max-width: min(100%, 50vh)` with `aspect-ratio: 1` on the grid
- Ensure cells are square with proper sizing
- Add a timer display, mine counter, and difficulty selector (Easy 8x8/10 mines, Medium 10x10/15, Hard 16x16/40)
- Add long-press to flag on mobile (instead of toggle button)

### 9. Solitaire: "Sort Cards" Gem Shortcut + Close (X) Buttons
**File:** `src/components/games/SolitaireGame.tsx`

**Auto-sort pill:** When all cards are face-up and the game is winnable (all tableau cards revealed), show a floating pill at the bottom: "SORT ALL CARDS — 100 💎". On click, spend gems via `spendGemsOnConsumable` and auto-move all remaining cards to foundations, then trigger victory.

**X buttons:** On each foundation pile's top card, render a small (X) button at top-left. Clicking it sends the top card back to an appropriate tableau column (where it can legally go). This helps undo accidental foundation moves.

### 10. Hide On-Screen Controls on Game Over
**File:** `src/pages/GamePage.tsx` or `src/components/games/GameOverScreen.tsx`

Pass a `gameOver` state down or use a CSS approach: when `GameOverScreen` mounts, dispatch a custom event or set a data attribute on the game container. Game components that render D-pad/buttons should check this state and hide controls. Simplest: add a `hideControls` prop to `GameOverScreen`'s parent and conditionally hide the control overlay.

### 11. Pet & Zoo Icons Update
**Files:** `src/components/home-pet/PetRoom.tsx`, `src/components/home-pet/species-config.ts`

- **Play icon:** Change `⚽` to `🎾` (tennis ball) in `STAT_RING_META` and the play animation
- **Food icon:** Use species-aware food emoji from `species-config.ts` (`foodEmoji` field) instead of generic `🍜`. For herbivores show `🌿`, carnivores `🍗`, etc.
- **Bath icon:** Change `🧼` to `🛁` (bathtub)

### 12. Pet Icon Positioning in Profile + Navbar
**Files:** `src/pages/Profile.tsx`, `src/components/Navbar.tsx`

**Lower the pet badge:** In Profile.tsx line 203-205, change `-bottom-2` to `-bottom-4` or similar to move the pet icon lower so it doesn't mask the avatar.

**Fish bowl effect:** If `species === 'fish'`, add a light blue circular background with a subtle water wave CSS effect to the pet icon container.

**Face crop (skip for now):** This would require per-species sprite offset data — skip as requested.

### 13. Navbar Pet Icon
In `Navbar.tsx`, the pet icon is rendered inline with the avatar. Currently it shows the pet emoji. Add the same pixel art rendering used in Profile.tsx, and apply the same lower-positioning fix.

---

### Summary of files touched

| File | Changes |
|------|---------|
| `src/pages/Index.tsx` | Typewriter subtitle, featured games carousel |
| `src/components/GameCard.tsx` | Lock icon top-right |
| `src/pages/GamePage.tsx` | Share/bug order swap, bug report cards, hide controls on game over |
| `src/pages/Profile.tsx` | Admin pill button, pet icon position |
| `src/components/Navbar.tsx` | Pet icon position |
| `src/components/games/SudokuGame.tsx` | Fix jump, add undo/erase/notes |
| `src/components/games/MinesweeperGame.tsx` | Full restructure |
| `src/components/games/SolitaireGame.tsx` | Auto-sort gem shortcut, X buttons |
| `src/components/games/GameOverScreen.tsx` | Signal to hide controls |
| `src/components/home-pet/PetRoom.tsx` | Tennis ball, bathtub, species food icons |

No database migrations needed — `featured_games` table already exists.

