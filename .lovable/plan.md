

## Plan: Mood Mutations, Rare Mood Events, and Pixel Art Stickers

Three interconnected features that bring the pet's personality to life visually and socially.

---

### 1. Mood Mutations — Visual Effects on PetAvatar

**New file: `src/components/home-pet/mood-config.ts`**

Define a `MOOD_VISUALS` map for each of the 6 dominant moods:

| Mood | Color Tint (CSS filter) | Aura Glow | Particle Type |
|------|------------------------|-----------|---------------|
| Dark | `hue-rotate(260deg) saturate(1.3)` | Deep purple glow | Floating shadow wisps (▲ shapes, dark purple) |
| Sharp | `hue-rotate(180deg) brightness(1.1)` | Cyan edge glow | Small diamond sparks (◆, cyan) |
| Fast | `hue-rotate(30deg) saturate(1.4)` | Orange streak glow | Speed lines (horizontal dashes, orange) |
| Soft | `hue-rotate(320deg) brightness(1.15)` | Pink/rose glow | Floating hearts/petals (♥, pink) |
| Fierce | `hue-rotate(0deg) saturate(1.5)` | Red pulse glow | Fire embers (●, red-orange) |
| Chaotic | Rainbow cycle via CSS animation | Multi-color shimmer | Mixed random particles |

**Modified: `src/components/home-pet/PetAvatar.tsx`**
- Accept new prop `dominantMood: string | null`
- Apply the mood's CSS filter to the sprite/emoji wrapper
- Render a mood-specific aura behind the pet (radial gradient div with the mood's glow color, pulsing opacity)
- Render 4-6 floating particle elements using CSS keyframe animations (small absolute-positioned divs that drift upward and fade out, recycling every 3-4s)

**Modified: `src/components/home-pet/PetRoom.tsx`**
- Pass `dominantMood={pet.dominantMood}` to PetAvatar (line ~931)

**Modified: `src/components/home-pet/NamingCeremony.tsx`** and **`PetShareCard.tsx`**
- Also pass `dominantMood` to PetAvatar where used

---

### 2. Rare Mood Events

**New file: `src/components/home-pet/RareMoodEvent.tsx`**

A full-screen overlay component (similar to stage celebration) that announces a rare mood discovery.

Rare moods: `Dreamy`, `Playful Frenzy`, `Zen`, `Mischievous`

Each has unique visuals: e.g., Dreamy = floating clouds + starfield, Playful Frenzy = confetti burst + bouncing emojis.

**Logic in `useHomePet.ts`:**
- On `loadPet`, check `next_rare_mood` timestamp from DB
  - If null, schedule one: `now + random(7-12 days)`, save to DB
  - If past due and user visits, trigger the rare mood event
- When triggered:
  - Set a `currentRareMood` state (exposed from hook)
  - Log the timestamp to `rare_mood_log` array in DB
  - Schedule next rare mood (`now + 7-12 days`)
  - Return the rare mood name so `HomePet.tsx` can show the overlay

**Modified: `src/pages/HomePet.tsx`**
- Import `RareMoodEvent`
- Render overlay when `currentRareMood` is set
- Dismiss on tap (same pattern as stage celebration)

---

### 3. Pixel Art Sticker Generation

**New file: `src/components/home-pet/PetStickerGenerator.tsx`**

A modal component that generates a 512x512px sticker image.

**Sticker layout (512x512):**
- Background: solid color derived from mood (or soft gradient)
- Center: the pet's `PixelAnimal` sprite rendered at `scale=12` (384px) — crisp pixelated
- Bottom: mood-based caption text in pixel/display font (e.g., "Thriving ✨", "Dark Mode 🌑", "Speed Demon ⚡")
- Border: 8px rounded with mood accent color

**Caption mapping:**
- Dark → "{Name} is Lurking 🌑"
- Sharp → "{Name} is Focused 🎯"  
- Fast → "{Name} is Zooming ⚡"
- Soft → "{Name} is Thriving ✨"
- Fierce → "{Name} is Raging 🔥"
- Chaotic → "{Name} is Unhinged 🌀"
- Dreamy (rare) → "Rare Mood Caught 🌸"
- Playful Frenzy (rare) → "Frenzy Mode 🎉"

**Sharing:** Uses `html-to-image` (already installed) to convert the sticker div to PNG. Offers download and native share.

**Integration:**
- Add a "Sticker" button in the PetRoom UI (near the existing share button) or as a tab in the share card modal
- When a rare mood triggers, auto-generate a commemorative sticker and offer it

---

### Files Summary

| File | Action |
|------|--------|
| `src/components/home-pet/mood-config.ts` | New — mood visual definitions |
| `src/components/home-pet/PetAvatar.tsx` | Edit — add mood tint, aura, particles |
| `src/components/home-pet/PetRoom.tsx` | Edit — pass dominantMood prop |
| `src/components/home-pet/PetShareCard.tsx` | Edit — pass dominantMood prop |
| `src/components/home-pet/NamingCeremony.tsx` | Edit — pass dominantMood prop |
| `src/components/home-pet/RareMoodEvent.tsx` | New — rare mood overlay |
| `src/components/home-pet/PetStickerGenerator.tsx` | New — 512x512 sticker modal |
| `src/components/home-pet/useHomePet.ts` | Edit — rare mood scheduling logic, expose currentRareMood |
| `src/pages/HomePet.tsx` | Edit — wire up rare mood overlay + sticker button |

