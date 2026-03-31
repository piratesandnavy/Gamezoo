# Animal Welfare System — Implementation Plan

## Overview

Add a neglect/seizure system where pets can be donated voluntarily or seized by "Animal Police" when stats drop critically low. Seized pets go to the zoo, and players must pay a gem fine + complete community service to get them back. Donated/seized pets appear in Zoo Keeper with special tags.

## Database Changes

**Migration: Add columns to `home_pets**`

- `neglect_strikes` (integer, default 0) — escalating warning counter
- `seized_at` (timestamptz, nullable) — when the pet was seized
- `seizure_fine` (integer, default 200) — current fine amount (escalates with repeat offenses)
- `community_service_remaining` (integer, default 0) — games left to play for redemption
- `donated_at` (timestamptz, nullable) — when voluntarily donated
- `seized_reason` (text, nullable) — 'neglect' or 'voluntary'

**Migration: Add column to `profiles**`

- `pet_strikes` (integer, default 0) — lifetime strike count for escalating fines

**New table: `zoo_residents**` — pets visible in the zoo

- `id` (uuid, PK)
- `original_owner_id` (uuid, not null)
- `species` (text), `emoji` (text), `name` (text), `rarity` (text)
- `reason` (text) — 'donated' or 'seized'
- `arrived_at` (timestamptz, default now())
- `rescued_at` (timestamptz, nullable)
- RLS: anyone authenticated can SELECT; owner can INSERT/UPDATE their own

**New table: `zoo_postcards**` — weekly funny messages

- `id` (uuid, PK)
- `resident_id` (uuid, FK to zoo_residents)
- `owner_id` (uuid)
- `message` (text)
- `created_at` (timestamptz, default now())
- `read` (boolean, default false)
- RLS: owner can SELECT/UPDATE own

## Neglect Detection Logic (in `useHomePet.ts`)

Three tiers checked on profile load using existing decayed stat values:


| Tier          | Condition                               | Action                                                           |
| ------------- | --------------------------------------- | ---------------------------------------------------------------- |
| Warning       | Any stat < 15%                          | Yellow pulsing alert on widget, "Your pet is getting neglected!" |
| Investigation | Any stat < 10%                          | `neglect_strikes++`, red warning banner with siren emoji         |
| Seizure       | Any stat < 5% OR `neglect_strikes >= 3` | Pet seized, moved to zoo_residents                               |


- Checks run in `loadPet()` after stat decay calculation
- New function `checkNeglect()` in useHomePet

## Seizure Cutscene (`AnimalPoliceRaid.tsx`)

Simple CSS-animated overlay shown when seizure triggers (or on the next user sign in):

1. Screen flashes red/blue (CSS animation, 2s)
2. Two pixel officer emojis (👮👮) slide in from sides
3. Pet emoji bounces up and fades out
4. "NOTICE OF SEIZURE" card appears with:
  - Fine amount (200 / 500 / 1000 gems based on `pet_strikes`)
  - "Your pet has been taken to the GameZoo shelter"
  - Dismiss button

Uses framer-motion for all animations. No canvas needed.

## Empty Room State (in `PetStickerWidget.tsx`)

When `pet.seized_at` or `pet.donated_at` is set:

- Show empty widget with sad background
- Cobweb emoji in corners (🕸️)
- Text: "This room is empty..." 
- Two action buttons:
  - "Pay Fine & Start Community Service" (gem cost shown)
  - "Get a New Egg" (starts fresh pet creation)

## Voluntary Donation Flow

New "Release to Zoo" button in PetStickerWidget header (small door icon):

1. Confirmation dialog: "Are you sure? {name} will live in the zoo. You'll receive a new egg."
2. Goodbye animation: pet waves, sparkles, fades
3. Pet record updated: `donated_at = now()`
4. Row inserted into `zoo_residents`
5. New pet auto-created via existing `create-pet-helper.ts`

## Redemption Flow (`PetRedemption.tsx`)

Two-step process shown in the empty room state:

**Step 1: Pay Fine**

- Deduct gems from profile (200 first offense, 500 second, 1000 third+)
- Uses existing gem deduction pattern from gem-store.ts

**Step 2: Community Service**

- Must play 10 games (tracked via `community_service_remaining`)
- Progress bar shown in widget: "Play 7 more games to bring {name} home"
- Decremented by a check in `useHomePet` that counts recent game_sessions since seizure

**Completion:**

- Pet returned with all stats at 50%
- `seized_at` cleared, `neglect_strikes` reset to 0
- Row removed from `zoo_residents`
- Celebration animation

## Zoo Integration (in Zoo Keeper game)

Add a "Shelter" tab/section to existing Zoo Keeper:

- Shows `zoo_residents` with "Rescued" or "Donated" badge
- If original owner visits, pet shows heart emojis (💕)
- Other players see generic happy animals
- Simple query: `supabase.from('zoo_residents').select('*').is('rescued_at', null)`

## Pet Postcards

- On profile load, check if any owned `zoo_residents` exist
- If so, generate a postcard every 7 days (client-side timer using `arrived_at`)
- Pool of 20 funny template messages:
  - "{name} made friends with a penguin today!"
  - "{name} refuses to eat anything but premium kibble now"
  - "{name} started a book club at the shelter"
- Shown as a small mail icon badge on the pet widget
- Tapping opens a cute card dialog with the message

## Files to Create/Modify


| File                                           | Action                                                                     |
| ---------------------------------------------- | -------------------------------------------------------------------------- |
| `supabase/migrations/`                         | New migration for schema changes                                           |
| `src/components/home-pet/useHomePet.ts`        | Add neglect check, seizure logic, redemption tracking, donation, postcards |
| `src/components/home-pet/PetStickerWidget.tsx` | Add empty room state, donation button, redemption UI, postcard badge       |
| `src/components/home-pet/AnimalPoliceRaid.tsx` | **New** — seizure cutscene overlay                                         |
| `src/components/home-pet/PetRedemption.tsx`    | **New** — fine payment + community service UI                              |
| `src/components/home-pet/ZooPostcard.tsx`      | **New** — postcard dialog component                                        |
| `src/components/home-pet/postcard-messages.ts` | **New** — pool of 20 funny template strings                                |
| `src/components/games/ZooKeeperGame.tsx`       | Add shelter section showing zoo_residents                                  |
| `src/pages/Profile.tsx`                        | No changes needed (PetStickerWidget handles everything)                    |
