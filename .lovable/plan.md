

# Scaling Pet Penalties — Lighter First Offense, Escalating Repeat Offenses

## Problem
Currently, every seizure requires 10 games of community service regardless of offense count. First-time offenders get hit too hard; repeat offenders aren't penalized enough.

## Changes

### 1. `src/components/home-pet/useHomePet.ts` — Scaling community service

Add a function that scales games required based on `petStrikes`:

| Strike # | Fine (gems) | Games Required |
|-----------|-------------|----------------|
| 1st       | 50          | 1              |
| 2nd       | 200         | 3              |
| 3rd       | 500         | 5              |
| 4th+      | 1000        | 10             |

Update `calculateFine` to match the new gem tiers. Add a new `calculateServiceGames(petStrikes)` function returning the scaled game count.

Where seizure happens (~line 208), store the calculated service games alongside the fine so `PetRedemption` can use the correct target instead of hardcoded 10.

### 2. `src/components/home-pet/PetRedemption.tsx` — Use dynamic service target

- Accept a new prop `serviceTotal` (the target number of games, not always 10)
- Replace all hardcoded `10` references with `serviceTotal`
- Progress bar: `((serviceTotal - communityServiceRemaining) / serviceTotal) * 100`
- Counter text: `X / {serviceTotal} GAMES COMPLETED`

Also add an alternative redemption option: **"Watch & Wait"** — user can skip the fine entirely but must play more games (double the normal service). This gives broke players a path back. Shown as a secondary button below "Pay Fine".

### 3. `src/components/home-pet/AnimalPoliceRaid.tsx` — Show games required

Update the notice card to mention the number of games required alongside the fine, so first-time offenders see it's just 1 game.

### 4. DB migration — Add `service_total` column to `home_pets`

Add `service_total integer NOT NULL DEFAULT 1` to store the target per seizure (since it varies now). This lets `PetRedemption` know the denominator for progress without recalculating.

## Files Changed

| File | Change |
|------|--------|
| `src/components/home-pet/useHomePet.ts` | New `calculateServiceGames`, update `calculateFine`, store `service_total` on seizure |
| `src/components/home-pet/PetRedemption.tsx` | Dynamic service target, add "Watch & Wait" no-fine option |
| `src/components/home-pet/AnimalPoliceRaid.tsx` | Show games required in notice |
| DB migration | Add `service_total` column |

