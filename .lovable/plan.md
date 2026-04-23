# Multi-Pet Rescue Handling (Plan addendum)

When one of N pets is seized/donated, the current code calls `PetRedemption` as a **full-widget takeover** (`PetStickerWidget` returns early at line 108). With multiple pets that's wrong — the user should still be able to play with their other healthy pets while the rescue is in progress for the seized one.

This addendum integrates with the already-approved Phase 2 plan (active/resting carousel, `setActivePetId`, `awakenCollectible`).

---

## 1. Decouple "rescue mode" from "widget takeover"

Today: `if (pet.seizedAt || pet.donatedAt) return <PetRedemption …>` blocks the rest of the UI.

New rule: rescue UI only takes over the widget **when the seized pet is the only pet OR is currently the active pet AND no other healthy pet exists to swap to**. In all other cases, the carousel stays visible, the seized pet shows as a "🚨 At Shelter" tile, and the active pet keeps living its life.

### Auto-promote on seizure

In `useHomePet.loadPet`, when seizure fires (`tier === 'seizure'` branch around line 246):

1. Mark the seized pet `is_active: false` (in addition to existing `seized_at` write).
2. Find the next eligible pet — `is_active = false AND seized_at IS NULL AND donated_at IS NULL`, ordered by `awakened_at ASC`.
3. If one exists, promote it: `is_active: true, last_visit: now()`. Then re-fetch and set `pet` to the **promoted** pet so the widget renders normally with the healthy pet as active.
4. The seizure cutscene (`AnimalPoliceRaid`) still fires — but its dismiss now lands on the new active pet's room, not an empty room.
5. If no healthy pet exists, fall through to current single-pet seizure behavior (full `PetRedemption` takeover).

Same logic applies inside `donatePet` (manual donation) so giving away the active pet auto-swaps to a resting one.

---

## 2. Carousel: shelter tile + locked swap

`HabitatCarousel.tsx` changes:

- A pet with `seizedAt` or `donatedAt` set renders as a **muted tile with a 🚨 / 🏚️ badge** and label `AT SHELTER` / `AT THE ZOO`.
- Tapping a sheltered tile does **not** call `setActivePetId` (that's blocked by the partial-active-pet invariant anyway — you can't "live with" a pet that's not in your care). Instead it opens the `PetRedemption` panel **inline as a dialog** for that specific pet.
- The shelter tile shows a small `💎 fine` chip so the user knows the cost at a glance.

`setActivePetId` already-planned signature gets a guard: if the target pet has `seizedAt` or `donatedAt`, return `{ ok: false, error: 'Pet is at the shelter — pay the fine to bring them home' }` and toast that.

---

## 3. Rescue lockouts (the "limits access" piece)

The user said seizure shouldnt "limit access to existing pets." T

---

## 4. Per-pet redemption dialog

`PetRedemption` already takes `petId/petName/petEmoji/fineAmount/serviceTotal/communityServiceRemaining` as props — it's already pet-scoped, just rendered as a full-page panel today. New wrapper:

- New file `src/components/home-pet/PetRedemptionDialog.tsx` — wraps `PetRedemption` in a `Dialog` so it can be opened for any sheltered pet from the carousel without unmounting the active pet's room.
- After successful redemption (`onFinePaid`/`onServiceComplete`/`onBuyout`) the dialog closes and `loadPet()` + `loadAllPets()` refresh; the redeemed pet appears as a healthy resting tile, ready to be swapped back in.

The "🏚️ empty room" full-widget `PetRedemption` still renders only in the lone-pet case.

---

## Files to add/edit (on top of the already-approved Phase 2 plan)

- **Edit** `src/components/home-pet/useHomePet.ts`
  - In `loadPet` seizure branch: set `is_active: false` on seized pet, auto-promote next healthy pet, re-fetch promoted pet.
  - In `donatePet`: same auto-promote logic.
  - In `setActivePetId`: reject if target is sheltered.
  - Expose `shelteredPets: PetSummary[]` (filter where `seizedAt || donatedAt`) and `isOnProbation: boolean` (computed from `profiles.pet_strikes >= 3 && shelteredPets.length > 0`).
  - &nbsp;
- **Edit** `src/components/home-pet/HabitatCarousel.tsx`
  - Render shelter tile state for sheltered pets with 🚨/🏚️ badge + fine chip.
  - Add red banner row above carousel when `shelteredPets.length > 0`.
  - Disable Awaken tile + tooltip when sheltered pets exist.
  - Tapping a shelter tile opens `PetRedemptionDialog` for that pet.
- **Edit** `src/components/home-pet/PetStickerWidget.tsx`
  - Only render full `PetRedemption` takeover when `allPets.length <= 1` AND active pet is sheltered. Otherwise render normal widget (active healthy pet) + carousel with shelter tiles.
  - Show probation badge near pet name when `isOnProbation`.
- **New** `src/components/home-pet/PetRedemptionDialog.tsx` — dialog wrapper around existing `PetRedemption` for per-pet redemption from the carousel.

## Out of scope

- Reworking `AnimalPoliceRaid` cinematic — still fires once on seizure, just now lands on the auto-promoted pet's room.
- &nbsp;
- Letting other pets "rescue" the sheltered one through gameplay (Phase 3 — Zoo Loans extension).