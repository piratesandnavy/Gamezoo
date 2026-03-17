

## Plan: Replace Emoji Pet with Pixel Art Sprite from Collectible

### The Problem

The pet currently renders as a single Unicode emoji (e.g. 🦊) via `PetAvatar`. This is a flat, generic glyph with no body, no personality, and no connection to the user's actual collectible. The user has a dog collectible with a hand-crafted 32×32 pixel art sprite — but the pet ignores it entirely.

### The Solution

Replace `PetAvatar`'s emoji rendering with the `PixelAnimal` canvas component already used in the collectible system. The pet's visual identity becomes the actual pixel art sprite tied to the user's `collectible_id` (or matched by species ID from the `pixel-animals` library).

### Architecture

**Data flow:**
1. `useHomePet` already loads `species` (e.g. `"dog"`) from the `home_pets` table
2. The `pixel-animals` library has `getAnimalById(id)` which returns the full `PixelAnimalSprite` for that species
3. Pass the sprite into `PetAvatar` instead of just an emoji

**File changes:**

#### 1. `src/components/home-pet/PetAvatar.tsx` — Major rewrite
- Import `PixelAnimal` from `@/components/collectibles/PixelAnimal`
- Import `getAnimalById` from `@/lib/pixel-animals`
- Look up the sprite via `getAnimalById(species)` — if found, render `<PixelAnimal sprite={sprite} scale={scaleFactor} />` instead of the emoji `<span>`
- Keep the breathing animation (scale pulse), blink system (opacity dim), legendary shimmer ring, and habitat frame glow — all still apply to the canvas element
- Compute `scaleFactor` from the `size` prop (e.g. `size=120` → `scale = Math.round(120 / 32)` = ~3.75, round to 4)
- Fallback: if no sprite found for the species, still render the emoji (backwards compatible)

#### 2. `src/components/home-pet/PetRoom.tsx` — No structural changes
- Line 931 already passes `species`, `emoji`, `rarity` to `PetAvatar` — this continues to work
- The pixel art sprite will now render inside the same positioned container

#### 3. `src/components/home-pet/NamingCeremony.tsx` — Same treatment
- Also uses `PetAvatar` — will automatically get the pixel art upgrade

#### 4. `src/components/home-pet/PetShareCard.tsx` — Same treatment
- Also renders the pet visually — will automatically benefit

### Visual Result

Instead of a flat "🦊" or "🐶" emoji, the pet room will show the full 32×32 pixel art dog (with legs, body, tail, shaded fur) rendered crisp at `image-rendering: pixelated`. The breathing animation, blink dimming, and habitat glow all wrap around the canvas element identically to how they wrapped the emoji.

### What stays the same
- Species config (glow colors, personality text, food/toy emojis) — still driven by `species-config.ts`
- Idle routines, stat rings, item animations, time-of-day scene — all untouched
- The emoji field in the DB — still used as fallback and in text contexts (stat notifications, share card text)

