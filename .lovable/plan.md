

## Add Background Scenery (Trees, Houses, Cars) When Sober

### What
Add parallax background elements — trees (🌳), houses (🏠), and moving cars (🚗) — that appear only when the psychedelic meter is below 20% (sober state). They fade out as the trip intensifies, reinforcing the "reality vs. trip" contrast.

### How

**In the render section (lines 336–348)**, add a new background layer before platforms:

- **Static scenery array**: Generate a fixed set of background positions (trees at various X positions, a few houses) stored in `stateRef` as part of `createLevel` output, so they scroll with the camera like platforms do
- **Trees**: 🌳 emoji at `text-2xl` size, placed at `y = GROUND - 20` (sitting on ground), scattered every ~80–150px
- **Houses**: 🏠 emoji at `text-3xl` size, placed at `y = GROUND - 28`, fewer (every ~200–300px)
- **Cars**: 🚗 emoji at `text-lg`, moving independently (own `dx` speed), spawned at intervals, placed at `y = GROUND - 6` (on the road)

**Visibility**: Wrap the background layer in a conditional `pLvl < 20` check, with opacity fading: `opacity: Math.max(0, (20 - pLvl) / 20)` for a smooth transition.

**Level generation** (`createLevel`, line 20): Add `bgTrees`, `bgHouses` arrays to the returned level data. Add `bgCars` to `stateRef` as a mutable array spawned/moved in the game loop.

**Game loop** (lines 80–170): Move background cars each frame (slow speed, ~1-2px/frame). Spawn new cars periodically when `pLvl < 20`.

**State ref** (line 49): Add `bgTrees`, `bgHouses`, `bgCars` to the initial state.

### Files to Edit
- `src/components/games/SuperMarioGame.tsx`

