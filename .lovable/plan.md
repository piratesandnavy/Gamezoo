

## Diagnosis

Two separate problems:

### Problem 1: Pet species doesn't match collectible
The user's collectible is **Dog** (`game_id: "welcome-gift-dog"`) but their home pet is stored as **fox**. This happened because the pet creation logic in `useHomePet.ts` (line 194) uses `defaultSpeciesForRarity('common')` which returns `'cat'` -- it never looks at the user's collectible. The pet was likely manually changed to fox at some point, but it should have been derived from the collectible.

**Fix:** When creating a new pet, fetch the user's collectible first and use its animal ID as the species. When no collectible exists, fall back to `defaultSpeciesForRarity`. Additionally, fix the existing DB record for user px5 (species: fox -> dog, emoji: 🦊 -> 🐶).

### Problem 2: No "dog" in species-config.ts
`species-config.ts` doesn't have a `dog` entry. When `getSpeciesConfig('dog')` is called, it falls back to `cat`. This means even if the species is corrected to "dog", the pet frame glow, food, toy, and personality will be wrong.

**Fix:** Add a `dog` species config entry.

### Problem 3: Pet not visible
The pet avatar renders at `size={120}` which produces a canvas of `32 * scale` where `scale = Math.max(1, Math.round((120 * 0.5) / 32)) = Math.max(1, Math.round(1.875)) = 2`, so canvas renders at 64x64px. Inside a 160x160px circular container (120+40), this is quite small but should be visible. The pet is positioned at `top: 34%, left: 50%` -- need to verify it's not clipped by the room container. The room uses a 16:10 aspect ratio which at 833px wide would be ~520px tall. The pet at 34% from top = ~177px. This should be visible. Most likely the issue is that with the complex room scene, the pet blends into the background at smaller sizes. Increasing the `size` prop or ensuring contrast would help.

---

## Plan

### 1. Add "dog" to species-config.ts
Add a dog entry with appropriate personality, glow, food (bone/meat), toy, etc.

### 2. Fix pet creation to use collectible species
In `useHomePet.ts`, when creating a new pet (the `else` branch at line 192), first query the user's collectible from the `collectibles` table. Map the collectible's `game_id` (e.g. `"welcome-gift-dog"` -> `"dog"`) to determine the species. Fall back to `defaultSpeciesForRarity` if no collectible.

### 3. Fix existing DB data
Update the user's existing pet record to change species from "fox" to "dog" and emoji from "🦊" to "🐶" to match their collectible. This is a one-time data fix.

### 4. Improve pet visibility
Increase the `size` prop on PetAvatar in PetRoom from 120 to ~140-150, and ensure the container has sufficient contrast (e.g. a subtle backdrop behind the pet).

### Files touched
- `src/components/home-pet/species-config.ts` -- add dog entry
- `src/components/home-pet/useHomePet.ts` -- use collectible for species on pet creation
- `src/components/home-pet/PetRoom.tsx` -- increase pet size for visibility
- DB update: fix existing pet record

