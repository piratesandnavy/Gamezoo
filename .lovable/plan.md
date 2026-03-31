

# Loot Labyrinth — 3-Level Campaign + Monsters + Mobile D-Pad

## Overview
Transform the infinite dungeon crawl into a structured 3-level campaign with escalating difficulty, patrolling monsters starting from level 2, and on-screen D-pad controls for mobile play.

## Changes — Single File: `src/components/games/LootLabyrinthGame.tsx`

### 1. Add Monster System
- New `Monster` type: `{ x, y, dir, speed, alive, type }` with two types: **Slime** (slow, random wander) and **Ghost** (faster, chases player through walls)
- Monsters are spawned during maze generation: 0 on level 1, 2 slimes on level 2, 2 slimes + 2 ghosts on level 3
- Movement: Slimes move every ~20 ticks in a random valid direction; Ghosts move every ~12 ticks toward the player (Manhattan pathfinding)
- Collision: Player touching a monster loses 1 HP and the monster despawns (or player is knocked back)
- Rendering: Slimes = green blob, Ghosts = purple translucent shape

### 2. 3-Level Structure with Victory
- Cap the game at 3 floors. Reaching the exit on floor 3 triggers a **victory** state
- Level scaling:
  - **Floor 1**: 2 keys, 2 chests, 3 spikes, 0 monsters — tutorial floor
  - **Floor 2**: 3 keys, 3 chests, 5 spikes, 2 slimes — introduce danger
  - **Floor 3**: 4 keys, 4 chests, 7 spikes, 2 slimes + 2 ghosts — full challenge
- Add a `won` state alongside `gameOver`; show a victory screen with final score and "PLAY AGAIN" button
- Between-floor transition: brief "Floor X" text flash before the new maze renders

### 3. On-Screen D-Pad Controls
- Add a 3×3 grid D-pad below the canvas (same pattern as Snake game: `max-w-[220px]`, `p-4`, `text-xl` buttons)
- Each button simulates adding the corresponding arrow key to `keysRef.current` on `pointerdown` and removing on `pointerup`/`pointerleave`
- Hidden when game is over or not started
- Canvas gets `touch-none` class to prevent scrolling conflicts

### 4. Use GameOverScreen
- Import and use the platform-standard `GameOverScreen` component for the death state, with `gameId="loot-labyrinth"` and a stat line showing floor reached and keys collected

## Technical Details

| Aspect | Detail |
|--------|--------|
| Monster AI tick | Slime: every 20 frames, random adjacent floor cell. Ghost: every 12 frames, picks direction minimizing distance to player, can pass through walls |
| Monster rendering | Slime: green circle with eyes. Ghost: purple semi-transparent arc + eyes |
| Monster collision | Checked each frame after player moves; costs 1 HP, monster removed |
| D-pad input | `onPointerDown` adds key to `keysRef`, `onPointerUp`/`onPointerLeave` removes it — reuses existing key-polling loop |
| Victory | Floor 3 exit → `won=true`, bonus score `+500`, show victory screen |
| Floor transition | Set a `flashText` state for 60 frames showing "FLOOR 2" / "FLOOR 3" centered on canvas |

