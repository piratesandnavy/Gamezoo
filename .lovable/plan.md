

## Home Pet — Phase 1 Foundation Build

### What We're Building
The core loop of Home Pet: naming ceremony → room with time-of-day lighting → pet with breathing animation and mood states → need system with dot meters → four care interactions with animation sequences. All using emoji fallback (no sprite art needed yet).

This is a new route `/home-pet` — essentially a themed sub-app within GameZoo with its own warm "healing minimal" color palette scoped via CSS variables.

### Architecture Decisions

**Deviations from the document (with reasoning):**
- **Database over localStorage** — Pet state syncs to a `home_pets` table so it persists across devices and ties to the existing auth/collectible system. Timestamp-based meter depletion still works the same way.
- **Web Audio API over Tone.js** — Extend existing `game-sounds.ts` with ASMR-style sounds (soft bloops, bubble pops, singing bowl). No new dependency.
- **Scoped CSS variables** — The healing palette (cream, dusty rose, sage) applies only inside the Home Pet route via a wrapper class, not globally. GameZoo's neon theme stays untouched.

### Implementation Plan (6 tasks, ordered by priority)

#### 1. Database: `home_pets` table + migration
```sql
CREATE TABLE public.home_pets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  collectible_id uuid REFERENCES public.collectibles(id),
  name text,
  species text NOT NULL,
  emoji text NOT NULL,
  rarity text NOT NULL DEFAULT 'common',
  naming_complete boolean DEFAULT false,
  nourishment_value numeric DEFAULT 100,
  nourishment_updated_at timestamptz DEFAULT now(),
  happiness_value numeric DEFAULT 100,
  happiness_updated_at timestamptz DEFAULT now(),
  cleanliness_value numeric DEFAULT 100,
  cleanliness_updated_at timestamptz DEFAULT now(),
  rest_value numeric DEFAULT 100,
  rest_updated_at timestamptz DEFAULT now(),
  feed_today int DEFAULT 0,
  play_today int DEFAULT 0,
  bathe_today int DEFAULT 0,
  rest_today int DEFAULT 0,
  feed_lifetime int DEFAULT 0,
  play_lifetime int DEFAULT 0,
  bathe_lifetime int DEFAULT 0,
  rest_lifetime int DEFAULT 0,
  interaction_day_reset date DEFAULT CURRENT_DATE,
  current_streak int DEFAULT 0,
  best_streak int DEFAULT 0,
  last_visit timestamptz DEFAULT now(),
  room_items text[] DEFAULT '{}',
  rare_mood_log timestamptz[] DEFAULT '{}',
  next_rare_mood timestamptz,
  created_at timestamptz DEFAULT now(),
  UNIQUE(user_id)
);
```
RLS: Users can SELECT/INSERT/UPDATE their own row only.

#### 2. Scoped theme + Home Pet page shell
- New file: `src/pages/HomePet.tsx` — route at `/home-pet`
- Wrapper div applies `.home-pet-theme` class that overrides CSS variables (cream bg, warm shadows, Nunito + Zen Maru Gothic fonts)
- Bottom tab bar with 4 icons (Home, Memories, Room, Pet) — internal tabs, not routes
- Add route to `App.tsx`, add to navbar/game list

#### 3. Naming ceremony
- Full-screen overlay sequence: black → room fade-in → pet arrival (spring animation) → silent pause → "What will you call them?" → name input → "This is their name." button → eye contact moment → game begins
- Runs on first open or when `naming_complete` is false
- Updates `home_pets.name` and `naming_complete` in database

#### 4. Room with time-of-day adaptation
- Room component: cream walls, CSS wood floor, window showing sky based on device time (morning/afternoon/evening/night/late night)
- Radial gradient warm light source from upper right
- Pet habitat frame: circular, 220px, species-colored glow
- Pet rendered as large emoji (96px) centered in frame with breathing animation (`scale: [1, 1.025, 1]`, 3.5s cycle)
- Blink system: every 4-8s, CSS opacity pulse on an overlay

#### 5. Need system with dot meters
- Four needs, each displayed as 5 rounded dots (no numbers)
- Recalculate on mount from timestamps: `elapsed_hours * (100 / depletion_rate)`
- Depletion rates: Nourishment 10h, Happiness 14h, Cleanliness 20h, Rest 18h
- Visual states: Full (glow), Content (solid), Low (pulse + rose), Critical (all pulse, room dims)
- Mood derived from combined needs: Thriving → Happy → Wistful → Wanting → Withdrawn

#### 6. Four care interactions with animations
- Feed: food emoji floats to pet → particle burst → chime → dots fill
- Bathe: bubbles float up → shimmer filter → shake settle → sparkles
- Play: toy appears → pet bounces → toy pops → happiness fills
- Rest: room dims → pet settles → slow breathing → 12s → wake up → room brightens
- Each interaction: +30 to relevant need, max 3 per 8 hours, 1.5s quiet pause after
- Add ASMR-style sounds to `game-sounds.ts`: soft bloop, bubble pop, xylophone tap, singing bowl

### Files to Create
- `src/pages/HomePet.tsx` — main page with tab navigation
- `src/components/home-pet/PetRoom.tsx` — room rendering + time-of-day
- `src/components/home-pet/PetAvatar.tsx` — emoji pet with breathing/blink
- `src/components/home-pet/NeedMeters.tsx` — dot-based meter display
- `src/components/home-pet/CareButtons.tsx` — four interaction buttons + animations
- `src/components/home-pet/NamingCeremony.tsx` — first-open naming sequence
- `src/hooks/use-home-pet.ts` — state management, meter recalculation, streak tracking

### Files to Modify
- `src/App.tsx` — add `/home-pet` route
- `src/lib/game-sounds.ts` — add healing sound functions
- `src/index.css` — add `.home-pet-theme` scoped CSS variables + font imports
- Database migration (new table + RLS)

### What's Deferred to Later Phases
- Sprite sheet system (needs art assets)
- Memory text system
- Sticker generation + share
- Rare mood system
- Room customization / item unlocks
- Weather integration
- Collectible state / awakening transition
- Memories gallery tab content

