

# Fix Pet Visibility — Positioning Mismatch

## Root Cause
The room's design space is 700×640px, rendered via `paddingBottom: 91.4%`. All furniture elements use **pixel** positioning (e.g. `bottom: 196`), but the pet uses **percentage** positioning (`bottom: '32%'`). On a typical ~448px wide container, `bottom: 32%` = ~131px, which is **below** the furniture at `bottom: 196px`. The pet is literally hidden under the floor/rug/armchair.

## Fix
Change the pet's default position and all `IDLE_POSITIONS` entries from percentage values to pixel values matching the 700×640 design coordinate system.

### `src/components/home-pet/PetRoom.tsx`

**IDLE_POSITIONS** — convert from percentages to pixels:
```typescript
const IDLE_POSITIONS = {
  meditate:      { bottom: 260, right: 80 },
  'brew-tea':    { bottom: 260, right: 50 },
  read:          { bottom: 270, left: 350, transform: 'translateX(-50%)' },
  'watch-sunset': { bottom: 280, left: 322, transform: 'translateX(-50%)' },
};
```

**Default pet position** (~line 1026) — change from `{ bottom: '32%', left: '50%' }` to `{ bottom: 250, left: '50%' }`:
```tsx
: { bottom: 250, left: '50%', transform: 'translateX(-50%)' }
```

This places the pet at ~250px from the room bottom in the 640px design space — well above the furniture line at 196px, roughly at the armchair/rug level where it looks natural.

### Files Changed
| File | Change |
|------|--------|
| `src/components/home-pet/PetRoom.tsx` | Convert pet + idle positions from `%` to `px` values |

