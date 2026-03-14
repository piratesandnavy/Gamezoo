

# Revise Zoo Keeper End-of-Game Flow

## Problem
When a stat hits zero, the game silently disables all buttons and shows the animal in a "dying" state. There's no game over screen, no score summary, no clear "this is done" moment, and no way to restart or go back to animal selection without refreshing.

## Solution
Add a dedicated inline game-over overlay to Zoo Keeper that replaces the play screen, providing:

1. **Cause of death** — which stat hit zero (e.g. "Your Dog starved!" / "ran away from boredom!")
2. **Session summary** — final score, time survived, evolution stage reached, score multiplier stats
3. **Animal farewell** — the canvas still visible but dimmed, with the "dying" animation
4. **Personality quip** — reuse the zoo-keeper voice lines from GameOverScreen
5. **Action buttons** — "Try Again" (same animal), "New Animal" (back to select), and consumable prompts (revive)
6. **Personal best context** — show if they beat their record

## Implementation

### `ZooKeeperGame.tsx`
- Track `deathCause` state (which stat key hit 0) when game ends
- Track `survivalTime` (duration in seconds)
- When `gameOver === true`, render an overlay **instead of** the action buttons area:
  - Death headline with cause-specific messaging (map: hunger→"starved", clean→"got sick", joy→"ran away", energy→"collapsed")
  - Score display with evolution stage badge
  - Time survived formatted as `Xm Ys`
  - "TRY AGAIN" button → calls `startGame(animal)` with same animal
  - "NEW ANIMAL" button → resets to `phase: "select"`
  - Revive prompt (spend gems to restore all stats to 50% and continue)
- Add a brief fade-in animation to the overlay
- Support SPACE key shortcut for restart

### No changes to `GameOverScreen.tsx` or `GamePage.tsx`
Zoo Keeper will handle its own game-over UX inline since it needs pet-specific context (which stat failed, evolution stage, animal identity) that the generic screen can't provide.

### Files Modified
1. **`src/components/games/ZooKeeperGame.tsx`** — add death cause tracking, inline game-over overlay with summary + restart buttons + revive option

