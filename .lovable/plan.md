

# Loot Labyrinth — Fix Maze Scaling, Winnability & Polish

## Issues Found

1. **Maze appears small**: The 23×17 grid at 20px tiles = 460×340 inside a 480×360 canvas. Combined with fog of war (unrevealed = near-black), the playable area looks like a fraction of the board.
2. **No winnability guarantee**: The recursive backtracking ensures all floor cells are connected, BUT doors are placed on random floor tiles — a door could block the only path to keys needed to open it, creating a deadlock. No BFS validation exists.
3. **Exit placement fragile**: The "far from start" filter could fail to find a good spot.

## Plan

### 1. Scale Maze to Fill the Canvas
- Remove the hardcoded `W=480, H=360` and `TILE=20` constants
- Compute `TILE` dynamically: `Math.floor(Math.min(W / COLS, H / ROWS))` so the grid fills the full canvas
- With current 23×17 grid in a 480×360 canvas: tile = `Math.floor(min(20.8, 21.1))` = 20 — same as now. The issue is the canvas is small relative to the viewport.
- **Increase canvas to 560×420** and bump grid to **27×19** (odd numbers for maze gen). This makes the dungeon feel larger and fills the mobile screen better. Tile stays at 20px.
- Alternatively: keep 23×17 but render at full canvas width by computing `TILE = Math.floor(W / COLS)` ≈ 20. The real fix is making the canvas use more screen real estate.

**Decision**: Increase canvas logical size to **640×480** and grid to **31×23** with TILE=20. This fills the 4:3 aspect ratio canvas completely (31×20=620, 23×20=460, with small centering offset). The `max-w-[560px] aspect-[4/3]` CSS already scales it down for mobile — the maze just renders at higher detail.

### 2. Validate Maze is Winnable (BFS Check)
- After `generateMaze` places all items, run a BFS from `(1,1)`:
  - First pass: BFS ignoring doors → verify all keys are reachable
  - Second pass: BFS with keys collected → verify exit is reachable through doors
- If validation fails, regenerate (loop with max 50 attempts)
- This guarantees every maze is completable

### 3. Smart Door Placement
- Instead of placing doors on random floor tiles, place them on corridor bottlenecks (tiles with exactly 2 floor neighbors in opposite directions). This makes doors feel like intentional gates rather than random obstacles.
- Fallback to random placement if not enough bottleneck tiles found.

### 4. D-Pad Sizing
- Increase D-pad from `max-w-[180px]` to `max-w-[220px]` with `p-4` buttons (matching platform standard from memory)

## Technical Summary

| Change | Detail |
|--------|--------|
| Canvas size | 640×480 logical, CSS `aspect-[4/3] max-w-[560px]` unchanged |
| Grid | 31×23 tiles at TILE=20 |
| Winnability | BFS validation after generation, re-roll if unsolvable |
| Door placement | Prefer corridor bottleneck positions |
| D-pad | `max-w-[220px]`, `p-4` buttons |
| Level configs | Scale up item counts slightly for bigger grid |

All changes in `src/components/games/LootLabyrinthGame.tsx`.

