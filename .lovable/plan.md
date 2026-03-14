

# Fix Animal Positioning in Canvas

## Problem
Two issues cause the animal to render incorrectly:

1. **DPR coordinate mismatch**: The canvas is sized to `rect.width * dpr` × `rect.height * dpr` and then `ctx2d.scale(dpr, dpr)` is applied. But the draw loop reads `canvas.width` / `canvas.height` (the DPR-multiplied values) for positioning. Since the context is already scaled by DPR, coordinates should use CSS pixel dimensions instead — otherwise everything is drawn at 2× offset on retina displays.

2. **Vertical centering**: The animal is drawn at `cy = h * 0.5` (vertical center), but the background has sky occupying 72% of height and ground at the bottom. The animal should sit lower (~65% down) to appear grounded in the scene.

## Fix (single file: `AnimalCanvas.tsx`)

### Store CSS dimensions and use them in the draw loop
- In the `resize` function, store `rect.width` and `rect.height` in refs (e.g., `cssW` / `cssH`).
- In the `draw` function, use these CSS dimensions instead of `canvas.width` / `canvas.height` for all coordinate calculations (center, radius, background, particles, etc.).
- The `clearRect` call still needs to use `canvas.width`/`canvas.height` (or just clear a large rect, since context is scaled).

### Adjust vertical position
- Change animal center from `h * 0.5` to `h * 0.62` so the animal sits on the ground area of the day/night background.

### Files
- **`src/components/games/zoo-keeper/AnimalCanvas.tsx`** — fix coordinate system and vertical position

