

## Psychedelic Meter System

### Concept
Introduce a **psychedelic level** (0–100) as a separate meter from score. It drives all visual distortion effects on the game board.

- **Collecting coins**: Decreases psychedelic level by 10 (grounding effect — "sobers you up")
- **Stomping mushrooms**: Increases psychedelic level by 15 (intensifies the trip)
- The meter clamps between 0 and 100

### Visual Effects by Psychedelic Level

The board's CSS filter/transform will be driven by this meter instead of score:

| Level Range | Effects |
|---|---|
| 0–20 | Clean/normal — minimal hue shift |
| 20–50 | Moderate hue rotation, slight color saturation boost |
| 50–75 | Strong hue cycling, wave distortion via CSS skew oscillation, increased saturation, subtle pulsing scale |
| 75–100 | **Dream mode** — rapid hue cycling, pronounced wave/wobble animation, high saturation (3x+), backdrop blur on platforms, rainbow border glow, board gently breathing (scale oscillation) |

### Implementation Details

**New state**: `psychedelicLevel` (number, 0–100) stored in `stateRef` alongside other game state, plus a React state for rendering.

**Coin collection** (line 144): Add `s.psychedelicLevel = Math.max(0, s.psychedelicLevel - 10)` when a coin is collected.

**Mushroom stomp** (line 151): Add `s.psychedelicLevel = Math.min(100, s.psychedelicLevel + 15)` when an enemy is stomped.

**Board styling** (lines 243–255): Replace the current `hueShift` (score-based) with psychedelic-level-driven values:
- `hue-rotate`: `psychedelicLevel * 3.6` degrees (0–360)
- `saturate`: `1 + psychedelicLevel * 0.03` (1x–4x)
- `skew`: At level 50+, oscillate `skewX` using `Math.sin(frameCount * 0.05) * (level - 50) * 0.1` degrees
- `scale` breathing: At level 75+, add `Math.sin(frameCount * 0.03) * 0.02` to board scale
- Background gradient shifts from dark to vivid rainbow at high levels

**Dream-mode extras** (75+):
- Platforms get a glow effect (`box-shadow` with neon colors cycling)
- Coins emit a subtle radial gradient aura
- Board border becomes a rainbow gradient animation

**UI**: Add a small psychedelic meter bar in the HUD showing the current level with a gradient from green (sober) to purple (tripping).

### Files to Edit
- `src/components/games/SuperMarioGame.tsx` — all changes in this single file

