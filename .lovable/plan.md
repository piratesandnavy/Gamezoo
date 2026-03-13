

## Psychedelic Escape — 4 Classy Effects

All changes in `src/components/games/SuperMarioGame.tsx`.

### 1. Progressive Background Hue Shift
Apply `filter: hue-rotate(${Math.min(score, 360)}deg)` to the game canvas div. Passive, atmospheric, intensifies as score rises.

### 2. Stomp Screen Pulse
On mushroom stomp, briefly scale the canvas to 1.03 and shift hue by +90deg for ~200ms. Clean, satisfying feedback. Tracked via a `stompTime` ref compared against `Date.now()`.

### 3. Death Chromatic Flash
On death hit, show a full-overlay div with `filter: invert(1)` for ~300ms before game-over renders. A jarring "bad trip" moment.

### 4. Reality Fracture on Death
After the chromatic flash, split the canvas into 6-8 triangular shards using CSS `clip-path: polygon(...)` on duplicated overlay divs. Each shard rotates and drifts apart over ~800ms using framer-motion `animate`. Then game-over appears.

### Implementation Flow
- Add `stompTime` ref — set to `Date.now()` on stomp; in render, if within 200ms, apply scale+hue to canvas
- Add `deathPhase` state: `null` → `"flash"` (300ms invert overlay) → `"fracture"` (800ms shard animation) → show game-over
- Fracture: render 6-8 `<motion.div>` elements with `clip-path` polygons covering the canvas, each animating `rotate`, `translate`, and `opacity` to 0
- Progressive hue: simple inline style on the canvas container

