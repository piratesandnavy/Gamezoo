

## Problem

The search bar section (lines 259–300 in `Index.tsx`) renders search results **above** the input field. When you type, the "Continue Playing" and "Popular Games" sections disappear (they have `!searchQuery` guards), and the results grid pushes the input downward, making it appear to jump below where the popular list was.

## Fix

In the search bar section, move the search results grid **below** the input instead of above it. This keeps the input visually anchored in the same spot while results expand downward.

### Changes in `src/pages/Index.tsx` (lines 259–300)

Reorder the children of the search section `<div>`:
1. Search input (currently lines 275–284) → move to **first**
2. Compact StatsBar (lines 285–287) → keep after input
3. Search results grid (lines 262–274) → move to **after** StatsBar
4. "Show More" button (lines 288–298) → keep last

Also widen the results container to `max-w-none` with full container width (remove the `max-w-md` constraint for the results grid, or break it out of the inner div).

