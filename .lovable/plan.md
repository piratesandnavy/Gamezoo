# Zoo Keeper REBORN — "Pocket Zoo: Tiny Worlds"

A complete reimagining inspired by **Murakami's flat-pop bursts**, **Studio Ghibli's quiet wonder**, **Tamagotchi's no-effort joy**, and **Animal Crossing's "just hang out" energy**. Less death-timer, more living diorama you peek into between subway stops. keep the existing version of zoo keeper too. make a new game "Zoo Keeper REBORN"

The current game is a 4-stat survival meter with one animal staring at you until it "starves." That's a chore. The new version is a **side-scrolling pocket zoo** with **multiple animals roaming**, **micro-interactions everywhere**, and **a one-tap "Take Home" button** that hands the animal directly to the Home Pet system.

---

## The Big Vibe Shift


| Today                             | Reborn                                                                   |
| --------------------------------- | ------------------------------------------------------------------------ |
| 1 animal staring at you           | 3-6 animals strolling a parallax zoo                                     |
| 4 ring meters dominate UI         | Animals show mood through *behavior* (limping = hungry, grey aura = sad) |
| "Feed → wash → play → sleep" loop | Tap any animal → contextual action floats up from them                   |
| Dies if you ignore it             | Wanders to shelter if neglected (no death — Ghibli-soft)                 |
| Ends at game over                 | Endless zoo. Score from "Joy minutes"                                    |
| Pro animals locked behind grid    | Pro animals appear as *visiting guests* in your zoo, with a 30s preview  |


---

## The Scene — what you see (390×754 viewport)

```text
┌──────────────────────────────────────┐
│ 🦒 Pocket Zoo · Day 3       💎 145  │  ← thin top bar
├──────────────────────────────────────┤
│ ☁️       ☁️         🎈    ☁️         │
│   ╱──╲            ╱─╲              │  ← parallax sky (slow)
│  Ferris wheel turns slowly         │
│ ──────────────────────────────────  │
│   🌳  🌳     🎪      🌴            │  ← mid layer (scrolls slow)
│                                    │
│   🐼 🍃    🐰💨      🐧 💧          │  ← ANIMALS strolling
│   ──── path ────────────           │
│                                    │
│  🌸  pebbles · grass · puddle      │  ← foreground (scrolls fast)
└──────────────────────────────────────┘
[ tap an animal to interact ]
```

- **Horizontal scroll**: drag left/right to pan the zoo (or auto-pans slowly).
- **3 parallax layers** (sky, mid, ground) made from CSS gradients + emoji + a few SVG shapes — zero new assets needed for v1.
- **Animals** walk along the path using existing `AnimalCanvas` sprites; they pick a destination, walk to it, idle, pick another. Pure RAF + refs (per project rules).
- **Day/night tint**: a slow 5-min cycle adds a warm sunset → dusk → dawn overlay. Pure ambient, no gameplay impact.

---

## How you play (the no-effort core)

1. **Tap an animal** → a radial menu blooms from it: 🍖 🛁 🎾 💤 + ✨ (special) + 🏠 (take home).
2. The right action is **the one with the floating need bubble** above the animal (e.g. animal shows 🍖💭 = hungry). One-tap, done. +1 Joy.
3. **Joy ticks up over time** as long as animals look content. Joy = score. No game over — just slow Joy decay if you ignore everyone.
4. **Drag to pan**, pinch/double-tap to zoom on a single animal (cinematic close-up = full AnimalCanvas).
5. **Long-press an animal** → "🏠 Take Home" → handed to Home Pet system as a new awakened collectible (uses the same one-card-per-pet rule from Pet System v2).

That's the loop. You can play 30 seconds or 30 minutes; both feel right.

---

## Animal AI — the magic that makes it feel alive

Each animal has a tiny state machine running at ~10fps via RAF:

```text
states: WANDER → IDLE → NEED → REACT → WANDER

WANDER: walk toward random target on path (lerp x position)
IDLE  : 2-5s pause; play one of [look_around, sit, stretch, sniff]
NEED  : after ~25-60s without care, raise a 💭 bubble above head
REACT : on user action — eat/wash/play/sleep mini-animation (1-2s)
```

- Bubbles use the existing emoji set; floats up with a soft bounce (`y: [-5, -15, -10]`).
- Animals never die. After 3 minutes of need + no help, they **walk to the shelter gate** and a postcard arrives ("🐧 Penguin moved to the shelter — visit anytime!"). Pure Ghibli.
- Animals occasionally interact with each other: 🐰 nuzzles 🐼, 🦊 chases 🐧 (cosmetic only, +Joy bonus when spotted).

---

## The "Take Home" bridge — the killer feature

The **🏠 button** on the radial menu is the single most important addition. It collapses the wall between Zoo Keeper and Home Pet:

