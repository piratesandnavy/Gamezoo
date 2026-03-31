

# Portal Farewell — Goodbye Animation for Pet Donation

## What We're Building
When a player voluntarily donates their pet, a **Portal Farewell** animation plays before the empty room state appears: a glowing circle opens beneath the pet, the pet waves goodbye, sinks into the portal with sparkle trails, and the portal closes with a soft flash.

## Implementation

### 1. New Component: `src/components/home-pet/DonationFarewell.tsx`
- Framer Motion animated overlay (~80 lines)
- Animation sequence (total ~3.5s):
  1. **Portal opens** (0–0.6s): A radial gradient circle scales up from 0 beneath the pet, glowing cyan/purple
  2. **Pet waves** (0.6–1.5s): Pet emoji rotates slightly side-to-side (wave effect), sparkle particles emit around it
  3. **Pet sinks** (1.5–2.5s): Pet translates downward + scales to 0, sparkle trail particles follow
  4. **Portal closes** (2.5–3.2s): Circle scales back to 0 with a white flash overlay
  5. **Callback fires** (3.5s): `onComplete` triggers the actual `donatePet()` call
- All CSS/framer-motion — no canvas needed
- Sparkle particles: 12–15 small golden `✦` characters with randomized float-up animations

### 2. Modify `src/components/home-pet/PetStickerWidget.tsx`
- Add `showDonationFarewell` state (boolean)
- Change `handleDonate`:
  - Instead of calling `donatePet()` immediately, set `showDonationFarewell = true`
  - On animation `onComplete`, call `donatePet()` and set `showDonationFarewell = false`
- Render `<DonationFarewell>` conditionally before the main pet display, passing pet emoji and name

### 3. Tailwind Keyframes (in `tailwind.config.ts`)
- Add `sparkle-rise` keyframe: translateY upward + fade out + slight random X drift
- Used by sparkle particles in the farewell component

