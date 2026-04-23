

# Habitat Carousel Polish + Awaken Phase 2

Three improvements to the Habitat carousel on the Profile page.

---

## 1. Active pet identity card

Above the carousel, show a one-line identity strip for the **active** pet so you instantly know who is "in the room":

```text
┌──────────────────────────────────────────────┐
│ [sprite]  Whiskers                           │
│           Cosmic Cat · RARE · Bond Lv 3      │
└──────────────────────────────────────────────┘
```

- Rendered in `HabitatCarousel.tsx`, only when `pets.length >= 2` (same gate as the carousel itself).
- Uses `PixelAnimal` for the sprite, `getAnimalById(species)?.name` for the species display name (fallback to the raw species id), `RARITY_CONFIG[rarity]` for the colored rarity chip + glow, and `bondLevel` from `PetSummary`.
- If the active pet is "Away" (seized/donated), show a muted "AT THE ZOO" tag instead of the bond level.

---

## 2. Loading + optimistic swap

Tapping a resting pet currently waits for two round-trips (`update` → `update` → `loadPet`) with no feedback. Fix:

- **Optimistic UI**: immediately mark the tapped pet as active in local `allPets` state and show the new identity strip, before the DB call resolves.
- **Per-tile spinner**: while the swap is in flight, show a small spinner overlay on the tapped tile and disable all other tiles. Track a `swappingId: string | null` state in `HabitatCarousel`.
- **Rollback on error**: if `setActivePetId` throws, revert the optimistic state and toast "Couldn't swap pet — try again".
- **Hook change**: `setActivePetId` in `useHomePet.ts` returns `Promise<{ ok: boolean; error?: string }>` instead of `void` so the carousel can react to failure.

---

## 3. Awaken Soon → Awaken Collectible (Phase 2)

Replace the dead "Awaken Soon" tile with a real entry point.

### Eligibility (client-side check)

A collectible is **awakenable** when ALL of:
- It is NOT already linked to a `home_pets` row (`collectible_id` foreign key).
- Slot capacity is available based on tier:
  - Free: 2 total pets
  - Pro: 5 total pets
  - Ultra: unlimited
- User has enough gems for the rarity cost: Common 50 / Uncommon 100 / Rare 250 / Epic 500 / Legendary 1000.

### UX flow

1. **Tile state** in carousel changes from "Awaken Soon" to "**+ Awaken**" (active button) when the user has at least one un-awakened collectible AND a free slot. Otherwise it stays muted with a tooltip explaining why ("Slots full — upgrade to Pro" / "No collectibles yet").
2. **Tap → `AwakenDialog`** (new component, modal):
   - Lists every un-awakened collectible as a grid card: pixel sprite, name, rarity chip, gem cost, "Awaken" CTA.
   - Header shows current slot usage `(2 / 5)` and current gem balance.
   - Cards the user can't afford or that exceed slots show as disabled with the reason.
3. **Confirm → `awakenCollectible(collectibleId)`** (new method on `useHomePet`):
   - Re-validates slots + gems server-side via fresh queries (race safety).
   - Deducts gems via `profiles.gems` update.
   - Inserts a new `home_pets` row with `collectible_id` set, `species`/`rarity`/`emoji` derived from the collectible (using the same `game_id`-suffix derivation already used by `create-pet-helper.ts`), `is_active: false`, `naming_complete: false`, `awakened_at: now()`.
   - Calls `loadAllPets()` so the new pet appears in the carousel as a "Resting" tile.
   - Returns `{ ok, error? }`; dialog shows toast and closes.
4. **Naming**: tapping the new resting pet to make it active will trigger the existing `NamingCeremony` automatically (because `naming_complete` is false), which already routes through `PetStickerWidget`.

---

## Schema fix (required, blocking)

The legacy `home_pets_user_id_key` UNIQUE constraint on `user_id` is still in place from before multi-pet support. Phase 1 added the partial unique index on `is_active` but left the old one — any second pet insert will fail with a duplicate-key error. New migration:

```sql
ALTER TABLE public.home_pets DROP CONSTRAINT IF EXISTS home_pets_user_id_key;
```

---

## Files

- **New** `src/components/home-pet/AwakenDialog.tsx` — modal grid of un-awakened collectibles with cost, slot, and gem checks.
- **Edit** `src/components/home-pet/HabitatCarousel.tsx` — add identity strip header, loading/optimistic swap, replace "Awaken Soon" tile with eligibility-aware "+ Awaken" button that opens the dialog.
- **Edit** `src/components/home-pet/useHomePet.ts` — return `{ok, error}` from `setActivePetId`; add `awakenCollectible(collectibleId)` method that handles validation + gem deduction + insert; expose `unawakenedCollectibles` (collectibles whose id is NOT in `allPets[].collectibleId`) and `slotLimit` derived from `user.subscriptionTier`.
- **Edit** `src/components/home-pet/PetStickerWidget.tsx` — pass `awakenCollectible`, `unawakenedCollectibles`, `slotLimit`, and `userGems` props down to `HabitatCarousel`.
- **New migration** dropping `home_pets_user_id_key`.

## Out of scope

- Genre-affinity bonuses, Zoo Loans, mastery (PB ≥ 70%) gate — saved for Phase 3.
- Awaken animation cinematic — minimal toast for now.
- Slot-upgrade upsell beyond a tooltip.