- Free users: take 1 animal home per day. Confirms with: *"Take Mr. Penguin home? You'll receive him as an awakened pet."*
- On confirm: insert a `collectibles` row (rarity = animal's tier) → insert a `home_pets` row linked to it (using existing `startNewEgg` path, modified to accept a seeded species) → toast "🏠 Penguin is on his way home!" → optional one-tap "Open Home Pet" link.
- The taken animal **walks off-screen waving** before vanishing from the zoo. Replaced by a fresh visitor within 10s.
- Pro = 3 take-homes/day. Ultra = unlimited.

This is the Tamagotchi pipeline: come for the zoo's chill vibe, leave with a new family member.

---

## Special activities — the sparkle moments

Tappable world events that spawn every 30-90s, signaled by a soft chime + visual cue:


| Event                       | Visual                                             | Reward                                |
| --------------------------- | -------------------------------------------------- | ------------------------------------- |
| 🎪 **Festival Day**         | Confetti rains; all animals dance                  | 2× Joy for 30s                        |
| 🌧️ **Rain Shower**         | Animated rain layer; clean stat for all auto-fills | +5 gems                               |
| 🦋 **Butterfly Flock**      | Tap to scatter them                                | Unlocks "🦋" sticker                  |
| 🌟 **Shooting Star** (rare) | Tap the star within 2s                             | Random uncommon collectible card      |
| 🎂 **Animal Birthday**      | One animal wears the party hat                     | Unlock that animal's birthday sticker |
| 🚚 **New Visitor Arrives**  | Truck rolls in; door opens                         | Brief preview of a Pro animal (30s)   |


Pro/Ultra unlock a richer event pool: **🌅 Sunrise Yoga** (all animals stretch), **🎨 Paint Day** (animals get color outfits), **🏆 Zoo Award** (random animal gains permanent crown).

---

## Score & rewards (calm but real)

- **Joy** = score, ticks up 1/sec when ≥3 animals are content, +bonus from event taps.
- Hooks into the existing Onboarding Ladder economy:
  - `scoreToGems: 80`, `baseXP: 12` (mid-puzzle tier — chill but rewarding).
  - First "Take Home" / day = +20 gems via `MotivationReceipt`.
  - Catching a 🌟 shooting star = direct collectible drop.
- Daily gem cap from `economy.ts` still enforced (kills grinding).
- "End session" is user-driven (Back button). The current `onGameOver` fires when user exits, posting their session Joy as the score.

---

## Shop & cosmetics — make YOUR zoo

Replaces the current "Accessories" tab with **Zoo Décor Shop**:

- **Animals wear** accessories (existing `gem_store_items` rows reused — top hat, crown, sunglasses, etc).
- **NEW: Zoo Skins** (50–500 gems each):
  - Tropical (palms, lagoon)
  - Snowy (drift snow, igloo gate)
  - Cherry Blossom (pink rain, lanterns) — *Murakami nod*
  - Cyber Zoo (neon grid, holograms) — Ultra only
- Equipped skin swaps the gradient + a few decorative emojis. Cheap to build, huge perceived value.

---

## Shelter — same gentle home, now strollable

Tap the 🏚️ gate at the right edge of the zoo to walk into the shelter (same scene, dimmer palette). Rendered inline, no modal. Reuses the v2 `AdoptShelterDialog` pattern: tap any resident → adopt for 100💎 → walks back to your zoo. Owners visiting their own pets see the existing reunion animation.

---

## Files

### New

- `src/components/games/zoo-keeper/PocketZoo.tsx` — the new scene container (parallax, day/night, scroll, event spawner).
- `src/components/games/zoo-keeper/ZooAnimal.tsx` — single animal entity (state machine, walk/idle/need/react, radial menu trigger).
- `src/components/games/zoo-keeper/RadialActionMenu.tsx` — the bloom menu (5 actions + Take Home).
- `src/components/games/zoo-keeper/ZooEvents.tsx` — special-event spawner & visual layer.
- `src/components/games/zoo-keeper/ZooSkin.tsx` — pluggable skin component (tropical / snowy / blossom / cyber).
- `src/components/games/zoo-keeper/TakeHomeDialog.tsx` — confirm + wire to `useHomePet.adoptIntoHome(species, rarity)`.
- `src/lib/zoo-keeper/animal-ai.ts` — pure state-machine reducer (`tickAnimal(animal, dt) → animal`).
- `src/lib/zoo-keeper/zoo-config.ts` — animal pool, event weights, decor catalog.

### Edits

- `src/components/games/ZooKeeperGame.tsx` — gut the stat-ring layout; render `<PocketZoo />` instead. Keep header + score + difficulty. Keep accessory load logic. Drop death/revive entirely (replace with "shelter walk-off"). Hook `onGameOver` to fire on user back-press with current Joy as score.
- `src/components/home-pet/useHomePet.ts` — add `adoptFromZoo(species, rarity)` helper that mints a collectible row + new home pet (mirrors the existing `adoptResident` flow but seeded by zoo, no shelter resident needed).
- `src/lib/games-data.ts` — bump Zoo Keeper's `scoreToGems: 80, baseXP: 12, heroImage` (point to existing zoo image asset).

### Schema (one tiny migration)

- `gem_store_items` data inserts: 4 zoo skins (tropical / snowy / blossom / cyber) with `sub_category = 'zoo_skin'`.
- New table optional, **not for v1**: `zoo_take_home_log (user_id, day, count)` to enforce daily caps. v1 uses `localStorage` cap with server-side check on `home_pets` insert (count today's `awakened_at` rows where `metadata->source = 'zoo'`).

### Out of scope (Phase 2)

- Multiplayer (visitors from other players' zoos).
- Building/placement mode (rearrange the zoo).
- Voice/sound for each animal.
- Achievements specific to the new events (hooks ready, definitions later).

---

## Why this works

1. **No effort, deep play**: tap-to-help is the only required gesture. Everything else is ambient.
2. **It looks alive**: parallax + walking sprites + day/night = perceived production value far above implementation cost.
3. **It feeds the rest of the app**: every session can convert a visitor into a Home Pet — this is the platform's most valuable conversion loop.
4. **It honors the brand**: neon-arcade dark theme + Murakami pop bursts + Ghibli warmth = a unique aesthetic no other Tamagotchi-style game owns.
5. **It's killable in scope**: ~6 small components, one game file rewrite, zero new tables. Buildable in one focused pass.