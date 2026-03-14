

## Fix: Deduplicate search results

**Problem**: When searching, games appear twice — in a dedicated search results block AND in the "ALL GAMES" grid, both driven by the same `searchQuery` state.

**Solution**: Hide the "ALL GAMES" section when `searchQuery` is active, just like TOP 10 CHARTS and CONTINUE PLAYING already do. The search results section (lines 284–310) already handles display during search, so the ALL GAMES grid is redundant.

### Changes

**`src/pages/Index.tsx`**
- Wrap the "ALL GAMES" `<section>` (line 372) with `{!searchQuery && ( ... )}` so it hides when a search is active — matching the pattern used by the other sections.
- This also removes the redundant inline search bar in that section during search, since the hero search bar is already visible.

Single file, ~2-line change.

