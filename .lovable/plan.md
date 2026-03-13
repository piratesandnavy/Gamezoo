

## Plan: Make Sudoku grid fill container width

**Problem**: The Sudoku grid currently sizes itself by height (`height: '100%'`) but doesn't expand to fill available width. On desktop, the container is ~672px wide (`max-w-2xl`) but the grid stays small.

**Fix** (single file: `SudokuGame.tsx`):

Change the grid's inline styles from height-driven to both-dimension-driven, matching how fullscreen mode works:

- On the grid `div` (line 48): change `style` to `width: '100%', maxWidth: '100%', aspectRatio: '1/1'` — remove the `height: '100%'` constraint so the grid expands to fill container width, with aspect-ratio keeping it square.
- The parent flex container (`flex-1 min-h-0`) already handles overflow, so the grid will naturally be capped by the shorter dimension.

This is the same principle as fullscreen mode's `w-auto aspect-square` approach but applied to the inline game layout.

