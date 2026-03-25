# Fix Home Pet: Sprite Positioning & Progression Tracker

## Problems

1. **Pet sprite not inside room window**: The pet avatar (150px + 40px frame + 60px aura = ~250px) is positioned at `top: 34%, left: 50%` which places it over the room scene arbitrarily. The PetAvatar wraps the sprite in a massive aura/frame container that dwarfs the room window (300x260).
2. **No progression tracker**: Users don't know what milestone is next or what it unlocks.

## Changes

### 1. Fix Pet Sprite Size & Position (`PetAvatar.tsx`)

- Reduce the aura container from `size + 60` to `size + 20`
- Reduce the frame border container from `size + 40` to `size + 16`
- Reduce the breathing scale animation from `[1, 1.025, 1]` to `[1, 1.01, 1]` — subtle, not zoomy
- This makes a 120px pet render within ~140px total instead of ~220px

### 2. Position Pet on the Room Floor (`PetRoom.tsx`)

- Change pet default position from `top: 34%` to `bottom: 220px` (just above the rug, on the floor area) (the rug is actually not visible.
- Reduce PetAvatar `size` prop from `150` to `120` so it fits naturally in the room
- Adjust idle routine positions to also use floor-level positioning

### 3. Add Progression Tracker (`PetRoom.tsx`)

- Add a small progression bar at the bottom of the room scene (inside the rounded container)
- Shows current stage and what's needed for the next stage:
  - **Dormant** → "Play 3 games to awaken" with game count progress (X/3)
  - **Awake** → "Use all 4 care actions to unlock Playful" with checkmarks for each used action
  - **Playful** → "7-day login streak to reach Bonded" with streak counter (X/7)
  - **Bonded** → "Max bond achieved ✨" (complete state)
- Styled as a subtle frosted bar matching the room's mood palette, positioned `absolute bottom-2 left-2 right-2`
- Uses the `p.moodBg`, `p.moodBorder`, `p.moodColor` from the time palette for consistency

## Technical Details

`**src/components/home-pet/PetAvatar.tsx`:**

- Shrink aura: `width/height: size + 20` (was `size + 60`)
- Shrink frame: `width/height: size + 16` (was `size + 40`)
- Reduce breathing: `scale: [1, 1.01, 1]`

`**src/components/home-pet/PetRoom.tsx`:**

- Pet position: change from `top: '34%'` to `bottom: '32%'` (lines 1022-1026)
- PetAvatar size: `size={120}` (was 150)
- Idle positions: adjust all to use `bottom` percentages relative to floor level
- Add `ProgressionTracker` component rendered inside the room container
- Tracker reads from `pet.stage`, `pet.gamesPlayedCount`, `pet.allStatsInteracted`, `pet.currentStreak`
- Simple horizontal bar with icon, text, and small progress indicator

**No new files needed** — the tracker is a small inline component within PetRoom.