

## Dragon's Keep — 100x Upgrade Plan

### Current State: Bare Minimum
The game is a canvas-based side-scrolling action RPG with keyboard-only input, no on-screen controls, no difficulty system, no screen shake integration, no `useSpaceStart`, no `GameOverScreen`, no `DifficultyPicker`, static 500x320 canvas, minimal sound variety, and no `touch-none` game container class. It violates nearly every established platform standard.

---

### Changes

#### 1. On-Screen Controls (Tesla/Mobile)
Add a D-pad + action buttons below the canvas, matching the Asteroids/SkyWarriors pattern:
- Left/Right movement buttons (left cluster)
- Jump button + Attack button (right cluster)
- All using `onPointerDown`/`onPointerUp`/`onPointerLeave` to inject into `keysRef.current`
- `touch-none` on all buttons, `.game-canvas` class on the game container

#### 2. Responsive Canvas with boardScale
Replace the fixed 500x320 canvas with the `boardContainerRef` + `boardScale` pattern used by Asteroids. Measure the container and scale the canvas to fill available space (capped at 2.5x). Apply `max-h-[70vh]` constraint.

#### 3. Difficulty System
- Add `DifficultyPicker` on the start screen
- Wire `useDifficulty` hook to control enemy speed, enemy density, player forgiveness (HP), and boss scaling
- Show `DifficultyBadge` in the HUD bar

#### 4. useSpaceStart + GameOverScreen
- Replace the inline start screen with `useSpaceStart` hook + "press SPACE" hint
- Replace the inline game-over screen with the standard `GameOverScreen` component (personality, death streaks, achievements, consumables, score context all come free)

#### 5. Sound & Feedback Overhaul
- Add `playCapture()` on coin collect (replace `playScore`)
- Add `playGameOver()` with screen shake `"heavy"` on death
- Add `playHit()` with screen shake `"medium"` on taking damage
- Add `playScore()` with `"light"` shake on enemy kill
- Add `playVictory()` + confetti on boss kills
- Add sword swing sound (`playMove()`) on attack start
- Haptic vibration via existing `vibrate()` calls in sound functions

#### 6. Visual Juice
- **Hit flash**: when player takes damage, flash canvas red overlay for 3 frames
- **Boss intro**: when a dragon enters viewport, brief screen shake + flash
- **XP level-up**: particle burst + sound + brief text popup "LEVEL UP!" rendered on canvas
- **Coin magnetism**: coins within 50px drift toward player for satisfying collection
- **Parallax depth**: add twinkling stars in the background sky layer
- **Death particles**: bigger explosion on player death (20 particles)

#### 7. Progression & Meta
- Score multiplier that increases with consecutive kills without taking damage (combo system)
- Display combo counter in the HUD ("x3 COMBO")
- Track distance traveled as a secondary metric shown in HUD

#### 8. Dragon Fire Damage
Currently dragon fire breath is rendered but doesn't damage the player. Wire it up: if player overlaps fire rect during breath frames, deal 2 damage.

#### 9. Game Container Structure
Restructure the return JSX to match the standard pattern:
```text
<div className="flex flex-col h-full w-full gap-2">
  <HUD bar (score, HP, XP, combo, difficulty badge)>
  <flex-1 canvas container with boardScale>
  <on-screen controls (always visible when playing)>
  <GameOverScreen or Start screen>
</div>
```

### Files Modified
- `src/components/games/DragonsKeepGame.tsx` — complete rewrite of the component

### Technical Notes
- All changes are within a single file rewrite
- No database changes needed
- Reuses existing hooks: `useDifficulty`, `useSpaceStart`, `useScreenShake`
- Reuses existing components: `DifficultyPicker`, `DifficultyBadge`, `GameOverScreen`
- Sound functions already include vibration and screen shake dispatch

