# 🐾 Multi-Pet Awakening System — Plan

## 🎯 Vision
Transform passive **collectible cards** into living pets the user can awaken, raise, and rotate. The single-pet model evolves into a **personal menagerie** that fuels the GameZoo narrative loop: *Play → Earn Card → Awaken Pet → Bond → Loan to Zoo → Inspire others to play.*

---

## 1. Current State (Recap)
- **Hard-coded 1 pet/user** via `.maybeSingle()` in `useHomePet.ts` and `create-pet-helper.ts`.
- Collectibles sit dormant in the Profile grid with no gameplay function beyond display.
- The Zoo (`zoo_residents`) only receives **seized/donated** pets — a punishment mechanic, not a reward.

---

## 2. Awakening Conditions (Gating)
A collectible card can be **awakened into a pet** when the user meets ALL of:

| Requirement | Why |
|---|---|
| 🎮 **Mastery** — Beat the source game (≥70% of personal best, OR raw 100+ score) | Earn the right; prevents trivial spam |
| 💎 **Gem Cost** — scaled by rarity (Common 50 / Uncommon 100 / Rare 250 / Epic 500 / Legendary 1000) | Real economic sink; deepens gem value |
| 🏆 **Slot Available** — Tier-based capacity | Monetization driver |

### Slot Capacity by Tier
| Tier | Active Pet | Resting Pets | Total |
|---|---|---|---|
| Free | 1 | 1 | **2** |
| Pro ($4.99) | 1 | 4 | **5** |
| Ultra ($9.99) | 1 | ∞ | **Unlimited** |

---

## 3. Active vs. Resting Pets
- **Active Pet** (1 at a time): the one shown in `PetStickerWidget`. Gains/loses stats, can be neglected, sends postcards if seized.
- **Resting Pets**: visible in a new "Habitat" carousel below the active pet. Stats freeze. No decay, no postcards. Swap anytime (free, instant).

This solves the user's core complaint: *"I can't bring my pet back."* — Pets are no longer a single fragile entity. Donating one simply rotates another in.

---

## 4. Narrative Integration
### Genre Affinity (already partially built via `GENRE_MOOD_MAP`)
Each species has a **preferred genre**. When the user plays a matching genre with that pet active:
- 2× rescue progress (toward bringing back seized pets)
- 1.5× stat gain
- Higher rare-mood chance

| Species | Affinity | Bonus |
|---|---|---|
| 🐉 Dragon | Strategy | "Dragon Insight" — extra hint |
| 🦊 Fox | Puzzle | "Cunning" — undo cost halved |
| 🐢 Turtle | Chill | "Patience" — slowmo briefly |
| 🦅 Eagle | Action | "Hawk Eye" — tighter hitbox |

### Zoo Loan System
- Voluntarily **loan** a resting pet to the Zoo for 24h–7d.
- Other players see it in the public Zoo feed.
- Owner earns **gems + a Legendary postcard** per visitor interaction.
- Bridges the lonely Zoo (currently only sad seizures) into a living social space.

### Postcard Frequency Fix
Currently postcards only trigger on **seizure**. New triggers:
- **Daily** if pet is loaned to Zoo (1 postcard/day from a visitor)
- **Weekly milestone** for active pets (bond level ups)
- **Genre affinity moment** ("Your Fox loved that puzzle!")

---

## 5. Schema Changes
```sql
ALTER TABLE home_pets
  ADD COLUMN is_active boolean DEFAULT true,
  ADD COLUMN awakened_at timestamptz DEFAULT now(),
  ADD COLUMN bond_level integer DEFAULT 1,
  ADD COLUMN preferred_genre text;

-- Enforce only one active per user
CREATE UNIQUE INDEX one_active_pet_per_user
  ON home_pets (user_id) WHERE is_active = true;
```

---

## 6. UX Flow
1. User taps a **dimmed collectible card** in Profile → Collection tab.
2. Modal: *"Awaken [Name]? Cost: 250 💎. Requires: Beat Tower Rise."*
3. If conditions met → confetti + new pet joins Habitat as **resting**.
4. User taps Habitat carousel → swap active pet.

---

## 7. Roll-out Phases
- **Phase 1** (foundation): schema + multi-pet fetch + Habitat carousel. Backwards compatible — existing pet becomes the user's first active.
- **Phase 2** (awakening): cost modal + gating logic + Collection tab "Awaken" CTA.
- **Phase 3** (narrative): genre affinity bonuses + new postcard triggers.
- **Phase 4** (zoo loan): voluntary loan flow + visitor interactions + reward postcards.

---

## 8. Why This Matters
- **Retention**: every collectible becomes a future pet → reason to keep playing rare games.
- **Monetization**: slot caps push Free→Pro→Ultra naturally.
- **Narrative cohesion**: Zoo stops being a graveyard, becomes a stage.
- **User pain solved**: no more "I lost my only pet" — the menagerie is forgiving.
