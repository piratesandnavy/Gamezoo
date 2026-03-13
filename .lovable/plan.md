

## Push The Rock — Desktop/Fullscreen Layout Improvements

**Problem**: The 40x20 grid map and controls are too small on desktop and fullscreen. Mobile is fine as-is.

**Approach**: Apply responsive scaling so the map and controls grow on larger screens while keeping mobile unchanged.

### Changes (single file: `PushTheRockGame.tsx`)

1. **Map container**: Remove the `maxWidth: 800` cap and replace with responsive classes — keep current size on mobile, allow full width (up to ~1200px) on `md`+ screens.

2. **Rock indicator**: Scale from `w-2.5 h-2.5` (mobile) to `w-4 h-4` on `md`+ so it's visible on the larger map.

3. **D-pad controls**: Scale from `w-20 h-20` (mobile) to `w-28 h-28` on `md`+, with larger arrow icons (`w-5 h-5`).

4. **Push button**: Increase padding on `md`+ (`md:px-12 md:py-6 md:text-base`).

5. **Stats bar & bomb warning text**: Bump from `text-xs` / `text-[10px]` to `md:text-sm` for readability.

6. **Bomb rule box**: Allow wider max-width on desktop (`md:max-w-md`).

All changes are purely CSS/class adjustments — no logic changes needed.

