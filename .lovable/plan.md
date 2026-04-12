## Plan: Tower Rise 2 — Multi-Level game based on Tower Rise 

### Overview

create a Transformed version of  Tower Rise called Tower Rise 2 , going from a single endless stacker into a **4-level campaign** with distinct themes, escalating mechanics, and juicy feedback. Each level has a target height (block count) to "complete" before advancing. The game keeps its current core loop but adds visual variety, sound feedback per action, and a narrative wrapper.

---

### Shared UX Improvements (applied to all levels)

Pick which of these you want included: (all of them)

- **A. Perfect-land flash** — screen briefly flashes white and plays a chime when block alignment is near-pixel-perfect; combo counter appears ("PERFECT x3!")
- **B. Streak multiplier** — consecutive perfect drops multiply score (x2, x3, x4); broken on any imperfect drop
- **C. Screen shake on land** — small shake on every drop, bigger shake on miss (uses existing `useScreenShake`)
- **D. Particle sparkles** — small colored sparkles burst outward on every successful land
- **E. Block "squish" animation** — block compresses vertically for 2-3 frames on landing, then springs back
- **F. Progressive speed curve** — crane speed ramps more aggressively mid-level, then plateaus before the target
- **G. Height progress bar** — thin vertical bar on the side showing progress toward the level target

---

### Level Structure

Each level requires stacking N blocks without failing. Failing restarts the current level. Score accumulates across levels.

#### Level 1 — "Foundation" (Desert Construction Site)

- **Target**: Stack 12 blocks
- **Theme options** (pick one in each game):
  - *1a.* Sandy tan/orange palette, flat desert horizon, simple dust particles on land
  - *1b.* Urban grey/steel palette, city skyline silhouette in background
- **Mechanic**: Standard stacking, slow speed. Tutorial feel — forgiving block width.
- **Narrative intro**: "Build the foundation. Every tower starts somewhere."

#### Level 2 — "Skyline" (City at Dusk)

- **Target**: Stack 18 blocks
- **Theme options** (pick one in each game):
  - *2a.* Purple/pink sunset gradient, lit windows blink on placed blocks, city lights below
  - *2b.* Rainy night, neon reflections, raindrops fall across canvas
- **New mechanic options**:
  - *2x.* **Wind gusts** — every few seconds a wind icon appears and the dropping block drifts slightly left/right mid-fall
    &nbsp;

#### Level 3 — "Stratosphere" (Above the Clouds)

- **Target**: Stack 22 blocks
- **Theme options** (pick one in each game):
  - *3a.* White/blue cloud layer, blocks are ice-blue, frosty particle effects
  - *3b.* Golden sunrise breaking through clouds, warm glow on blocks
- **New mechanic options** (pick one or both):
  - *3x.* **Swaying tower** — the entire stack gently sways left-right as it grows, making alignment harder
    &nbsp;

#### Level 4 — "Orbit" (Space Station)

- **Target**: Stack 25 blocks
- **Theme options** (pick one in each game):
  - *4a.* Black starfield, blocks are metallic/chrome with glow edges, Earth visible below
  - *4b.* Nebula colors (purple/teal), blocks have holographic shimmer
- **New mechanic options** (pick one):
  - *3y.* **Moving platform** — the landing zone drifts slowly, so both crane and base move
    &nbsp;

---

### Victory & Flow

- **Level transition**: On reaching target, tower glows, "LEVEL COMPLETE" text animates in, 1.5s pause, then next level loads with fresh tower
- **Final victory** (after Level 4): Celebratory confetti burst (reuse existing `confetti.ts`), special sound, "TOWER MASTER" title with total score
- **Fail**: Tower collapse animation (keep current), then "RETRY LEVEL" button (restarts current level, not whole game)

---

