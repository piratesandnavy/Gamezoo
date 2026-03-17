## Problem 1: Older users have no pet (no collectible)

let's only focus on this problem. The pet badge on Profile only shows if `home_pets` has a row for the user. The pet is only created when the user visits `/home-pet`, and only if they have a collectible. Older users who signed up before the welcome-gift feature have **no collectible and no pet row**, so they see nothing.

**Solution: Auto-create a pet for users without a collectible.** When `useHomePet` finds no collectible, instead of falling back to a default species silently, it should still create the pet using a random common species (cat, dog, hamster, etc.). The Profile page pet badge query already handles the "no row" case gracefully (no badge shown), so once the pet row exists, the badge will appear.

Additionally, the pet should be **lazily created on Profile load** — not just when visiting `/home-pet`. This way older users see the badge without needing to know about the feature first.

### Changes

1. `**src/pages/Profile.tsx**` — In the `useEffect` that fetches the pet, if no `home_pets` row exists, auto-create one using the same logic from `useHomePet` (check collectible first, fall back to random common species). This ensures the badge appears for all authenticated users.
2. `**src/components/home-pet/useHomePet.ts**` — Ensure the "no collectible" fallback path works correctly (it already falls back to `defaultSpeciesForRarity('common')`, which is fine). Extract the pet-creation logic into a shared helper so both Profile and HomePet can use it without duplication.
3. `**src/components/home-pet/species-config.ts**` — Verify all common species used in the random pool (cat, dog, etc.) have entries. Dog was just added; confirm the fallback pool matches available configs.

---

