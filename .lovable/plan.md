# Pet System v2 — Birthing, Adoption, Mood Sharing & Pro/Ultra Packs

Six related upgrades to the Home Pet system. All wired to existing tables (`home_pets`, `collectibles`, `zoo_residents`, `zoo_postcards`) with one tiny schema add (`adopted_by` on `zoo_residents`).

---

## 1. Homecoming celebration — fire IMMEDIATELY on win

**Today:** `PetHomecoming` only fires from `GameOverScreen` AFTER its 1.2s freeze-frame + reveal animation, so the user sees the regular "you won" flow first, then the homecoming. It also only fires when the LAST community-service win happens, not when a single pet rescue completes.

**Fix:**

- Detect rescue completion **the instant** `saveSession` resolves a winning session that brings `community_service_remaining` to 0 — bypass the freeze/reveal queue.
- In `GameOverScreen`, the moment the post-save fetch detects `remaining <= 0`, set `phase = 'reveal'` immediately AND mount `<PetHomecoming />` over an opaque backdrop with `z-[200]` so it covers the rank/score card, the achievement popup, and the freeze frame.
- Block the existing reveal animation while `showHomecoming` is true (already partly there at line 524 — extend so the WHOLE result card hides, not just the seizure progress bar).
- Add a `<ShareButton>` on the homecoming card so the user can post the reunion (image of pet emoji + "X is home!" caption) before tapping "Place Home".

---

## 2. One pet per collectible card — provenance + scarcity

**Today:** `awakenCollectible` already enforces "already linked" check (line 440), but `startNewEgg` re-uses the SAME `home_pets` row and rerolls species from any collectible — there is no permanent "this card has been used" mark, so the user can effectively recycle the same card indefinitely.

**Fix — make it real, with consequences:**

- Treat `home_pets.collectible_id` as the **immutable consumed-from card pointer**. Once a pet is born from collectible C, that C is **spent forever** — even if the pet is donated/seized, the card does not return to the pool.
- `startNewEgg` rewrite: instead of reusing the seized pet's row, mark the old `home_pets` row final (already donated/seized → leave it) and **insert a new row** linked to a fresh unused collectible. If no unused collectible exists, the user sees an **Empty Habitat** screen with the "How to get more cards" panel (next section).
- Update `AwakenDialog` to show a "🔒 Used — born as Mooshali" badge on cards already consumed (look up `home_pets.collectible_id` for any pet, including seized/donated, not just active).
- Update `HabitatCarousel.awakenedIds` to actually pull from `home_pets.collectible_id` (today it relies on `(p as any).collectibleId` which is never set on `PetSummary`). Add `collectibleId` to `PetSummary` + `loadAllPets` select.

---

## 3. How to get more animal cards — explainer + new earn paths

**Today:** Cards drop from win achievements (already in `achievements.ts`). There is no in-app explainer — users hit the "no collectibles" wall in `AwakenDialog` and bounce.

**Add a "Where do cards come from?" panel** (rendered inside `AwakenDialog` when `unawakened.length === 0`, and as a small `?` hover on the Habitat row):

```text
🎴 HOW TO GET ANIMAL CARDS

🏆 Win games          — random drop on victory (rarity scales with score)
🎁 Daily Challenge    — top-10 finish = guaranteed card
👥 Referrals          — milestone 3 = uncommon, 10 = rare, 25 = epic
🎯 Achievements       — first-win-of-game card pack
💎 Gem Shop           — buy a "Mystery Egg" pack (50/200/500 gems by rarity)
🤝 Friend Trades (Pro) — gift a card to anyone, once per week
👑 Ultra Card Packs   — monthly guaranteed-rare drop
```

**New mechanism — Mystery Egg Pack (gem shop item):**

- New `gem_store_items` rows (data-only insert via insert tool):
  - Common Egg — 50 gems, 70% common / 25% uncommon / 5% rare
  - Premium Egg — 200 gems, 50% uncommon / 40% rare / 10% epic
  - Legendary Egg — 500 gems, 60% rare / 35% epic / 5% legendary
- Buying inserts a row into `collectibles` with rarity rolled by weights. Existing `GemShop.tsx` purchase flow handles the spend.

**New mechanism — Friend Gifting (Pro/Ultra only — see §6):**

- New table `collectible_gifts` (id, sender_id, recipient_id, collectible_payload jsonb, claimed_at). Creates a one-tap claim link the recipient can redeem. Pro = 1 gift/week, Ultra = unlimited. Out of scope for this PR's UI — schema only so the next iteration plugs it in.

---

## 4. Mood/sticker sharing + persistence + reactive recap

**Today:** Stickers swap instantly when the user taps a feed/play action, then revert after 3s. Rare moods auto-dismiss on tap. The "active sticker" caption is the only surface — no share affordance, no "you missed this" recap.

**Fixes:**

