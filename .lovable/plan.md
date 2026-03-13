

## Evaluation: Pros and Cons of the Proposed Plan

The plan proposes three changes: (1) fix the flex height chain in `GamePage.tsx`, (2) widen `max-w-2xl`, and (3) remove `max-w-[375px]` caps from ~28 game components.

---

### Pros

- **Correctly identifies the root cause.** The `max-w-2xl` (672px) container and per-game `max-w-[375px]` caps are indeed why games shrink. The flex chain analysis (the `div.relative` wrapper at line 458 not passing `flex-1`) is accurate.
- **Mobile gets immediate benefit.** Removing `max-w-[375px]` on a 390px mobile viewport means games go from 375px to ~366px (390 minus padding) -- not a huge change, but they stop being artificially capped below the screen width.
- **Desktop gets height-filling.** Adding `flex-1 min-h-0` through the wrapper chain would let the game card stretch vertically, which is the biggest visual improvement.
- **Consistent with Tesla mode approach.** Both modes would use flex-based sizing, reducing the "two strategies" problem.

---

### Cons / Risks

**1. Aspect ratio distortion across 80+ games**
Most canvas games use fixed W/H (e.g., 300x500, 480x270). Removing width caps without also constraining by height can make games too wide on large monitors while the canvas stretches beyond its native aspect ratio. Each game has a different aspect ratio -- there's no one-size-fits-all max-width replacement.

**2. Scroll behavior changes**
The outer container at line 368 is `overflow-y-auto`. Making the game card fill viewport height means the info below (share buttons, bug report, etc.) gets pushed below the fold. This is fine on desktop but on mobile may make it feel like those elements disappeared.

**3. Touch target scaling on canvas games**
Canvas games render at fixed pixel coordinates (e.g., `W=300, H=500`) and handle click/touch events in those coordinates. If the canvas CSS size changes dramatically but the internal resolution stays the same, touch coordinates can become misaligned unless each game properly translates `getBoundingClientRect()` offsets. Many of these games don't -- they use raw `offsetX/offsetY` which only works when CSS size matches canvas resolution.

**4. Large blast radius -- 28+ files**
Touching 28 game components plus `GamePage.tsx` in one change is risky. A bug in one pattern (e.g., a game that uses `clientWidth` for layout calculations) could break multiple games silently.

**5. `boardScale` games already work**
The 8 games using the `boardScale` pattern (Pong, Breakout, Asteroids, etc.) already scale to fit their container. Widening the container will make them bigger automatically -- but this could make games like Pong comically large on a 27" monitor. There's no upper bound.

---

### Recommendation

A safer approach would be **two phases**:

**Phase 1 (low risk, high impact):** Only fix `GamePage.tsx` -- add `flex-1 min-h-0` to the `div.relative` wrapper, and widen `max-w-2xl` to `max-w-4xl`. This alone will make `boardScale` games and grid-based games fill more space without touching any game files.

**Phase 2 (targeted):** Replace `max-w-[375px]` with a height-constrained approach: `max-h-[calc(100vh-14rem)] w-auto` with `aspect-ratio`, so canvas games grow based on available height rather than uncapped width. This prevents oversized games on wide monitors while filling mobile screens.

