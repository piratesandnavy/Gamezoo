

# Three Features: iOS Install Tutorial, Share Card Fix, Pet Action Animations

## Part 1 — iOS Install Full-Screen Tutorial

**Problem**: The current iOS install banner is a tiny bottom toast with text-only steps. Users struggle to follow.

**Solution**: Make the banner clickable. On tap, expand to a full-screen modal overlay with a visual tutorial.

### Implementation
- **`src/components/InstallBanner.tsx`**: Add `expanded` state. The small banner becomes the collapsed view; clicking it sets `expanded = true`.
- **Expanded view**: A full-screen `fixed inset-0 z-[999]` dark overlay with:
  - A mock Safari toolbar illustration at the bottom showing where the Share button is
  - An animated pulsing arrow pointing at the Share icon position
  - Step-by-step cards (3 steps) with large icons and bold text
  - Each step highlights with a numbered circle and descriptive text
  - A "Got it" dismiss button
- Use Framer Motion for the expand/collapse transition and pulsing arrow animation
- The arrow points downward toward the Safari share button area (bottom-center of screen)

### Files modified
- `src/components/InstallBanner.tsx`

---

## Part 2 — Share Card (ResultCard) Not Rendering

**Problem**: `ResultCard` is imported in `GameOverScreen.tsx` but never actually rendered in the JSX. The share moment after game completion is missing.

**Fix**: Add `<ResultCard>` to the reveal phase in `GameOverScreen.tsx`, between the score display and the consumable prompts (around line 414 where there's empty space). Pass through `gameTitle`, `gameId`, `emoji` (from voice.icon), `score`, `personalBest`, `isWin`, and `statLine`.

### Files modified
- `src/components/games/GameOverScreen.tsx` — render `<ResultCard>` in the reveal phase

---

## Part 3 — Home Pet Action Animations Upgrade

**Problem**: Current `ItemAnimation` in `PetRoom.tsx` is minimal — food shows a single drumstick, play shows a ball sliding side to side, bath shows rising bubbles. Need richer, more cinematic animations.

### New animations (replace existing `ItemAnimation` function):

**Food** (`type === 'food'`):
- Look up the pet's `foodEmoji` from `species-config.ts` (pass species as prop to `ItemAnimation`)
- A bowl emoji (🥣) slides in from the left to center over ~0.4s
- Three food items (species `foodEmoji`) appear above the bowl, then disappear one by one with ~0.6s intervals (eaten)
- After all eaten, bowl slides out to the right over ~0.4s
- Total duration: ~3s (matches existing timeout)

**Play** (`type === 'play'`):
- Ball (🎾) drops from top to vertical midpoint (50%) with a bounce easing
- Bounces to the right side touching ground twice (parabolic arc keyframes)
- Exits off the right edge
- Use Framer Motion `animate` with `y` and `x` keyframe arrays to simulate physics
- Total duration: ~2.5s

**Bath** (`type === 'bath'`):
- An oversized bathtub emoji (🛁) slides in from the left to center over ~0.5s, scaled up to `text-6xl`
- Existing bubble animation repositioned to cluster around/above the tub
- Tub stays for ~8s (visible soak time), bubbles continue floating up
- Tub slides out to the right over ~0.5s
- Increase the `activeItemAnim` timeout for bath from 3000ms to 10000ms in `useHomePet.ts`

### Props change
- `ItemAnimation` needs the pet's species to look up `foodEmoji`
- Update `PetRoom` to pass `pet.species` to `ItemAnimation`
- Import `SPECIES_CONFIG` from `species-config.ts` inside `PetRoom.tsx`

### Files modified
- `src/components/home-pet/PetRoom.tsx` — rewrite `ItemAnimation` with new animations, pass species
- `src/components/home-pet/useHomePet.ts` — change bath timeout from 3000 to 10000

