

## Add On-Screen Touch Controls to 5 Games

### Summary
Add persistent on-screen touch controls (visible on all screen sizes, including Tesla) to Asteroids, Sky Warriors, Neon Racers, Pong, and Breakout. Each game gets controls tailored to its input needs.

### Per-Game Controls

**1. Asteroids** — Needs: rotate left/right, thrust, shoot
- Add a control bar below the game board with 4 buttons: ◀ (rotate left), ▶ (rotate right), 🔼 (thrust), 🔴 (fire)
- Wire buttons to inject keys into `keysRef` on pointerdown/pointerup (same pattern the game loop already reads)
- Layout: left cluster (rotate L/R), right cluster (thrust + fire)

**2. Sky Warriors** — Needs: move left/right, shoot
- Add left/right arrow buttons flanking the game board, plus a fire button below
- Wire to `playerXRef` movement and `shoot()` calls via pointer events (hold-to-repeat via interval on pointerdown, clear on pointerup)
- Remove `md:hidden` concept — controls always visible

**3. Neon Racers** — Needs: lane change left/right
- Change touch zones from `md:hidden` to always visible
- Add visible ◀ ▶ arrow buttons below the track that call `moveLane(-1)` / `moveLane(1)`

**4. Pong** — Needs: paddle left/right
- Add ◀ ▶ buttons below the game board
- Wire to `stateRef.current.px` adjustment (hold-to-repeat pattern with interval)

**5. Breakout** — Needs: paddle left/right
- Same as Pong: add ◀ ▶ buttons below the board
- Wire to `stateRef.current.px` adjustment with hold-to-repeat

### Implementation Pattern
- Use `onPointerDown` to start a `setInterval` moving continuously, `onPointerUp`/`onPointerLeave` to clear it
- Style: semi-transparent rounded buttons with `touch-none` to prevent scroll, using `lucide-react` arrow icons (matching PushTheRock D-pad style)
- All controls visible on every screen size (no `md:hidden`)

### Files Modified
- `src/components/games/AsteroidsGame.tsx`
- `src/components/games/SkyWarriorsGame.tsx`
- `src/components/games/NeonRacersGame.tsx`
- `src/components/games/PongGame.tsx`
- `src/components/games/BreakoutGame.tsx`

