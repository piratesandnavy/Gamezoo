

# Enlarge On-Screen D-Pad Controls for Snake

## Problem
The arrow buttons are a tiny 3×3 grid capped at `max-w-[160px]` with `p-2` padding — too small for comfortable thumb use on mobile.

## Solution
Increase the D-pad size and touch targets without touching the game board:

**`src/components/games/SnakeGame.tsx`** (lines 687–698):

1. Widen the grid: `max-w-[160px]` → `max-w-[220px]`
2. Increase button padding: `p-2` → `p-4`
3. Increase arrow text size: add `text-xl` to each button
4. Increase gap: `gap-2` → `gap-1` (tighter spacing keeps the cross shape compact while buttons themselves are bigger)

This makes each button ~50×50px instead of ~32×32px — a comfortable thumb target — while the grid stays centered below the board.

