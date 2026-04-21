# GameZoo Improvement Bundle

Four independent improvements grouped into one plan. You can approve all or pick which to ship.

---

## 1. Fullscreen-only Challenge button on Game Over

**Problem:** In fullscreen mode, the Result Card lets users restart but not challenge a friend without exiting fullscreen first (the regular challenge button under the board is hidden).

**Change:**

- `src/components/games/ResultCard.tsx` — accept new optional `isFullscreen?: boolean` prop. When `true`, render an extra "Challenge a Friend" button in the action stack (uses the same share/challenge flow as `ChallengeButton.tsx`).
- `src/pages/GamePage.tsx` and any other host that renders `ResultCard` — pass the existing `isFullscreen` flag down.
- Hidden in normal mode — no duplication with the under-board challenge button.

---

## 2. More Emotional Weight When Pet Is "Outside"

**Problem:** When the pet has been seized/donated to the shelter, leaving the pet-return game (LootLabyrinth / RedemptionRun / etc.) is currently consequence-free. We want to amplify the pull to bring them home.

**Changes in `src/components/home-pet/`:**

- **Persistent "missing pet" mood across the platform** while pet is in shelter:
  - Extend `useHomePet.ts` with a `petAway: boolean` state derived from the pet record's status.
  - In `PetStickerWidget.tsx`: when `petAway`, replace the pet sprite with a sad silhouette, dim the widget, and add a low-opacity "MISSING" stamp + small countdown/fine display.
  - In `Navbar.tsx` pet badge: same sad silhouette + slow pulsing red dot until pet is returned.
  - On Profile page: a thin sticky banner (above StatsBar) — *"🐾 [PetName] is still at the shelter. Bring them home."* with a CTA. Persists on every page until resolved.
- **Big-fuss "First Win" celebration** when the user finally rescues the pet:
  - In `PetHomecoming.tsx` (or new `PetTriumphantReturn.tsx`): on the rescue success event, fire a full-screen takeover — confetti burst (`src/lib/confetti.ts`), pet sprite scaled 3x with bounce-in spring, captioned banner *"[PetName] IS HOME!"*, ambient cheer SFX (procedural via `src/lib/game-sounds.ts`), and award a "Reunion" sticker to the pet's sticker gallery.
  - The takeover blocks for ~3s, then transitions back to the normal Profile with the pet visibly happier (boosted mood for 24h).
- **"Pay the fine instead" path** (skip the rescue minigame):
  - In `PetRedemption.tsx`: add a secondary action *"Pay Fine — 800 gems"* (price tunable; show a gem-cost preview).
  - Wire to `gem-store.ts` — debit gems, mark pet as returned, fire the same homecoming celebration as a successful game-rescue. If insufficient gems, show the gem shop modal.
  - Telemetry: increment a new column on the pet record so we can see how many users buy out vs play out.

---

## 3. Tiered Pet Mood Animation System (rarity progression)

**Goal:** Common pets get cheap CSS animations; Epic/Legendary get richer sprite animations as a collector flex.

**Changes:**

- **Tier 1 — CSS transforms (default for all pets, especially Common/Uncommon/Rare):**
  - Update `PetAvatar.tsx` to add `@keyframes` driven idle animations chosen by current mood: `breathe`, `hop`, `sway`, `wiggle`, `droop`. These apply to the existing 32×32 `PixelAnimal` sprite via CSS `transform` only — no new assets.
  - Mood emoji overlay (already partially there via `MoodParticles.tsx`) stays.
  - Add keyframes to `src/index.css` under a `pet-anim-*` namespace.
- **Tier 2 — Two-frame sprite swap (unlocked for Epic):**
  - Extend `src/lib/pixel-animals/types.ts` to allow an optional `framesAlt?: PixelAnimalSprite['pixels']` second frame (blink/mouth-open/squish).
  - Update `PixelAnimal.tsx` to swap between `pixels` and `framesAlt` every ~400ms when `framesAlt` is provided.
  - For now, only `epic.ts` and `legendary.ts` sprites get a second frame populated (artist-driven, ship empty fallback so Tier 1 still works).
- **Tier 3 — Mood spritesheets (unlocked for Legendary):**
  - Add optional `moodSheets?: Record<MoodKey, string[][]>` (4–8 frames per mood) to the sprite type.
  - When present, `PixelAnimal.tsx` runs `steps(N)` animation cycling frames for the active mood (idle/happy/eating/sleeping).
  - Falls back gracefully to Tier 2 → Tier 1 if frames aren't authored yet.
- **Engagement-based unlock (optional v2 hook):**
  - In `useHomePet.ts`, expose a `moodTier: 1 | 2 | 3` derived from rarity + engagement (e.g., Epic auto-Tier 2; Legendary auto-Tier 3; Rare upgrades to Tier 2 after 30 days of daily care). For this ship, base it purely on rarity — engagement gating can come later.

---

## Files touched

- `src/components/games/ResultCard.tsx` (#1)
- `src/pages/GamePage.tsx` (#1 — pass fullscreen flag)
- `src/components/home-pet/useHomePet.ts` (#2, #3)
- `src/components/home-pet/PetStickerWidget.tsx` (#2)
- `src/components/home-pet/PetRedemption.tsx` (#2 — pay-fine option)
- `src/components/home-pet/PetHomecoming.tsx` (or new `PetTriumphantReturn.tsx`) (#2)
- `src/components/Navbar.tsx` (#2 — sad silhouette badge)
- `src/pages/Profile.tsx` (#2 — missing-pet sticky banner)
- `src/components/home-pet/PetAvatar.tsx` (#3)
- `src/components/collectibles/PixelAnimal.tsx` (#3)
- `src/lib/pixel-animals/types.ts` (#3)
- `src/index.css` (#3 — `pet-anim-*` keyframes)
- `src/lib/gem-store.ts` (#2 — debit fine)
- New migration: add `away_since` (timestamp) and `returned_via` ('game' | 'fine') columns to `home_pets` for telemetry + sticky-banner state. (#2)

## Out of scope (for this ship)

- Authoring the actual Epic/Legendary alt-frames or mood spritesheets — code is ready, art lands later.
- Engagement-based mood-tier upgrades (rarity-only for now).
- Reworking the rescue minigames themselves.

Approve all threeOnly #1 (fullscreen challenge)Only #2 (pet pain + pay fine)Only #3 (tiered pet anims)