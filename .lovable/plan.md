## Psychedelic Escape: Character Animation, Death Theatrics, and Difficulty

### 1. Character Animation

**Current problem:** The player is rendered as a static 🏃 emoji that slides across the screen with no animation.

**Fix — Use different emojis + CSS animation:**

- **Standing still:** 🧍 (when no movement keys pressed)
- **Running:** Alternate between 🏃 and 🚶 every ~200ms using a frame counter in the game loop, creating a two-frame "run cycle"
- **Jumping/falling:** 🤸 (in the air)
- Add a subtle vertical bob (translateY oscillation) while running to sell the motion
- Track `isMoving` and `isAirborne` state in the game loop ref to pick the right emoji

### 2. Death Theatrics — Replace Shattering

The current flash + fracture shard animation is over-engineered and feels disconnected. Better options that fit the psychedelic theme:

**Recommended: "Bad Trip Spiral"**

- Player emoji rapidly spins and shrinks to a point (scale 1 → 0, rotate 0 → 720deg) over 600ms
- The entire game board warps: apply a CSS `scale(1 → 0.8)` + `blur(0 → 12px)` + `saturate(3 → 0)` transition simultaneously
- Screen goes grayscale as the color drains out — fits the "psychedelic escape" theme (losing = the trip ends)
- Simple to implement with framer-motion, no clip-path polygon math needed

Remove all `SHARD_POLYGONS`, `SHARD_EXITS`, the `"flash"` and `"fracture"` death phases. Replace with a single `"dying"` phase that runs for ~800ms.

### 3. Difficulty System

The game already has `DifficultyPicker` and `useDifficulty` wired up. It already uses `difficulty.speedMultiplier` for enemy speed. Need to extend it to affect:

- **Enemy count:** Use `difficulty.enemyMultiplier` in `createLevel()` — adjust the `Math.random() > 0.5` threshold for spawning enemies (e.g., chill: `> 0.7`, insane: `> 0.2`)
- **Platform gaps:** Increase spacing between platforms at higher difficulties (multiply the 120px gap by `difficulty.speedMultiplier`)
- **Player speed:** Scale player movement speed by difficulty
- **Level length:** Optionally increase flag distance at higher difficulties

The picker is already shown on the start screen. All four levels (Chill, Normal, Hard, Insane) are already available via the shared system.

### Files to Edit

- `src/components/games/SuperMarioGame.tsx` — all changes in this single file

### Summary of Changes

1. Add frame counter to game loop ref, pick emoji based on movement/airborne state, add CSS bob animation
2. Remove shard/flash death system, replace with spiral-shrink + desaturation death over 800ms
3. Wire difficulty multipliers into level generation (enemy density, platform spacing) and player speed. winning a level triggers the next game to level up. losing keeps the same level