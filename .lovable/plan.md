

# Wins-Only Pet Redemption with Homecoming Celebration

## Problem
Currently, any game played counts toward community service — wins or losses. The pet should only come home through **wins**, making each victory meaningful. And when the final win happens, there should be an immediate, celebratory "Welcome Home" moment right on the game over screen.

## Design Philosophy (Gen Z Asian appeal)
- **Gacha-style reveal moment**: The pet homecoming uses a dramatic "summoning" animation (golden light burst, sakura/sparkle particles, the pet dropping in from above) — the same dopamine hit as pulling a rare character
- **Emotional reunion dialogue**: Pet says something cute in a speech bubble ("I missed you so much!" / "You came back for me!" / "Let's never be apart again 💕") — kawaii energy
- **Win streak tension**: Progress bar shows on every game over screen when pet is seized, so every loss *hurts* ("0/1 wins — your pet is still waiting…") and every win feels earned
- **Place Pet ceremony**: After the celebration, user taps "Place [Pet] Home" button that triggers a mini animation of the pet entering their room — not just a silent DB update

## Changes

### 1. DB Migration — Add `is_win` column to `game_sessions`

```sql
ALTER TABLE game_sessions ADD COLUMN is_win boolean NOT NULL DEFAULT false;
```

This lets us query wins specifically for community service.

### 2. `src/hooks/use-game-session.ts` — Record win state

Add `isWin?: boolean` to `SaveSessionParams`. Pass it through to the insert call as `is_win`.

### 3. `src/components/games/GameOverScreen.tsx` — Pass `isWin` to session save + show pet progress

- Pass `isWin` to `saveSession` call
- When user has a seized pet with community service remaining, show a **pet status bar** on the game over screen:
  - On **loss**: "💔 [PetName] is still waiting… (X/Y wins needed)" — subtle, guilt-inducing
  - On **win** that completes service: trigger the **Homecoming Celebration** overlay immediately (before the normal result card)
  - On **win** that progresses but doesn't complete: "🎉 One step closer! (X/Y wins)" with the pet doing a happy bounce

### 4. New component: `src/components/home-pet/PetHomecoming.tsx` — The celebration

Full-screen overlay triggered when the final community service win happens:

- **Phase 1 (1s)**: Screen dims, golden light particles gather at center
- **Phase 2 (1.5s)**: Pet sprite drops in with a bounce animation, sparkle burst, triumphant chiptune fanfare
- **Phase 3**: Speech bubble appears: random cute reunion line ("Tadaima!" / "I knew you'd come back!" / "Home sweet home! 💕")
- **Phase 4**: Big "Welcome Home" text + "Place [Pet] in Room" button
- Clicking the button calls `completeRedemption()` and navigates to profile with a confetti burst

### 5. `src/components/home-pet/useHomePet.ts` — Filter by wins only

Update `checkCommunityService` to count only wins:
```sql
.eq('is_win', true)
```

### 6. `src/components/home-pet/PetRedemption.tsx` — Update copy

Change "play X games" to "win X games" everywhere. Update the "Watch & Wait" option to say "win X games" too.

### 7. `src/components/home-pet/AnimalPoliceRaid.tsx` — Update copy

Change "play X games" to "win X games" in the seizure notice.

## Reunion Lines (randomized)

```typescript
const REUNION_LINES = [
  "Tadaima! 🏠", // "I'm home" in Japanese
  "I knew you'd come back for me! 💕",
  "Home sweet home!",
  "You won me back fair and square! 🏆",
  "I missed my room so much!",
  "Promise we'll stay together? 🥺",
  "My hero! ✨",
  "Let's never do that again, okay? 😤💕",
];
```

## Files Changed

| File | Change |
|------|--------|
| DB migration | Add `is_win` column to `game_sessions` |
| `src/hooks/use-game-session.ts` | Accept + save `isWin` param |
| `src/components/games/GameOverScreen.tsx` | Pass isWin to save, show pet progress bar, trigger homecoming |
| `src/components/home-pet/PetHomecoming.tsx` | New — celebration overlay with gacha-style reveal |
| `src/components/home-pet/useHomePet.ts` | Filter community service by wins only |
| `src/components/home-pet/PetRedemption.tsx` | "play" → "win" copy updates |
| `src/components/home-pet/AnimalPoliceRaid.tsx` | "play" → "win" copy updates |

