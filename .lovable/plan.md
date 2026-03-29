# Redesign Home Pet → Sticker-Based Profile Widget

## Overview

Replace the full-page Tamagotchi room (`/home-pet`) with a compact, sticker-centric pet widget embedded directly in the Profile page. The pet becomes a collection of expressive pixel-art stickers representing activities, moods, and emotions — shareable on social media.

## What Changes

### 1. New Component: `PetStickerWidget` (Profile-embedded)

A compact card (~300px tall) that replaces the full PetRoom page. Contains:

- **Active sticker display** — the pet's current state rendered as a sticker (pixel sprite + mood background + caption)
- **Four action buttons** — Feed 🍖, Play 🎾, Bathe 🛁, Rest 💤 — styled as minimal icon buttons in a row beneath the sticker
- **Sticker gallery strip** — horizontal scrollable row of all earned/unlocked sticker thumbnails stickers are not saved on the cloud/database.
- Tapping a sticker opens it full-size with Share/Save options (reuses existing `html-to-image` export logic)

### 2. Sticker Definitions — `sticker-config.ts`

A new config file defining all stickers the pet can have:

**Activity stickers** (4 — one per care action):

- Eating (species-aware food emoji + caption like "Nom nom!")
- Playing (toy emoji + "Living their best life!")  
- Bathing (bubbles + "Squeaky clean!")
- Sleeping (zzz + "Do not disturb")

**Mood stickers** (6 — one per dominant mood):

- Dark, Sharp, Fast, Soft, Fierce, Chaotic (already defined in `mood-config.ts`, reuse `STICKER_BG`/`STICKER_ACCENT`/captions)

**Rare mood stickers** (4):

- Dreamy, Playful Frenzy, Zen, Mischievous (already in `RARE_MOOD_VISUALS`)

**State stickers** (4 — based on care stat levels):

- Hungry (nourishment < 25%), Bored (happiness < 25%), Dirty (cleanliness < 25%), Tired (rest < 25%)

**Stage stickers** (3):

- Awakened, Playful, Bonded

Each sticker: `{ id, caption, emoji, bgColor, accentColor }` — rendered via the same 512×512 template from `PetStickerGenerator`.

### 3. Sticker Rendering Component — `PetSticker.tsx`

A reusable component that renders a single sticker at any scale:

- Takes `stickerId`, `pet` props
- Renders the 512×512 sticker canvas (sprite + background gradient + caption + GAMEZOO branding)
- Supports thumbnail mode (64px) and full-size mode (512px)
- Full-size mode includes Share/Download buttons

### 4. Profile Page Integration

In `Profile.tsx`, replace the small pet badge link to `/home-pet` with the `PetStickerWidget`:

- Positioned after Stats, before Challenges
- The four care buttons trigger `interactStat()` directly (hook used inline)
- When a care action is performed, the active sticker temporarily switches to that activity's sticker (3s), then returns to the current mood sticker
- Sticker gallery shows all mood/activity stickers the user has "seen" (track in `home_pets.seen_stickers` column)

### 5. Remove `/home-pet` Page Route

- Remove/hide `HomePet.tsx` page and its route from `App.tsx`
- Remove/hide `PetRoom.tsx` (keep the full apartment scene if i change my mind)
- Keep `PetAvatar.tsx`, `useHomePet.ts`, `mood-config.ts`, `species-config.ts` — these are reused

### 6. Social Sharing

Each sticker can be shared individually via the existing `html-to-image` → `navigator.share()` pipeline. The full-size sticker view includes:

- **SHARE** button (Web Share API with PNG file)
- **SAVE** button (download PNG)
- Sticker includes GAMEZOO branding watermark

## Files Changed


| File                                              | Action                                                                    |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| `src/components/home-pet/sticker-config.ts`       | **Create** — sticker definitions for activities, moods, states            |
| `src/components/home-pet/PetSticker.tsx`          | **Create** — reusable sticker renderer (thumbnail + full-size)            |
| `src/components/home-pet/PetStickerWidget.tsx`    | **Create** — compact profile widget with sticker + 4 buttons + gallery    |
| `src/pages/Profile.tsx`                           | **Edit** — embed `PetStickerWidget` after StatsBar, update pet badge link |
| `src/pages/HomePet.tsx`                           | **Delete**                                                                |
| `src/components/home-pet/PetRoom.tsx`             | **Delete**                                                                |
| `src/components/home-pet/PetStickerGenerator.tsx` | **Delete** (replaced by `PetSticker.tsx`)                                 |
| `src/components/home-pet/PetShareCard.tsx`        | **Delete** (merged into sticker system)                                   |
| `src/App.tsx`                                     | **Edit** — remove `/home-pet` route                                       |
| `src/components/Navbar.tsx`                       | **Edit** — update pet badge link target                                   |


## Technical Notes

- The `useHomePet` hook remains unchanged — it provides pet state, `interactStat`, `checkAwakening`, etc.
- Sticker rendering reuses the same `html-to-image` (`toPng`) approach at 512×512.
- No database migration needed — `seen_stickers` can be stored in the existing `mutation_traits` JSON column on `home_pets`.
- The naming ceremony still triggers on first visit to Profile if `namingComplete` is false.