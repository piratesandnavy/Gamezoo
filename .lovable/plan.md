

## Upgrade the Welcome Gift Reveal Experience

### Problems Identified
1. No sound effects during the reveal sequence — feels flat and anticlimactic
2. No screen shake for dramatic effect
3. "Tap anywhere to continue" is passive — no clear call-to-action to claim the pet
4. No option to name the pet
5. Dismissing doesn't navigate to the profile/collection page

### Plan

#### 1. Add Sound Effects to Each Reveal Phase
Use the existing `game-sounds.ts` Web Audio synthesizer — no external assets needed:
- **Gift appears (glow phase):** Play a suspenseful rising tone (reuse `playShuffle` or create a new `playRevealDrumroll` — a low rumble building up)
- **Card flip:** Play `playFlip()` sound
- **Animal revealed:** Play `playVictory()` for epic/legendary, `playLevelUp()` for rare+, `playScore()` for common/uncommon
- **Confetti moment:** Trigger screen shake via `game-shake` CustomEvent

#### 2. Add Screen Shake
Import `useScreenShake` hook into `AppShell` or directly into `CollectibleReveal`. Dispatch `game-shake` events at the reveal moment — "medium" for common/uncommon, "heavy" for rare+.

#### 3. Replace "Tap Anywhere" with a Naming + Claim Flow
When `phase === 'revealed'`:
- Show an optional name input field below the animal card (placeholder: the animal's default name)
- Show a prominent **"Add to My Collection"** button styled with the rarity color
- Label above: "You got a collectible pet!" 
- Clicking the button:
  - If user entered a custom name, update the collectible's name in the database
  - Navigate to `/profile` (the collection tab) using `useNavigate`
  - Call `clearReveal()`

#### 4. Update Database for Custom Names
The `collectibles` table currently has no UPDATE RLS policy. Add one:
```sql
CREATE POLICY "Users can update own collectible names"
ON public.collectibles FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);
```

#### 5. Files to Modify
- **`src/components/collectibles/CollectibleReveal.tsx`** — Add sounds, shake, naming input, claim button, navigation
- **`src/lib/game-sounds.ts`** — Add a `playRevealDrumroll()` function (building suspense tone)
- **`src/App.tsx`** — Add `useScreenShake` to `AppShell`, apply `shakeClass` to the container div
- **Database migration** — Add UPDATE policy on `collectibles` table