**(a) Hide the sticker roll** when there are zero seen activity stickers AND zero unlocked bond stickers — today an empty-ish gallery still renders an empty header.

- In `PetStickerWidget.tsx` (line 381), tighten the condition: `galleryStickers.length >= 3 || lockedBonds.length > 0`. (Below 3 it's noise.)

**(b) Make moods/stickers last and be shareable:**

- Add a small `<Share2 />` icon button on the sticker tile (current display + StickerViewer modal). Tapping fires `navigator.share` with a generated PNG (reuse the `domtoimage` pattern from `PetStickerWidget`'s sticker export) plus copy: `"{Pet} is feeling {mood} on GameZoo 🎮 {url}"`.
- Bump rare-mood persistence: today `currentRareMood` clears on dismiss and `RareMoodEvent` overlay disappears. Instead, on dismiss, set `home_pets.next_rare_mood` to a small TTL marker (e.g. store `current_rare_mood_until = now() + 6 hours` — new column) so the rare-mood sticker keeps showing in the widget for 6h after the cinematic ends, giving the user multiple chances to share.

**(c) "Welcome back — here's what you missed" reactive recap:**

- New `mood_log` jsonb column on `home_pets` (or reuse `rare_mood_log` array — just add `mood_changes` separately). On every `loadPet`, push `{ mood, at }` into the log, capped at 20.
- When the user opens the widget after >2h away, render a one-time toast at the top of `PetStickerWidget`:
  ```text
  💭 While you were gone…
  Mooshali shifted from soft → fierce → dreamy ✨
  [ See it ] [ Share ] [ Dismiss ]
  ```
- "See it" replays the rare-mood overlay if the most recent mood change was rare. Reactive, not time-scheduled — fires only because the user just opened the app.

---

## 5. Locked Mystery action — the Pro/Ultra activity packs

**Today:** The `🔒 ???` button just shows a teaser dialog ("You will know when you or your pet has a new skill"). Dead end.

**Plan — turn it into the entry point for activity packs:**

The Mystery button becomes a **"Special Activities" launcher** with tier-gated content:

```text
┌───────────────────────────────────────┐
│  ✨ SPECIAL ACTIVITIES                │
│                                       │
│  FREE (always available)              │
│   🍖 Feed · 🎾 Play · 🛁 Bathe · 💤 Rest │
│                                       │
│  PRO PACK ($4.99/mo) ⭐               │
│   🎂 Birthday Party  (+30 happy, sticker) │
│   📸 Photo Shoot    (PNG postcard export) │
│   🎁 Surprise Gift  (+random rare mood)  │
│   🎨 Custom Outfit  (3 cosmetic skins)   │
│                                       │
│  ULTRA PACK ($9.99/mo) 👑             │
│   ✨ Awaken Ritual  (instant rare mood)  │
│   🌈 Aura Burst    (mood for 24h, share) │
│   🏆 Trophy Pose    (animated sticker)   │
│   💎 Gem Spa       (10x stat boost)      │
│   🎴 Card Conjure  (1 free uncommon/wk)  │
└───────────────────────────────────────┘
```

- **Free users** see all of it but Pro/Ultra rows have a glowing 🔒 with "Unlock with Pro/Ultra" → routes to `/subscribe`.
- Each special activity is wired to existing patterns:
  - Birthday Party → +30 happiness + insert one-off `bond-birthday` sticker into seen list.
  - Photo Shoot → trigger `dom-to-image` → `navigator.share`.
  - Surprise Gift / Awaken Ritual → calls `checkRareMood` with forced trigger.
  - Aura Burst → sets `current_rare_mood_until = now + 24h`.
  - Trophy Pose → unlocks `bond-trophy` sticker (one-time).
  - Gem Spa → recovery amounts × 10 for one tap (costs 25 gems even for Ultra to keep the loop rare).
  - Card Conjure → inserts a rolled uncommon `collectible` (Ultra only, weekly cooldown via `localStorage` + `collectibles.earned_at` check).
- Limits enforced client-side first, server-checked on the consequential ones (Card Conjure runs through a new SQL function `conjure_card_for_ultra(_user_id)` that re-checks `subscription_tier = 'ultra'` and the weekly cap).

This converts the dead Mystery button into a **monetization touchpoint** without forcing the upsell.

---

## 6. Adoptable shelter pets + farewell postcard

**Today:** Donated/seized pets sit forever in `zoo_residents` until the original owner pays the fine. Other users see them in `ZooKeeperGame` shelter list but only as decoration.

**Fix — community adoption:**

- Add `adopted_by uuid` and `adopted_at timestamptz` to `zoo_residents` (migration).
- In `ZooKeeperGame` shelter list, every resident (where `original_owner_id !== current_user.id` AND `adopted_by IS NULL`) gets an **[Adopt — 100💎]** button.
- Adoption flow:
  1. Confirm dialog: *"Adopt {name}? They'll join your habitat as a new pet. The original owner will be notified with a farewell postcard."*
  2. Single transaction (new SQL function `adopt_shelter_pet(_resident_id uuid)`):
    - Re-check `adopted_by IS NULL` and `rescued_at IS NULL`.
    - Check adopter has `gems >= 100`, deduct.
    - Set `zoo_residents.adopted_by = adopter_id, adopted_at = now()`.
    - Insert new `home_pets` row for adopter with the resident's species/emoji/rarity, `naming_complete = false`, `is_active = false`, `awakened_at = now()`. **No `collectible_id**` (this pet is not card-bound — adoption is a separate path; see §2 for why this is fine).
    - Insert one final `zoo_postcards` row to original owner: *"💔 {name} was adopted by another player today. They'll be loved — promise."* (use a new `farewell_*` template in `postcard-messages.ts`).
- Adopter immediately enters `NamingCeremony` for the new pet (so they truly own it).
- Original owner's `home_pets` row stays in `seized_at` state — they can no longer redeem (the resident is gone). Surface this in `PetRedemption` with a graceful message: *"Sadly, {name} was adopted by another player. Start a new egg below."* + only the **Start New Egg** action.
- Slot limit still applies to the adopter — if they're full (Free=2, Pro=5, Ultra=∞), the Adopt button shows tooltip "Habitat full — upgrade or release a pet first."

**Postcard cadence**: The farewell postcard is high-priority — push it to the top of the postcard queue and show the bell badge on next app open.

---

## Files

### New

- `src/components/home-pet/SpecialActivitiesDialog.tsx` — the §5 Mystery launcher with Free / Pro / Ultra rows.
- `src/components/home-pet/MoodRecapToast.tsx` — §4(c) "while you were gone" recap.
- `src/components/home-pet/CardSourcesPanel.tsx` — §3 explainer reused in `AwakenDialog` and as a `?` popover on Habitat.
- `src/components/home-pet/AdoptShelterDialog.tsx` — §6 confirm + spend.

### Edits

- `src/components/games/GameOverScreen.tsx` — §1: short-circuit reveal phase when `showHomecoming` is set; mount `<PetHomecoming />` at higher z-index over a full backdrop; pass a Share button.
- `src/components/home-pet/PetHomecoming.tsx` — §1: add `<ShareButton>` row in phase `'button'`.
- `src/components/home-pet/useHomePet.ts` —
  - §2: rewrite `startNewEgg` to insert a new row tied to an unused collectible OR show "no cards left" state instead of recycling.
  - §2: add `collectibleId` to `PetSummary` and `loadAllPets`.
  - §4(b): add `currentRareMoodUntil` state, persist via new `current_rare_mood_until` column.
  - §4(c): track `last_visit` delta and emit `moodRecap` (array of `{mood, at}`) for `MoodRecapToast`.
  - §6: add `loadShelterAdoptable` and `adoptResident` callbacks.
- `src/components/home-pet/PetStickerWidget.tsx` —
  - §4(a): tighten gallery render condition.
  - §4(b): add Share button on active sticker tile.
  - §4(c): mount `<MoodRecapToast />` when applicable.
  - §5: route Mystery button to `<SpecialActivitiesDialog />` instead of the teaser.
  - §6: Show "adopted-by-another" state in `PetRedemption` branch.
- `src/components/home-pet/AwakenDialog.tsx` — §2/§3: badge consumed cards; mount `<CardSourcesPanel />` when empty.
- `src/components/home-pet/HabitatCarousel.tsx` — §2: use real `collectibleId` on `PetSummary` for `awakenedIds`.
- `src/components/home-pet/PetRedemption.tsx` — §6: when the sibling resident is `adopted_by != null`, switch to "Start New Egg only" UX.
- `src/components/games/ZooKeeperGame.tsx` — §6: render Adopt buttons on non-owner residents and wire `<AdoptShelterDialog />`.
- `src/lib/pixel-animals/postcard-messages.ts` (or new `farewell-messages.ts`) — §6 farewell template variants.

### Schema (one migration)

- `ALTER TABLE zoo_residents ADD COLUMN adopted_by uuid REFERENCES auth.users(id), ADD COLUMN adopted_at timestamptz;`
- `ALTER TABLE home_pets ADD COLUMN current_rare_mood text, ADD COLUMN current_rare_mood_until timestamptz;`
- New SQL function `adopt_shelter_pet(_resident_id uuid)` — security definer, deducts gems, swaps ownership, sends postcard.
- New SQL function `conjure_card_for_ultra(_user_id uuid)` — security definer, weekly cap, ultra-only.
- Data inserts (via insert tool, not migration): three new `gem_store_items` rows for Mystery Eggs.

## Out of scope

- &nbsp;
- Cross-player chat on adoption (postcard is one-way).
- Bulk-adoption (one at a time keeps it intentional).
- Visual redesign of `RareMoodEvent` cinematic — only its persistence is changed.