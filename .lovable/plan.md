

# Gore Up the Snake Death Explosion

## What changes
Overhaul the death explosion in `SnakeGame.tsx` to be dramatically gorier and funnier, with pieces constrained to the game board.

## Current behavior
- Each snake segment drifts outward slowly (`dt * 4`) and fades over ~0.7s
- Segments rendered as plain green rectangles
- Pieces can drift outside the board (no clamping)

## New behavior

### 1. More particles, more chaos
- Each snake segment spawns **4-6 "chunk" sub-particles** (blood splats, bone bits, eyeballs) instead of just drifting as a single rectangle
- Add **blood splatter circles** in red/dark-red scattered from the head impact point
- Add a brief **red flash overlay** on the entire board at the moment of death

### 2. Funny elements
- The snake's **eyes fly off** as separate particles (white circles with black dots) that bounce around
- A few segments become **"X_X" dead face** sprites
- Random green "goop" drip particles that fall downward with gravity

### 3. Physics improvements
- **Gravity**: chunks accelerate downward over time
- **Bounce/clamp**: all death particles are clamped to `[0, SIZE]` bounds — pieces bounce off walls instead of leaving the board
- **Rotation**: chunks rotate as they fly (drawn as rotated rectangles)
- **Longer duration**: extend death animation life from 1.0 to ~2.0 seconds so the carnage lingers

### 4. Blood splatter stains
- When chunks hit the board edges or slow down, they leave behind fading red/green **splat marks** on the grid that persist through the death animation

## Technical details

**File**: `src/components/games/SnakeGame.tsx`

- Expand the `deathParticlesRef` type to hold an array of chunk objects: `{ x, y, vx, vy, rot, rotSpeed, size, color, type: 'chunk'|'eye'|'blood'|'goop' }`
- Replace the simple segment-drift logic (lines 270-278) with a spawn function that creates 40-80 particles from the snake segments
- Replace the death rendering (lines 214-226) with the new multi-type particle renderer including gravity, bounce-clamping, rotation, and splat marks
- Add a `deathFlashRef` for the red screen flash (fades from 0.3 opacity to 0 over 0.3s)
- Extend the death animation timeout from 600ms to ~1200ms before showing GameOver screen
- Clamp all particle positions: `x = Math.max(0, Math.min(SIZE, x))` with velocity reflection on boundary hit

